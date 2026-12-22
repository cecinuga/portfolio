import { readPalette, type Rgb } from '../../../gl/colors'
import { openContext, setAttributes, type Context, type Program } from '../../../gl/context'
import {
  cameraAxes,
  invertRigid,
  lookAt,
  multiply,
  normalize,
  orthographic,
  perspective,
  rotation,
  transform,
  translation,
  type Mat4,
  type Vec3,
} from '../../../gl/matrix'
import {
  Assembly,
  curve,
  cylinder,
  extrude,
  glass,
  rayHitsBox,
  roundedBox,
  tubeOutline,
  VERTEX_BYTES,
  type Mesh,
  type Part,
} from './geometry'
import { FIRST_LEVEL, ROOM_LEVELS, uploadRoom } from './room'
import {
  ENAMEL_VERTEX,
  enamelFragment,
  PICTURE_FRAGMENT,
  PICTURE_VERTEX,
  SHADOW_FRAGMENT,
  SHADOW_VERTEX,
  TABLE_VERTEX,
  tableFragment,
} from './shaders'

/** Italian typewriter layout: QZERTY, with M on the home row. */
const KEY_ROWS = ['1234567890', 'QZERTYUIOP', 'ASDFGHJKLM', 'WXCVBN,;:']
const LEGENDS = KEY_ROWS.join('')

const KEY_PITCH = 0.43
const DECK_ANGLE = 0.235
const REST_YAW = -0.42
const REST_PITCH = 0.03
/** Height of a key above the deck, and how far it sinks. */
const KEY_HEIGHT = 0.17
const KEY_TRAVEL = 0.09
const RED_KEY_SIZE: Vec3 = [0.4, 0.26, 0.76]
/** Larger than the key itself, so a finger can hit it. */
const RED_TARGET: Vec3 = [0.9, 0.3, 1.2]

const FOV = (25 * Math.PI) / 180
const SUN: Vec3 = [-4.5, 8.5, 6]
const SHADOW_SIZE = 1024
/** Radius over which its edge fades, as a share of the map. */
const SOFTNESS = 5 / 2048
/** What the sun sees, in units around the machine, and the depths between which it looks. */
const SUN_FRUSTUM = [-5, 8, -5, 5.5, 1, 23] as const

/** Finish of each material: roughness, coat, roughness of the coat. */
const MATERIALS = {
  body: { token: '--petrol', finish: [0.5, 0.35, 0.35] },
  head: { token: '--shell', finish: [0.55, 0.2, 0.35] },
  key: { token: '--shell', finish: [0.5, 0.25, 0.35] },
  accent: { token: '--mustard', finish: [0.5, 0.25, 0.35] },
  red: { token: '--red-key', finish: [0.42, 0.4, 0.35] },
  dark: { token: '--tube', finish: [0.6, 0.1, 0.35] },
  lamp: { token: '--mustard', finish: [0.3, 0, 0.35] },
  glass: { token: '', finish: [0.12, 1, 0.08] },
} as const
type MaterialName = keyof typeof MATERIALS
const MATERIAL_NAMES = Object.keys(MATERIALS) as MaterialName[]
const tagOf = (name: MaterialName) => MATERIAL_NAMES.indexOf(name)

const numbers = (values: readonly number[]) => values.map((n) => n.toFixed(7)).join(', ')
const DEFINES = `
  #define MATERIALS ${MATERIAL_NAMES.length}
  #define ROOM_LEVELS ${ROOM_LEVELS}.0
  #define FIRST_LEVEL ${FIRST_LEVEL}.0
  #define SUN_DIRECTION vec3(${numbers(normalize(SUN))})
  #define SOFTNESS ${SOFTNESS.toFixed(7)}
  // A third of a unit, or the machine would throw shadows on its own bends.
  #define SHADOW_BIAS ${(0.2997 / (SUN_FRUSTUM[5] - SUN_FRUSTUM[4])).toFixed(7)}
`

/** Colours are mixed as light, so the sRGB curve of the CSS has to go. */
const toLight = (color: Rgb): Rgb =>
  color.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as Rgb

/** Where the sloping keyboard deck lies: its origin is the middle of the deck. */
const DECK = multiply(translation(0, 0.88, 1.58), rotation('x', DECK_ANGLE))
const HEAD = multiply(translation(0, 3.13, -1.05), rotation('x', -0.07))
/** Front of the head, where the tube and the knobs are. */
const FRONT = 1.01
const UPRIGHT = rotation('x', Math.PI / 2)

const at = (parent: Mat4, x: number, y: number, z: number) => multiply(parent, translation(x, y, z))

