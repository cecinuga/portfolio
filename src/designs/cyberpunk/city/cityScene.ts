/**
 * Gradient City: a night (or day) skyline whose tower heights are the values of
 * a loss surface. Optimizers dropped on it run real gradient descent and leave
 * a trail of light, one bead per step. Plain three.js, no framework.
 */
import * as THREE from 'three'
import { descend, loss, type DescentStep } from './lossSurface'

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
  onTelemetry?: (telemetry: Telemetry) => void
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
const BEADS_PER_AGENT = 160
const SECONDS_PER_STEP = 0.05

/** Deterministic hash in [0, 1): the same city is built on every visit. */
function hash(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

const towerHeight = (u: number, v: number) => 0.12 + loss(u, v) ** 1.5 * HEIGHT

const TOWER_VERTEX = /* glsl */ `
  attribute vec4 aTower; // x, z, height, seed
  attribute vec2 aFoot;  // footprint width, depth
  varying vec3 vNormal2;
  varying vec3 vLocal;
  flat varying float vHeight;
  flat varying float vSeed;
  varying float vDist;
  void main() {
    vec3 p = vec3(position.x * aFoot.x, position.y * aTower.z, position.z * aFoot.y);
    vLocal = p;
    vHeight = aTower.z;
    vSeed = aTower.w;
    vNormal2 = normal;
    vec4 view = modelViewMatrix * vec4(p.x + aTower.x, p.y, p.z + aTower.y, 1.0);
    vDist = -view.z;
    gl_Position = projectionMatrix * view;
  }
`

const TOWER_FRAGMENT = /* glsl */ `
  uniform vec3 uFog, uRoof, uSideA, uSideB, uWinA, uWinB, uLow;
  uniform vec2 uFogRange;
  uniform float uTime, uLevel, uHeat, uMaxHeight, uWinAmount;
  varying vec3 vNormal2;
  varying vec3 vLocal;
  flat varying float vHeight;
  flat varying float vSeed;
  varying float vDist;

  float h21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    float level = clamp(vHeight / uMaxHeight, 0.0, 1.0);
    vec3 color;
    if (vNormal2.y > 0.5) {
      // Roofs glow as they approach the minimum; the map view sharpens this into bands.
      float low = pow(1.0 - level, 16.0);
      float band = floor((1.0 - level) * 9.0) / 9.0;
      vec3 map = mix(uRoof, uLow, pow(band, 3.2));
      color = mix(mix(uRoof, uLow, low), map, uHeat);
    } else {
      bool sideX = abs(vNormal2.x) > 0.5;
      color = sideX ? uSideA : uSideB;
      vec2 uv = vec2(sideX ? vLocal.z : vLocal.x, vLocal.y) / vec2(0.17, 0.24);
      vec2 id = floor(uv);
      vec2 f = fract(uv);
      // Fade the window grid out before it gets small enough to shimmer.
      vec2 w = fwidth(uv);
      float detail = 1.0 - smoothstep(0.35, 0.95, max(w.x, w.y));
      float cell = h21(id + vSeed * 71.0 + (sideX ? 13.0 : 0.0));
      float blink = step(0.985, h21(id + floor(uTime * 0.35 + cell * 9.0)));
      float lit = step(1.0 - uWinAmount * (0.4 + vSeed * 0.9), cell) * (1.0 - blink);
      float mask = step(0.22, f.x) * step(f.x, 0.82) * step(0.3, f.y) * step(f.y, 0.78);
      vec3 win = mix(uWinA, uWinB, step(0.72, fract(cell * 17.0 + vSeed)));
      float below = step(vLocal.y, vHeight - 0.16);
      color = mix(color, win, lit * mix(uWinAmount * 0.22, mask, detail) * below);
      // A crisp parapet so towers separate from the ones behind them.
      color = mix(color, uRoof, smoothstep(vHeight - 0.075, vHeight - 0.06, vLocal.y));
      // One level set sweeps down the city: every point it touches has equal loss.
      float line = 1.0 - smoothstep(0.0, 0.05, abs(vLocal.y - uLevel));
      color = mix(color, uLow, line * 0.9);
    }
    float fog = smoothstep(uFogRange.x, uFogRange.y, vDist);
    gl_FragColor = vec4(mix(color, uFog, fog), 1.0);
  }
`

function readColor(name: string): THREE.Color {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  // Raw values, no colour-space conversion: the canvas must match the CSS around it.
  return new THREE.Color().setStyle(value || '#888888', THREE.LinearSRGBColorSpace)
}

interface Agent {
  path: DescentStep[]
  born: number
}

interface Sign {
  label: string
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  variant: number
  glow: number
  /** Drawing order at rest: far signs first. */
  order: number
}

export function createCityScene(canvas: HTMLCanvasElement, options: CityOptions): CityScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 160)
  const disposables: { dispose(): void }[] = [renderer]
  let disposed = false

  // ---------- towers ----------
  const box = new THREE.BoxGeometry(1, 1, 1)
  box.translate(0, 0.5, 0)
  const towers = new THREE.InstancedBufferGeometry()
  towers.index = box.index
  towers.setAttribute('position', box.getAttribute('position'))
  towers.setAttribute('normal', box.getAttribute('normal'))
  const tower = new Float32Array(TOWERS * 4)
  const foot = new Float32Array(TOWERS * 2)
  let maxHeight = 0
  for (let i = 0; i < COLS; i += 1) {
    for (let j = 0; j < ROWS; j += 1) {
      const n = i * ROWS + j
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
      tower.set([x, z, height, seed], n * 4)
      foot.set([0.6 + hash(i, j + 50) * 0.28, 0.6 + hash(i + 50, j) * 0.28], n * 2)
    }
  }
  towers.setAttribute('aTower', new THREE.InstancedBufferAttribute(tower, 4))
  towers.setAttribute('aFoot', new THREE.InstancedBufferAttribute(foot, 2))
  towers.instanceCount = TOWERS
  const uniforms = {
    uFog: { value: new THREE.Color() },
    uRoof: { value: new THREE.Color() },
    uSideA: { value: new THREE.Color() },
    uSideB: { value: new THREE.Color() },
    uWinA: { value: new THREE.Color() },
    uWinB: { value: new THREE.Color() },
    uLow: { value: new THREE.Color() },
    uFogRange: { value: new THREE.Vector2(30, 70) },
    uTime: { value: 0 },
    uLevel: { value: -1 },
    uHeat: { value: 0 },
    uMaxHeight: { value: maxHeight },
    uWinAmount: { value: 0.4 },
  }
  const towerMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: TOWER_VERTEX,
    fragmentShader: TOWER_FRAGMENT,
  })
  const towerMesh = new THREE.Mesh(towers, towerMaterial)
  towerMesh.frustumCulled = false
  scene.add(towerMesh)

  const groundMaterial = new THREE.MeshBasicMaterial()
  const groundGeometry = new THREE.PlaneGeometry(COLS * 2, ROWS * 2)
  const ground = new THREE.Mesh(groundGeometry, groundMaterial)
  ground.rotation.x = -Math.PI / 2
  scene.add(ground)
  disposables.push(box, towers, towerMaterial, groundMaterial, groundGeometry)

  // ---------- optimizers ----------
  const beadGeometry = new THREE.BoxGeometry(0.2, 0.2, 0.2)
  const beadMaterial = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true })
  const beads = new THREE.InstancedMesh(beadGeometry, beadMaterial, MAX_AGENTS * BEADS_PER_AGENT)
  beads.frustumCulled = false
  beads.renderOrder = 2
  scene.add(beads)
  const beamGeometry = new THREE.BoxGeometry(0.07, 14, 0.07)
  beamGeometry.translate(0, 7, 0)
  const beamMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7 })
  const beams = Array.from({ length: MAX_AGENTS }, () => {
    const beam = new THREE.Mesh(beamGeometry, beamMaterial)
    beam.visible = false
    scene.add(beam)
    return beam
  })
  disposables.push(beadGeometry, beadMaterial, beads, beamGeometry, beamMaterial)
  const agents: Agent[] = []

  // ---------- signs ----------
  const signs: Sign[] = []
  const postMaterial = new THREE.MeshBasicMaterial()
  const postGeometry = new THREE.BoxGeometry(0.08, 1, 0.08)
  postGeometry.translate(0, 0.5, 0)
  disposables.push(postMaterial, postGeometry)

  function buildSigns() {
    // One slice of the city per sign, left to right, stepping through three
    // depths so neighbours sit at different heights on screen.
    const count = options.signs.length
    options.signs.forEach((label, index) => {
      const slot = (index * 5) % count
      const left = -HALF + 1 + (slot / count) * (GRID - 2)
      const back = -HALF + 3 + ((slot + 2) % 3) * 6
      let spot: { x: number; z: number; height: number } | null = null
      for (let n = 0; n < TOWERS; n += 1) {
        const [x, z, height] = tower.subarray(n * 4, n * 4 + 3)
        const inSlot = x >= left && x < left + (GRID - 2) / count && z >= back && z < back + 6
        // The very tallest roofs are skipped: they end up behind the header.
        if (inSlot && height < maxHeight * 0.5 && height > (spot?.height ?? 0)) spot = { x, z, height }
      }
      if (!spot) return
      const geometry = new THREE.PlaneGeometry(1, 1)
      // Signs ignore depth so no tower ever slices a word; nearer ones win.
      const material = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.set(spot.x, spot.height + 1.8, spot.z)
      scene.add(mesh)
      const post = new THREE.Mesh(postGeometry, postMaterial)
      post.position.set(spot.x, spot.height, spot.z)
      post.scale.y = 1.2
      scene.add(post)
      signs.push({ label, mesh, variant: slot % 3, glow: 1, order: 10 + spot.z / HALF })
      disposables.push(geometry, material)
    })
  }

  /** Paints a sign face: solid plate or outlined tube, in one of three inks. */
  function paintSign(sign: Sign) {
    const css = getComputedStyle(document.documentElement)
    const ink = css.getPropertyValue('--city-sign-ink').trim()
    const fill = css.getPropertyValue(`--city-sign-${sign.variant + 1}`).trim()
    const family = css.getPropertyValue('--font-display').trim() || 'sans-serif'
    const surface = document.createElement('canvas')
    const ctx = surface.getContext('2d')!
    const size = 88
    ctx.font = `700 ${size}px ${family}`
    const text = sign.label
    surface.width = Math.ceil(ctx.measureText(text).width) + 76
    surface.height = 136
    ctx.font = `700 ${size}px ${family}`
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
    ctx.fillStyle = sign.variant === 0 ? fill : ink
    ctx.fill()
    ctx.lineWidth = 7
    ctx.strokeStyle = fill
    ctx.stroke()
    ctx.fillStyle = sign.variant === 0 ? ink : fill
    ctx.fillText(text, 36, h / 2 + 6)
    sign.mesh.material.map?.dispose()
    const texture = new THREE.CanvasTexture(surface)
    texture.anisotropy = 4
    sign.mesh.material.map = texture
    sign.mesh.material.needsUpdate = true
    const height = 1.3
    sign.mesh.scale.set((height * w) / h, height, 1)
  }

  function applyTheme() {
    uniforms.uFog.value.copy(readColor('--city-fog'))
    uniforms.uRoof.value.copy(readColor('--city-roof'))
    uniforms.uSideA.value.copy(readColor('--city-side-a'))
    uniforms.uSideB.value.copy(readColor('--city-side-b'))
    uniforms.uWinA.value.copy(readColor('--city-window-a'))
    uniforms.uWinB.value.copy(readColor('--city-window-b'))
    uniforms.uLow.value.copy(readColor('--city-low'))
    groundMaterial.color.copy(readColor('--city-side-b'))
    postMaterial.color.copy(readColor('--city-roof'))
    beadMaterial.color.copy(readColor('--city-trace'))
    beamMaterial.color.copy(readColor('--city-trace'))
    signs.forEach(paintSign)
    requestRender()
  }

  // ---------- camera ----------
  const pose = { azimuth: 0, elevation: 0.5, distance: 40, x: 0, y: 1, z: 0, shift: 0, lift: 0, heat: 0 }
  const goal = { ...pose }
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  let width = 1
  let height = 1

  function placeCamera() {
    const azimuth = pose.azimuth + pointer.x * 0.12
    const elevation = Math.min(1.5, Math.max(0.08, pose.elevation - pointer.y * 0.05))
    // Narrow canvases step back so the same towers stay in frame.
    const reach = pose.distance * Math.max(1, 1.25 / Math.max(camera.aspect, 0.6))
    camera.position.set(
      pose.x + Math.sin(azimuth) * Math.cos(elevation) * reach,
      pose.y + Math.sin(elevation) * reach,
      pose.z + Math.cos(azimuth) * Math.cos(elevation) * reach,
    )
    camera.lookAt(pose.x, pose.y, pose.z)
    camera.setViewOffset(width, height, -pose.shift * width, -pose.lift * height, width, height)
    uniforms.uFogRange.value.set(reach * 0.92, reach * 1.55)
    uniforms.uHeat.value = pose.heat
    for (const sign of signs) sign.mesh.rotation.y = azimuth
  }

  // ---------- optimizers: life cycle ----------
  let clock = 0
  let nextAuto = 0.4
  let lastTelemetry = -1

  function launch(u: number, v: number) {
    agents.push({ path: descend(u, v), born: clock })
    if (agents.length > MAX_AGENTS) agents.shift()
    requestRender()
  }

  function randomStart(): [number, number] {
    const angle = Math.random() * Math.PI * 2
    return [0.1 + Math.cos(angle) * 0.75, -0.05 + Math.sin(angle) * 0.72]
  }

  const matrix = new THREE.Matrix4()
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0)

  function updateAgents() {
    const lifetime = (agent: Agent) => agent.path.length * SECONDS_PER_STEP + 4
    while (agents.length && clock - agents[0].born > lifetime(agents[0])) agents.shift()
    if (!options.reducedMotion && !agents.length && clock > nextAuto) {
      launch(...randomStart())
      nextAuto = clock + 1.2
    }
    for (let a = 0; a < MAX_AGENTS; a += 1) {
      const agent = agents[a]
      const age = agent ? clock - agent.born : 0
      const head = agent
        ? options.reducedMotion
          ? agent.path.length - 1
          : Math.min(agent.path.length - 1, Math.floor(age / SECONDS_PER_STEP))
        : -1
      const fade = agent ? Math.min(1, Math.max(0, lifetime(agent) - age)) : 0
      for (let s = 0; s < BEADS_PER_AGENT; s += 1) {
        const point = agent && s <= head ? agent.path[s] : undefined
        if (point) {
          const size = (s === head ? 2.1 : 0.55 + 0.45 * (s / Math.max(1, head))) * fade
          matrix.makeScale(size, size, size)
          matrix.setPosition(point.u * HALF, towerHeight(point.u, point.v) * 1.1 + 0.35, point.v * HALF)
        }
        beads.setMatrixAt(a * BEADS_PER_AGENT + s, point ? matrix : hidden)
      }
      const beam = beams[a]
      beam.visible = head >= 0
      if (agent && head >= 0) {
        const p = agent.path[head]
        beam.position.set(p.u * HALF, towerHeight(p.u, p.v) * 1.1 + 0.35, p.v * HALF)
        beam.scale.set(fade, 1, fade)
      }
    }
    beads.instanceMatrix.needsUpdate = true

    const newest = agents[agents.length - 1]
    if (newest && options.onTelemetry) {
      const step = options.reducedMotion
        ? newest.path.length - 1
        : Math.min(newest.path.length - 1, Math.floor((clock - newest.born) / SECONDS_PER_STEP))
      if (step !== lastTelemetry) {
        lastTelemetry = step
        options.onTelemetry({ step, loss: newest.path[step].loss })
      }
    }
  }

  let highlighted: string | null = null

  function updateSigns(dt: number) {
    for (const sign of signs) {
      const active = highlighted === null || sign.label === highlighted
      const target = active ? 1 : 0.18
      sign.glow += (target - sign.glow) * (options.reducedMotion ? 1 : Math.min(1, dt * 8))
      sign.mesh.material.opacity = sign.glow
      sign.mesh.renderOrder = sign.label === highlighted ? 20 : sign.order
    }
  }

  // ---------- loop ----------
  let frame = 0
  let running = true
  let previous = 0
  let slowFrames = 0

  /** Trades sharpness for speed when the device cannot hold about 25 fps. */
  function adaptQuality(elapsed: number) {
    slowFrames = elapsed > 0.04 ? slowFrames + 1 : 0
    const ratio = renderer.getPixelRatio()
    if (slowFrames < 24 || ratio <= 0.75) return
    slowFrames = 0
    renderer.setPixelRatio(ratio > 1 ? 1 : 0.75)
    renderer.setSize(width, height, false)
  }

  function render(dt: number) {
    clock += dt
    const ease = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 2.4)
    for (const key of Object.keys(goal) as (keyof typeof goal)[]) {
      pose[key] += (goal[key] - pose[key]) * ease
    }
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3)
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3)
    uniforms.uTime.value = clock
    // Sweep from the highest loss to the lowest every 11 seconds.
    uniforms.uLevel.value = options.reducedMotion
      ? maxHeight * 0.42
      : maxHeight * (1.1 - ((clock / 11) % 1) * 1.3)
    placeCamera()
    updateAgents()
    updateSigns(dt)
    renderer.render(scene, camera)
  }

  function loop(now: number) {
    frame = 0
    const elapsed = previous ? (now - previous) / 1000 : 0.016
    const dt = Math.min(0.05, elapsed)
    previous = now
    if (!options.reducedMotion) adaptQuality(elapsed)
    render(dt)
    if (running && !options.reducedMotion) frame = requestAnimationFrame(loop)
  }

  /** Reduced motion has no loop, so every state change asks for one frame. */
  function requestRender() {
    if (!frame) frame = requestAnimationFrame(loop)
  }

  function resize() {
    width = canvas.clientWidth || 1
    height = canvas.clientHeight || 1
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    requestRender()
  }

  function onPointerMove(event: PointerEvent) {
    if (options.reducedMotion || event.pointerType === 'touch') return
    pointer.tx = (event.clientX / window.innerWidth) * 2 - 1
    pointer.ty = (event.clientY / window.innerHeight) * 2 - 1
  }

  buildSigns()
  applyTheme()
  // Sign faces are painted with the display font, so repaint once it is ready.
  document.fonts?.load('700 88px Tektur').then(() => !disposed && applyTheme(), () => {})
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas)
  const themeObserver = new MutationObserver(applyTheme)
  themeObserver.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  resize()
  if (options.reducedMotion) launch(-0.55, -0.62)

  const raycaster = new THREE.Raycaster()
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1)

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
      if (!point) {
        launch(...randomStart())
        return
      }
      const ndc = new THREE.Vector2((point.x / width) * 2 - 1, 1 - (point.y / height) * 2)
      raycaster.setFromCamera(ndc, camera)
      const hit = raycaster.ray.intersectPlane(floor, new THREE.Vector3())
      const inside = hit && Math.abs(hit.x) < HALF && Math.abs(hit.z) < HALF
      if (inside) launch(hit.x / HALF, hit.z / HALF)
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
      signs.forEach((sign) => sign.mesh.material.map?.dispose())
      disposables.forEach((d) => d.dispose())
    },
  }
}
