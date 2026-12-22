/**
 * Gradient City: a night (or day) skyline whose tower heights are the values of
 * a loss surface. Optimizers dropped on it run real gradient descent and leave
 * a trail of light, one bead per step. Plain WebGL2, no engine.
 */
import { readPalette, type Palette } from '../../../gl/colors'
import { openContext, setAttributes, type Program } from '../../../gl/context'
import { cameraAxes, lookAt, perspective, type Mat4, type Vec3 } from '../../../gl/matrix'
import { descend, loss, type DescentStep } from './lossSurface'
import {
  FLAT_FRAGMENT,
  FLAT_VERTEX,
  SIGN_FRAGMENT,
  SIGN_VERTEX,
  TOWER_FRAGMENT,
  TOWER_VERTEX,
} from './shaders'

/** Where the camera stands. Angles in radians, distance in world units. */
export interface CameraPose {
  azimuth: number
  elevation: number
  distance: number
  /** Point looked at, in surface coordinates ([-1, 1]) plus a height. */
  target: [number, number, number]
  /** Fraction of the canvas width the view is pushed right, to clear the title. */
  shift: number
  /** Fraction of the canvas height the view is pushed down, to open the sky. */
  lift: number
  /** 0 = towers, 1 = roofs coloured by loss (reads as a contour map from above). */
  heat: number
}

export interface Telemetry {
  step: number
  loss: number
}

export interface CityOptions {
  /** Words shown as rooftop signs. */
  signs: string[]
  reducedMotion: boolean
  /** Called once the first frame is on the canvas. */
  onReady: () => void
  onTelemetry: (telemetry: Telemetry) => void
}

export interface CityScene {
  setPose(pose: CameraPose, immediate?: boolean): void
  /** Drops an optimizer at a canvas position (CSS pixels), or at random. */
  drop(point?: { x: number; y: number }): void
  /** Lights one sign and dims the others; null restores them all. */
  highlight(sign: string | null): void
  setRunning(running: boolean): void
  dispose(): void
}

/** Towers across the surface itself ([-1, 1] on both axes). */
const GRID = 42
const HALF = GRID / 2
/** Extra rows left, right and behind, so the camera never sees the city end. */
const SUBURB = 10
const COLS = GRID + SUBURB * 2
const ROWS = GRID + SUBURB
const TOWERS = COLS * ROWS
const HEIGHT = 6.6
const MAX_AGENTS = 6
/** A path is its starting point plus at most this many steps. */
const MAX_STEPS = 160
const SECONDS_PER_STEP = 0.05
/** Vertical field of view, near and far of the camera. */
const FOV = (30 * Math.PI) / 180
const NEAR = 1
const FAR = 160
const FLOAT = Float32Array.BYTES_PER_ELEMENT
/** Numbers per flat box: where it stands and how large it is. */
const BOX = 6