interface Key {
  /** Resting place on the deck. */
  x: number
  z: number
  height: number
  pressedUntil: number
}

/** Keys in the order in which they are drawn: the legends, the space bar, the red key. */
function layKeys(): Key[] {
  const key = (x: number, z: number): Key => ({ x, z, height: KEY_HEIGHT, pressedUntil: 0 })
  return [
    ...KEY_ROWS.flatMap((row, r) =>
      [...row].map((_, c) => key(-2.12 + r * 0.1 + c * KEY_PITCH, -0.74 + r * 0.4)),
    ),
    key(-0.1, 0.86),
    key(2.2, 0.68),
  ]
}

/** One continuous enamelled shell: low keyboard deck, then a sweep up to the neck. */
function buildBase(assembly: Assembly) {
  const width = 5.1
  const side = extrude(
    [
      [2.45, 0],
      [-2.75, 0],
      [-2.75, 0.3],
      [-0.42, 0.86],
      ...curve([[-0.42, 0.86], [-0.1, 0.94], [0, 1.12], [0.26, 1.16]], 18),
      [2.1, 1.16],
      ...curve([[2.1, 1.16], [2.45, 1.16], [2.45, 0.8]], 18),
    ],
    width,
    { size: 0.1, thickness: 0.14, segments: 5 },
  )
  // Drawn from the side. After the turn the keyboard end faces the camera.
  const turned = at(rotation('y', Math.PI / 2), 0, 0.2, -width / 2)
  assembly.add(side, turned, tagOf('body'))
  const dark = tagOf('dark')
  assembly.add(roundedBox([4.7, 0.2, 4.7], 2, 0.06), translation(0, 0.1, 0.1), dark)
  assembly.add(cylinder(0.95, 1.15, 0.34, 48), translation(0, 1.52, -1.1), dark)
}

function buildHead(assembly: Assembly) {
  const add = (mesh: Mesh, place: Mat4, material: MaterialName) =>
    assembly.add(mesh, place, tagOf(material))

  const shell = extrude(tubeOutline(2.2, 1.42, 6), 1.7, { size: 0.12, thickness: 0.16, segments: 6 })
  add(shell, at(HEAD, 0, 0, -0.85), 'head')
  const back = extrude(tubeOutline(1.6, 1.02, 5), 0.5, { size: 0.3, thickness: 0.4, segments: 5 })
  add(back, at(HEAD, 0, 0, -1.7), 'body')
  // Mustard band around the case, the machine's only stripe.
  add(extrude(tubeOutline(2.335, 1.555, 6), 0.2), at(HEAD, 0, 0, -0.55), 'accent')
  const bezel = extrude(tubeOutline(1.57, 1.2, 5), 0.02, { size: 0.04, thickness: 0.04, segments: 3 })
  add(bezel, at(HEAD, -0.46, 0, FRONT), 'dark')

  // Control column: two knobs, the lamp, the speaker slots.
  for (const [y, material, angle] of [[0.82, 'accent', -0.6], [0.1, 'body', 0.5]] as const) {
    const knob = multiply(at(HEAD, 1.66, y, FRONT), rotation('z', angle))
    add(cylinder(0.29, 0.31, 0.08, 40), multiply(at(knob, 0, 0, 0.03), UPRIGHT), 'dark')
    add(cylinder(0.21, 0.24, 0.24, 40), multiply(at(knob, 0, 0, 0.16), UPRIGHT), material)
    add(roundedBox([0.045, 0.2, 0.03], 2, 0.012), at(knob, 0, 0.09, 0.28), 'dark')
  }
  for (let i = 0; i < 5; i += 1) {
    add(roundedBox([0.52, 0.055, 0.05], 2, 0.02), at(HEAD, 1.66, -0.46 - i * 0.13, FRONT), 'dark')
  }
  add(cylinder(0.055, 0.055, 0.06, 20), multiply(at(HEAD, 1.66, 1.18, FRONT), UPRIGHT), 'lamp')
}

/** Everything that is drawn, in one pair of buffers. */
function buildMachine() {
  const assembly = new Assembly()
  const onDeck = rotation('x', DECK_ANGLE)
  const key = (size: Vec3, radius: number, material: MaterialName) =>
    assembly.part(() => assembly.add(roundedBox(size, 4, radius), onDeck, tagOf(material)))

  const parts = {
    still: assembly.part(() => {
      buildBase(assembly)
      buildHead(assembly)
      assembly.add(roundedBox([4.95, 0.08, 2.1], 3, 0.04), at(DECK, 0, 0, 0.02), tagOf('dark'))
    }),
    cap: key([0.36, 0.22, 0.34], 0.07, 'key'),
    space: key([2.5, 0.2, 0.3], 0.07, 'key'),
    red: key(RED_KEY_SIZE, 0.08, 'red'),
    glass: assembly.part(() =>
      assembly.add(glass(1.43, 1.06, 0.13), at(HEAD, -0.46, 0, FRONT + 0.062), tagOf('glass')),
    ),
    tube: assembly.part(() =>
      assembly.addPicture(glass(1.43, 1.06, 0.13), at(HEAD, -0.46, 0, FRONT + 0.05)),
    ),
    legend: assembly.part(() => {
      const half = 0.135
      const lying = multiply(at(onDeck, 0, 0.112, 0), rotation('x', -Math.PI / 2))
      assembly.addPicture(
        {
          positions: [-half, -half, 0, half, -half, 0, -half, half, 0, half, half, 0],
          uvs: [0, 1, 1, 1, 0, 0, 1, 0],
          indices: [0, 1, 2, 1, 3, 2],
        },
        lying,
      )
    }),
  }
  return { ...assembly.finish(), parts }
}

/** Cells along each side of the legend atlas. */
const LEGEND_CELLS = 8

/** Draws every key legend into one picture, as a white stencil. */
function paintLegends(): HTMLCanvasElement {
  const cell = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = LEGEND_CELLS * cell
  const context = canvas.getContext('2d')!
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#ffffff'
  context.font = '600 40px Archivo, "Helvetica Neue", Arial, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  ;[...LEGENDS].forEach((legend, i) => {
    const row = Math.floor(i / LEGEND_CELLS)
    context.fillText(legend, ((i % LEGEND_CELLS) + 0.5) * cell, (row + 0.53) * cell)
  })
  return canvas
}

/**
 * The desktop computer. Owns the WebGL side only: the picture on the screen
 * is whatever canvas it is given, and it renders only when something moved.
 */
export class MachineScene {
  private context: Context
  private gl: WebGL2RenderingContext
  private enamel: Program
  private shadow: Program
  private table: Program
  private picture: Program
  private parts: Record<'still' | 'cap' | 'space' | 'red' | 'glass' | 'tube' | 'legend', Part>
  private offsets: WebGLBuffer
  private shadowTarget: WebGLFramebuffer
  private sunView: Mat4

  private keys = layKeys()
  private yaw = REST_YAW
  private pitch = REST_PITCH
  private targetYaw = REST_YAW
  private targetPitch = REST_PITCH
  private lamp = 1.2
  private eye: Vec3 = [0, 0, 1]
  private axes: [Vec3, Vec3, Vec3] = cameraAxes([0, 0, 1], [0, 0, 0])
  private projection: Mat4 = perspective(FOV, 1, 0.1, 60)
  private camera: Mat4 = this.projection

  private paletteStale = true
  private screenStale = true
  /** Something that throws a shadow has moved. */
  private shadowStale = true

  constructor(
    private canvas: HTMLCanvasElement,
    private source: HTMLCanvasElement,
  ) {
    this.context = openContext(canvas)
    const { gl } = this.context
    this.gl = gl
    this.enamel = this.context.program(ENAMEL_VERTEX, enamelFragment(DEFINES))
    this.table = this.context.program(TABLE_VERTEX, tableFragment(DEFINES))
    this.picture = this.context.program(PICTURE_VERTEX, PICTURE_FRAGMENT)
    this.shadow = this.context.program(SHADOW_VERTEX, SHADOW_FRAGMENT)

    const { vertices, indices, parts } = buildMachine()
    this.parts = parts
    this.context.vertexArray()
    setAttributes(gl, [
      { location: 0, buffer: this.context.buffer(vertices), size: 3, stride: VERTEX_BYTES },
    ])
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 4, gl.SHORT, false, VERTEX_BYTES, 12)
    this.context.buffer(indices, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER)
    this.offsets = this.context.buffer((this.keys.length + 1) * 12, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribDivisor(2, 1)

    // Each texture keeps a unit of its own, so nothing is bound again later.
    const reflectance = this.bind(1, gl.TEXTURE_2D)
    uploadRoom(gl, this.bind(0, gl.TEXTURE_CUBE_MAP), reflectance)
    this.shadowTarget = this.createShadowTarget(this.bind(2, gl.TEXTURE_2D))
    this.bind(3, gl.TEXTURE_2D)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, paintLegends())
    gl.generateMipmap(gl.TEXTURE_2D)
    this.sharpen()
    this.bind(4, gl.TEXTURE_2D)
    gl.texStorage2D(gl.TEXTURE_2D, 10, gl.SRGB8_ALPHA8, source.width, source.height)
    this.sharpen()