/** Deterministic hash in [0, 1): the same city is built on every visit. */
function hash(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

const towerHeight = (u: number, v: number) => 0.12 + loss(u, v) ** 1.5 * HEIGHT

/** Smallest height above the towers at which a bead is always in sight. */
const beadHeight = ({ u, v }: DescentStep) => towerHeight(u, v) * 1.1 + 0.35

/**
 * Every tower as x, z, height, seed, width and depth. Rows run from the camera
 * backwards: near towers fill the depth buffer first, and the pixels they hide
 * are never shaded.
 */
function buildTowers() {
  const data = new Float32Array(TOWERS * 6)
  let maxHeight = 0
  let at = 0
  for (let j = ROWS - 1; j >= 0; j -= 1) {
    for (let i = 0; i < COLS; i += 1) {
      const x = i - SUBURB + 0.5 - HALF
      const z = j - SUBURB + 0.5 - HALF
      // Past the rim the surface is held at its edge value.
      const u = Math.min(1, Math.max(-1, x / HALF))
      const v = Math.min(1, Math.max(-1, z / HALF))
      const seed = hash(i + 1, j + 1)
      // Taller towers vary more, which breaks the skyline up; streets near the
      // minimum stay level so the basin reads clearly.
      const height = towerHeight(u, v) * (1 + (seed - 0.5) * Math.min(0.7, loss(u, v) * 0.7))
      maxHeight = Math.max(maxHeight, height)
      data.set([x, z, height, seed, 0.6 + hash(i, j + 50) * 0.28, 0.6 + hash(i + 50, j) * 0.28], at)
      at += 6
    }
  }
  return { data, maxHeight }
}

/**
 * A 1×1×1 box standing on the origin, as positions with normals. It has no
 * underside, because nothing here is ever seen from below.
 */
function buildBox() {
  const x: Vec3 = [1, 0, 0]
  const y: Vec3 = [0, 1, 0]
  const z: Vec3 = [0, 0, 1]
  // Outward normal, then the two axes of the face, right-handed.
  const faces: [number, Vec3, Vec3, Vec3][] = [
    [1, x, y, z],
    [-1, x, z, y],
    [1, y, z, x],
    [1, z, x, y],
    [-1, z, y, x],
  ]
  const vertices: number[] = []
  const indices: number[] = []
  for (const [side, normal, right, up] of faces) {
    const first = vertices.length / 6
    for (const [r, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const corner = [0, 1, 2].map((k) => (side * normal[k] + r * right[k] + t * up[k]) / 2)
      vertices.push(corner[0], corner[1] + 0.5, corner[2], ...normal.map((n) => n * side))
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) }
}

interface Agent {
  path: DescentStep[]
  born: number
}

interface Sign {
  label: string
  center: Vec3
  /** Width and height in the world. Known once painted. */
  size: [number, number]
  texture: WebGLTexture
  variant: number
  glow: number
}

/** One roof per sign, spread over the city. */
function placeSigns(labels: string[], towers: Float32Array, maxHeight: number) {
  // One slice of the city per sign, left to right, stepping through three
  // depths so neighbours sit at different heights on screen.
  const count = labels.length
  return labels.flatMap((label, index) => {
    const slot = (index * 5) % count
    const left = -HALF + 1 + (slot / count) * (GRID - 2)
    const back = -HALF + 3 + ((slot + 2) % 3) * 6
    let spot: { x: number; z: number; height: number } | null = null
    for (let n = 0; n < TOWERS; n += 1) {
      const [x, z, height] = towers.subarray(n * 6, n * 6 + 3)
      const inSlot = x >= left && x < left + (GRID - 2) / count && z >= back && z < back + 6
      // The very tallest roofs are skipped: they end up behind the header.
      if (inSlot && height < maxHeight * 0.5 && height > (spot?.height ?? 0)) spot = { x, z, height }
    }
    return spot ? [{ label, variant: slot % 3, ...spot }] : []
  })
}

/** Paints a sign face: solid plate or outlined tube, in one of three inks. */
function paintSign(surface: HTMLCanvasElement, label: string, variant: number, palette: Palette) {
  const ink = palette.text('--city-sign-ink')
  const fill = palette.text(`--city-sign-${variant + 1}`)
  const ctx = surface.getContext('2d')!
  const font = `700 88px ${palette.text('--font-display') || 'sans-serif'}`
  ctx.font = font
  surface.width = Math.ceil(ctx.measureText(label).width) + 76
  surface.height = 136
  ctx.font = font // Resizing resets it.
  ctx.textBaseline = 'middle'
  const { width: w, height: h } = surface
  const cut = 30
  ctx.beginPath()
  ctx.moveTo(4, 4)
  ctx.lineTo(w - 4, 4)
  ctx.lineTo(w - 4, h - cut)
  ctx.lineTo(w - cut, h - 4)
  ctx.lineTo(4, h - 4)
  ctx.closePath()
  ctx.fillStyle = variant === 0 ? fill : ink
  ctx.fill()
  ctx.lineWidth = 7
  ctx.strokeStyle = fill
  ctx.stroke()
  ctx.fillStyle = variant === 0 ? ink : fill
  ctx.fillText(label, 36, h / 2 + 6)
}

/** Builds the city on a canvas. Throws where WebGL2 is not available. */
export function createCityScene(canvas: HTMLCanvasElement, options: CityOptions): CityScene {
  const context = openContext(canvas)
  const { gl } = context
  const towerProgram = context.program(TOWER_VERTEX, TOWER_FRAGMENT)
  const flatProgram = context.program(FLAT_VERTEX, FLAT_FRAGMENT)
  const signProgram = context.program(SIGN_VERTEX, SIGN_FRAGMENT)

  // ---------- geometry ----------
  const { data: towers, maxHeight } = buildTowers()
  const box = buildBox()
  const boxVertices = context.buffer(box.vertices)
  const corners = { buffer: boxVertices, size: 3, stride: 6 * FLOAT }

  const towerArray = context.vertexArray()
  const towerData = context.buffer(towers)
  const perTower = { buffer: towerData, stride: 6 * FLOAT, instanced: true }
  setAttributes(gl, [
    { ...corners, location: 0 },
    { ...corners, location: 1, offset: 3 * FLOAT },
    { ...perTower, location: 2, size: 4 },
    { ...perTower, location: 3, size: 2, offset: 4 * FLOAT },
  ])
  const boxIndices = context.buffer(box.indices, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER)

  const spots = placeSigns(options.signs, towers, maxHeight)
  const signs: Sign[] = spots
    .map(({ label, variant, x, z, height }) => ({
      label,
      variant,
      center: [x, height + 1.8, z] as Vec3,
      size: [1, 1] as [number, number],
      texture: context.texture(),
      glow: 1,
    }))
    // They ignore depth, so no tower ever slices a word: far ones go first.
    .sort((a, b) => a.center[2] - b.center[2])

  /** The flat boxes: ground and posts, which stay, then beams and beads, written each frame. */
  const still = [
    [0, 0, 0, COLS * 2, 0, ROWS * 2],
    ...spots.map(({ x, z, height }) => [x, height, z, 0.08, 1.2, 0.08]),
  ]
  const beads = new Float32Array(MAX_AGENTS * (MAX_STEPS + 2) * BOX)
  const flatArray = context.vertexArray()
  const flatData = context.buffer((still.length * BOX + beads.length) * FLOAT, gl.DYNAMIC_DRAW)
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(still.flat()))
  setAttributes(gl, [{ ...corners, location: 0 }])
  gl.enableVertexAttribArray(2)
  gl.enableVertexAttribArray(3)
  gl.vertexAttribDivisor(2, 1)
  gl.vertexAttribDivisor(3, 1)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, boxIndices)

  // ---------- colours ----------
  let palette = readPalette()

  function paintSigns() {
    const surface = document.createElement('canvas')
    const anisotropic = gl.getExtension('EXT_texture_filter_anisotropic')
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    for (const sign of signs) {
      paintSign(surface, sign.label, sign.variant, palette)
      sign.size = [(1.3 * surface.width) / surface.height, 1.3]
      gl.bindTexture(gl.TEXTURE_2D, sign.texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, surface)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      if (anisotropic) gl.texParameteri(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 4)
    }
  }

  function applyTheme() {
    palette = readPalette()
    colorsStale = true
    paintSigns()
    requestRender()
  }

  // ---------- camera ----------
  const pose = { azimuth: 0, elevation: 0.5, distance: 40, x: 0, y: 1, z: 0, shift: 0, lift: 0, heat: 0 }
  const goal = { ...pose }
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  let width = 1
  let height = 1
  let pixelRatio = Math.min(window.devicePixelRatio, 1.75)

  function placeCamera() {
    const azimuth = pose.azimuth + pointer.x * 0.12
    const elevation = Math.min(1.5, Math.max(0.08, pose.elevation - pointer.y * 0.05))
    const aspect = width / height
    // Narrow canvases step back so the same towers stay in frame.
    const reach = pose.distance * Math.max(1, 1.25 / Math.max(aspect, 0.6))
    const target: Vec3 = [pose.x, pose.y, pose.z]
    const eye: Vec3 = [
      pose.x + Math.sin(azimuth) * Math.cos(elevation) * reach,
      pose.y + Math.sin(elevation) * reach,
      pose.z + Math.cos(azimuth) * Math.cos(elevation) * reach,
    ]
    return {
      azimuth,
      reach,
      eye,
      target,
      view: lookAt(eye, target),
      projection: perspective(FOV, aspect, NEAR, FAR, pose.shift, pose.lift),
    }
  }

  /** The point of the ground plane (one unit up) under a canvas position, if there is one. */
  function groundAt(point: { x: number; y: number }): [number, number] | null {
    const { eye, target, projection } = placeCamera()
    const [right, up, back] = cameraAxes(eye, target)
    const x = ((point.x / width) * 2 - 1 + projection[8]) / projection[0]
    const y = (1 - (point.y / height) * 2 + projection[9]) / projection[5]
    const ray = right.map((_, k) => x * right[k] + y * up[k] - back[k])
    const distance = (1 - eye[1]) / ray[1]
    return distance > 0 ? [eye[0] + ray[0] * distance, eye[2] + ray[2] * distance] : null
  }

  // ---------- optimizers: life cycle ----------
  const agents: Agent[] = []
  let clock = 0
  let nextAuto = 0.4
  let lastTelemetry = -1

  function launch(u: number, v: number) {
    agents.push({ path: descend(u, v, { maxSteps: MAX_STEPS }), born: clock })
    if (agents.length > MAX_AGENTS) agents.shift()
    requestRender()
  }

  function randomStart(): [number, number] {
    const angle = Math.random() * Math.PI * 2
    return [0.1 + Math.cos(angle) * 0.75, -0.05 + Math.sin(angle) * 0.72]
  }

  const lifetime = ({ path }: Agent) => path.length * SECONDS_PER_STEP + 4

  /** How far along its path an optimizer is. */
  function headOf({ path, born }: Agent) {
    if (options.reducedMotion) return path.length - 1
    return Math.min(path.length - 1, Math.floor((clock - born) / SECONDS_PER_STEP))
  }

  function updateAgents() {
    while (agents.length && clock - agents[0].born > lifetime(agents[0])) agents.shift()
    if (!options.reducedMotion && !agents.length && clock > nextAuto) {
      launch(...randomStart())
      nextAuto = clock + 1.2
    }
    const newest = agents[agents.length - 1]
    if (!newest) return
    const step = headOf(newest)
    if (step === lastTelemetry) return
    lastTelemetry = step
    options.onTelemetry({ step, loss: newest.path[step].loss })
  }

  /** Writes a beam per optimizer, then its beads. Returns how many of each. */
  function writeTrails(): [beams: number, beads: number] {
    let at = 0
    const write = (point: DescentStep, base: number, wide: number, high: number) => {
      beads[at] = point.u * HALF
      beads[at + 1] = base
      beads[at + 2] = point.v * HALF
      beads[at + 3] = beads[at + 5] = wide
      beads[at + 4] = high
      at += BOX
    }
    const fades = agents.map((a) => Math.min(1, Math.max(0, lifetime(a) - (clock - a.born))))
    agents.forEach((agent, a) => {
      const point = agent.path[headOf(agent)]
      write(point, beadHeight(point), 0.07 * fades[a], 14)
    })
    agents.forEach((agent, a) => {
      const head = headOf(agent)
      for (let s = 0; s <= head; s += 1) {
        const point = agent.path[s]
        const size = 0.2 * (s === head ? 2.1 : 0.55 + 0.45 * (s / head)) * fades[a]
        write(point, beadHeight(point) - size / 2, size, size)
      }
    })
    return [agents.length, at / BOX - agents.length]
  }

  // ---------- signs: which one is lit ----------
  let highlighted: string | null = null

  function updateSigns(dt: number) {
    for (const sign of signs) {
      const target = highlighted === null || sign.label === highlighted ? 1 : 0.18
      sign.glow += (target - sign.glow) * (options.reducedMotion ? 1 : Math.min(1, dt * 8))
    }
  }

  // ---------- drawing ----------
  let colorsStale = true

  /** What never changes between frames, and what only a theme change does. */
  function uploadColors() {
    colorsStale = false
    towerProgram.use()
    const color = (uniform: string, name: string) =>
      gl.uniform3fv(towerProgram.uniform(uniform), palette.color(name))
    color('uFog', '--city-fog')
    color('uRoof', '--city-roof')
    color('uSideA', '--city-side-a')
    color('uSideB', '--city-side-b')
    color('uWinA', '--city-window-a')
    color('uWinB', '--city-window-b')
    color('uLow', '--city-low')
    gl.uniform1f(towerProgram.uniform('uMaxHeight'), maxHeight)
    gl.uniform1f(towerProgram.uniform('uWinAmount'), 0.4)
    colors.ground = palette.color('--city-side-b')
    colors.post = palette.color('--city-roof')
    colors.trace = palette.color('--city-trace')
  }

  const colors: Record<'ground' | 'post' | 'trace', number[]> = { ground: [], post: [], trace: [] }

  function useCamera(program: Program, view: Mat4, projection: Mat4) {
    program.use()
    gl.uniformMatrix4fv(program.uniform('uView'), false, view)
    gl.uniformMatrix4fv(program.uniform('uProjection'), false, projection)
  }

  /** Draws `count` of the flat boxes, starting at the box number `first`. */
  function drawFlat(first: number, count: number, color: number[], opacity = 1) {
    if (!count) return
    const at = first * BOX * FLOAT
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, BOX * FLOAT, at)
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, BOX * FLOAT, at + 3 * FLOAT)
    gl.uniform4f(flatProgram.uniform('uColor'), color[0], color[1], color[2], opacity)
    gl.drawElementsInstanced(gl.TRIANGLES, box.indices.length, gl.UNSIGNED_SHORT, 0, count)
  }

  function draw() {
    const { azimuth, reach, view, projection } = placeCamera()
    if (colorsStale) uploadColors()
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.enable(gl.CULL_FACE)
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    useCamera(towerProgram, view, projection)
    gl.uniform2f(towerProgram.uniform('uFogRange'), reach * 0.92, reach * 1.55)
    gl.uniform1f(towerProgram.uniform('uHeat'), pose.heat)
    gl.uniform1f(towerProgram.uniform('uTime'), clock)
    // Sweep from the highest loss to the lowest every 11 seconds.
    const sweep = options.reducedMotion ? 0.42 : 1.1 - ((clock / 11) % 1) * 1.3
    gl.uniform1f(towerProgram.uniform('uLevel'), maxHeight * sweep)
    gl.bindVertexArray(towerArray)
    gl.drawElementsInstanced(gl.TRIANGLES, box.indices.length, gl.UNSIGNED_SHORT, 0, TOWERS)

    const [beamCount, beadCount] = writeTrails()
    useCamera(flatProgram, view, projection)
    gl.bindVertexArray(flatArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, flatData)
    const trails = still.length
    gl.bufferSubData(gl.ARRAY_BUFFER, trails * BOX * FLOAT, beads, 0, (beamCount + beadCount) * BOX)
    drawFlat(0, 1, colors.ground)
    drawFlat(1, trails - 1, colors.post)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    drawFlat(trails, beamCount, colors.trace, 0.7)
    gl.disable(gl.DEPTH_TEST)
    drawFlat(trails + beamCount, beadCount, colors.trace)

    useCamera(signProgram, view, projection)
    gl.bindVertexArray(null)
    gl.uniform1f(signProgram.uniform('uAzimuth'), azimuth)
    // The lit sign goes last, over all the others.
    for (const lit of [false, true]) {
      for (const sign of signs) {
        if ((sign.label === highlighted) !== lit) continue
        gl.bindTexture(gl.TEXTURE_2D, sign.texture)
        gl.uniform3fv(signProgram.uniform('uCenter'), sign.center)
        gl.uniform2fv(signProgram.uniform('uSize'), sign.size)
        gl.uniform1f(signProgram.uniform('uGlow'), sign.glow)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
    }
  }

  // ---------- loop ----------
  let frame = 0
  let compiled = false
  let running = true
  let previous = 0
  let slowFrames = 0

  function sizeCanvas() {
    canvas.width = Math.floor(width * pixelRatio)
    canvas.height = Math.floor(height * pixelRatio)
  }

  /** Trades sharpness for speed when the device cannot hold about 25 fps. */
  function adaptQuality(elapsed: number) {
    slowFrames = elapsed > 0.04 ? slowFrames + 1 : 0
    if (slowFrames < 24 || pixelRatio <= 0.75) return
    slowFrames = 0
    pixelRatio = pixelRatio > 1 ? 1 : 0.75
    sizeCanvas()
  }

  function render(dt: number) {
    clock += dt
    const ease = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 2.4)
    for (const key of Object.keys(goal) as (keyof typeof goal)[]) {
      pose[key] += (goal[key] - pose[key]) * ease
    }
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3)
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3)
    updateAgents()
    updateSigns(dt)
    draw()
  }

  function loop(now: number) {
    frame = 0
    if (gl.isContextLost()) return
    const elapsed = previous ? (now - previous) / 1000 : 0.016
    previous = now
    if (!options.reducedMotion) adaptQuality(elapsed)
    render(Math.min(0.05, elapsed))
    if (running && !options.reducedMotion) frame = requestAnimationFrame(loop)
  }

  /** Reduced motion has no loop, so every state change asks for one frame. */
  function requestRender() {
    if (compiled && !frame) frame = requestAnimationFrame(loop)
  }

  function resize() {
    width = canvas.clientWidth || 1
    height = canvas.clientHeight || 1
    sizeCanvas()
    // Resizing wiped the picture. This runs before the page is painted, so draw now.
    if (compiled) render(0)
  }

  function onPointerMove(event: PointerEvent) {
    if (options.reducedMotion || event.pointerType === 'touch') return
    pointer.tx = (event.clientX / window.innerWidth) * 2 - 1
    pointer.ty = (event.clientY / window.innerHeight) * 2 - 1
  }

  // ---------- start ----------
  let disposed = false
  paintSigns()
  // Sign faces are painted with the display font, so repaint if it comes late.
  const signFont = '700 88px Tektur'
  if (!document.fonts.check(signFont)) {
    document.fonts.load(signFont).then(() => !disposed && applyTheme(), () => {})
  }
  if (options.reducedMotion) launch(-0.55, -0.62)
  const resizeObserver = new ResizeObserver(resize)
  const themeObserver = new MutationObserver(applyTheme)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  context.whenCompiled(() => {
    compiled = true
    resize()
    resizeObserver.observe(canvas)
    themeObserver.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    options.onReady()
    requestRender()
  })

  return {
    setPose(next, immediate = false) {
      const [u, v, y] = next.target
      Object.assign(goal, {
        azimuth: next.azimuth,
        elevation: next.elevation,
        distance: next.distance,
        x: u * HALF,
        y,
        z: v * HALF,
        shift: next.shift,
        lift: next.lift,
        heat: next.heat,
      })
      if (immediate) Object.assign(pose, goal)
      requestRender()
    },
    drop(point) {
      const [x, z] = (point && groundAt(point)) ?? [Infinity, Infinity]
      const inside = Math.abs(x) < HALF && Math.abs(z) < HALF
      if (inside) launch(x / HALF, z / HALF)
      else launch(...randomStart())
    },
    highlight(sign) {
      highlighted = signs.some((s) => s.label === sign) ? sign : null
      requestRender()
    },
    setRunning(next) {
      running = next
      previous = 0
      if (next) requestRender()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      themeObserver.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      context.dispose()
    },
  }
}