    const sunCamera = lookAt(SUN, [0, 0, 0])
    this.sunView = multiply(orthographic(...SUN_FRUSTUM), sunCamera)
  }

  /** Runs `start` when the first frame can be drawn without a pause. */
  whenReady(start: () => void) {
    this.context.whenCompiled(start)
  }

  private bind(unit: number, target: GLenum): WebGLTexture {
    const texture = this.context.texture()
    this.gl.activeTexture(this.gl.TEXTURE0 + unit)
    this.gl.bindTexture(target, texture)
    return texture
  }

  /** Keeps the bound texture crisp where it is seen at an angle. */
  private sharpen() {
    const { gl } = this
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const anisotropic = gl.getExtension('EXT_texture_filter_anisotropic')
    if (anisotropic) gl.texParameteri(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 4)
  }

  private createShadowTarget(texture: WebGLTexture): WebGLFramebuffer {
    const { gl } = this
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, SHADOW_SIZE, SHADOW_SIZE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const target = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0)
    gl.drawBuffers([gl.NONE])
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return target
  }

  /** The colours come from the CSS, so the enamel follows the light and dark tokens. */
  paletteChanged(): void {
    this.paletteStale = true
  }

  private uploadPalette() {
    this.paletteStale = false
    const { gl, enamel } = this
    const { color } = readPalette()
    const names = MATERIAL_NAMES
    const colors = names.flatMap((name) =>
      MATERIALS[name].token ? toLight(color(MATERIALS[name].token)) : [0, 0, 0],
    )
    enamel.use()
    gl.uniform3fv(enamel.uniform('uColor'), colors)
    gl.uniform1i(enamel.uniform('uRoom'), 0)
    gl.uniform1i(enamel.uniform('uReflectance'), 1)
    gl.uniform1i(enamel.uniform('uShadow'), 2)
    gl.uniformMatrix4fv(enamel.uniform('uSunView'), false, this.sunView)
  }

  resize(width: number, height: number): void {
    const ratio = Math.min(window.devicePixelRatio, 2)
    this.canvas.width = Math.floor(width * ratio)
    this.canvas.height = Math.floor(height * ratio)
    const aspect = width / height
    // Keep the whole machine in frame whichever side is the tight one.
    const distance = 16.4 * Math.max(1, 1.12 / aspect)
    const target: Vec3 = [0.1, 1.85, 0]
    this.eye = [0, 2.2 + distance * 0.27, distance]
    this.axes = cameraAxes(this.eye, target)
    this.projection = perspective(FOV, aspect, 0.1, 60)
    this.camera = multiply(this.projection, lookAt(this.eye, target))
  }

  /** Turns the machine; both values are offsets from its resting pose. */
  turn(yaw: number, pitch: number): void {
    this.targetYaw = REST_YAW + Math.max(-1.05, Math.min(1.5, yaw))
    this.targetPitch = REST_PITCH + Math.max(-0.12, Math.min(0.3, pitch))
  }

  private get redKey(): Key {
    return this.keys[this.keys.length - 1]
  }

  /** Sinks the key with this legend. Returns false when there is no such key. */
  press(legend: string, now: number): boolean {
    const index = legend === ' ' ? LEGENDS.length : LEGENDS.indexOf(legend.toUpperCase())
    if (index < 0) return false
    this.keys[index].pressedUntil = now + 130
    return true
  }

  pressRed(now: number): void {
    this.redKey.pressedUntil = now + 180
  }

  private get machine(): Mat4 {
    return multiply(rotation('x', this.pitch), rotation('y', this.yaw))
  }

  /** Whether a point, in −1…1 canvas coordinates, is over the red key. */
  hitsRed(x: number, y: number): boolean {
    const [right, up, back] = this.axes
    const px = x / this.projection[0]
    const py = y / this.projection[5]
    const ray = back.map((b, k) => px * right[k] + py * up[k] - b) as unknown as Vec3
    // From the world into the space of the key, where it is a plain box.
    const { x: keyX, z: keyZ, height } = this.redKey
    const toKey = invertRigid(at(multiply(this.machine, DECK), keyX, height, keyZ))
    return rayHitsBox(transform(toKey, this.eye, 1), transform(toKey, ray, 0), RED_TARGET)
  }

  screenChanged(): void {
    this.screenStale = true
  }

  setLamp(on: boolean): void {
    this.lamp = on ? 1.2 : 0.05
  }

  /** Eases towards the targets and draws. Returns true while still moving. */
  render(now: number, instant = false): boolean {
    let moving = false
    const ease = (from: number, to: number, rate: number) => {
      if (from === to) return to
      this.shadowStale = true
      if (instant || Math.abs(to - from) < 0.0006) return to
      moving = true
      return from + (to - from) * rate
    }
    this.yaw = ease(this.yaw, this.targetYaw, 0.12)
    this.pitch = ease(this.pitch, this.targetPitch, 0.12)
    for (const key of this.keys) {
      const down = key.pressedUntil > now
      if (down) moving = true
      key.height = ease(key.height, down ? KEY_HEIGHT - KEY_TRAVEL : KEY_HEIGHT, 0.45)
    }
    if (!this.gl.isContextLost()) this.draw()
    return moving
  }

  private draw() {
    const { gl, camera, machine, enamel, table, picture, parts } = this
    if (this.paletteStale) this.uploadPalette()
    if (this.screenStale) this.uploadScreen()
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)
    gl.disable(gl.BLEND)
    if (this.shadowStale) this.drawShadow(machine)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    enamel.use()
    this.useView(enamel, machine, camera)
    gl.uniform3fv(enamel.uniform('uEye'), this.eye)
    gl.uniform1f(enamel.uniform('uOpacity'), 1)
    gl.uniform4fv(
      enamel.uniform('uFinish'),
      MATERIAL_NAMES.flatMap((name) => [
        ...MATERIALS[name].finish,
        name === 'lamp' ? this.lamp : 0,
      ]),
    )
    this.drawSolids()

    picture.use()
    this.useView(picture, machine, camera)
    gl.uniform1i(picture.uniform('uCells'), 1)
    gl.uniform1i(picture.uniform('uPicture'), 4)
    gl.uniform4f(picture.uniform('uInk'), 0, 0, 0, 0)
    this.drawPart(parts.tube)

    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.uniform1i(picture.uniform('uCells'), LEGEND_CELLS)
    gl.uniform1i(picture.uniform('uPicture'), 3)
    gl.uniform4f(picture.uniform('uInk'), 0.0060488, 0.0221739, 0.0241576, 1)
    this.drawPart(parts.legend, 1, LEGENDS.length)

    table.use()
    gl.uniformMatrix4fv(table.uniform('uCamera'), false, camera)
    gl.uniformMatrix4fv(table.uniform('uSunView'), false, this.sunView)
    gl.uniform1i(table.uniform('uShadow'), 2)
    gl.uniform3f(table.uniform('uColor'), 0.0033465, 0.0137021, 0.0122865)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    enamel.use()
    gl.uniform1f(enamel.uniform('uOpacity'), 0.16)
    this.drawPart(parts.glass)
  }

  private uploadScreen() {
    this.screenStale = false
    const { gl } = this
    gl.activeTexture(gl.TEXTURE4)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.source)
    gl.generateMipmap(gl.TEXTURE_2D)
  }

  /** Moves the keys and draws the machine again from the side of the sun. */
  private drawShadow(machine: Mat4) {
    this.shadowStale = false
    const { gl, shadow } = this
    const offsets = this.keys.flatMap(({ x, z, height }) => transform(DECK, [x, height, z], 1))
    gl.bindBuffer(gl.ARRAY_BUFFER, this.offsets)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([0, 0, 0, ...offsets]))

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget)
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.cullFace(gl.FRONT) // The far sides throw it, which keeps the near ones clean.
    shadow.use()
    this.useView(shadow, machine, this.sunView)
    this.drawSolids()
    gl.cullFace(gl.BACK)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  private useView(program: Program, machine: Mat4, camera: Mat4) {
    this.gl.uniformMatrix4fv(program.uniform('uMachine'), false, machine)
    this.gl.uniformMatrix4fv(program.uniform('uCamera'), false, camera)
  }

  private drawSolids() {
    const { parts } = this
    this.drawPart(parts.still)
    this.drawPart(parts.cap, 1, LEGENDS.length)
    this.drawPart(parts.space, LEGENDS.length + 1)
    this.drawPart(parts.red, LEGENDS.length + 2)
  }

  /** Draws a part once for every offset it has. Offset 0 leaves it where it is. */
  private drawPart(part: Part, offset = 0, copies = 1) {
    const { gl } = this
    gl.bindBuffer(gl.ARRAY_BUFFER, this.offsets)
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, offset * 12)
    gl.drawElementsInstanced(gl.TRIANGLES, part.count, gl.UNSIGNED_SHORT, part.offset, copies)
  }

  dispose(): void {
    this.gl.deleteFramebuffer(this.shadowTarget)
    this.context.dispose()
  }
}
