import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShadowMaterial,
  Shape,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  type Material,
  type Object3D,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export interface MachinePalette {
  body: string
  head: string
  key: string
  accent: string
  red: string
  dark: string
}

/** Italian typewriter layout: QZERTY, with M on the home row. */
const KEY_ROWS = ['1234567890', 'QZERTYUIOP', 'ASDFGHJKLM', 'WXCVBN,;:']

const KEY_PITCH = 0.43
const DECK_ANGLE = 0.235
const REST_YAW = -0.42
const REST_PITCH = 0.03
const KEY_TRAVEL = 0.09

interface Key {
  group: Group
  pressedUntil: number
}

/** Closed superellipse |x/a|ⁿ + |y/b|ⁿ = 1: the outline of a picture tube. */
function tubeShape(halfWidth: number, halfHeight: number, exponent: number): Shape {
  const shape = new Shape()
  const segments = 144
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const x = Math.sign(c) * Math.abs(c) ** (2 / exponent) * halfWidth
    const y = Math.sign(s) * Math.abs(s) ** (2 / exponent) * halfHeight
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  return shape
}

/** Bulging glass: a grid pulled towards a disc, then pushed out at the centre. */
function glassGeometry(halfWidth: number, halfHeight: number, bulge: number): BufferGeometry {
  const steps = 28
  const squircle = 0.42
  const positions: number[] = []
  const uvs: number[] = []
  const index: number[] = []
  for (let row = 0; row <= steps; row++) {
    for (let column = 0; column <= steps; column++) {
      const u = (column / steps) * 2 - 1
      const v = (row / steps) * 2 - 1
      const x = u * Math.sqrt(1 - (squircle * v * v) / 2)
      const y = v * Math.sqrt(1 - (squircle * u * u) / 2)
      positions.push(x * halfWidth, y * halfHeight, bulge * (1 - (x * x + y * y) / 2))
      uvs.push((u + 1) / 2, (v + 1) / 2)
      if (row < steps && column < steps) {
        const a = row * (steps + 1) + column
        index.push(a, a + 1, a + steps + 1, a + 1, a + steps + 2, a + steps + 1)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** Draws every key legend into one texture and returns a plane per glyph. */
function legendAtlas(glyphs: string[]): { texture: CanvasTexture; plane: (glyph: string) => PlaneGeometry } {
  const cells = 8
  const cell = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = cells * cell
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#12292b'
    context.font = '600 40px Archivo, "Helvetica Neue", Arial, sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    glyphs.forEach((glyph, i) => {
      context.fillText(glyph, ((i % cells) + 0.5) * cell, (Math.floor(i / cells) + 0.53) * cell)
    })
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return {
    texture,
    plane(glyph) {
      const i = glyphs.indexOf(glyph)
      const u = (i % cells) / cells
      const v = 1 - (Math.floor(i / cells) + 1) / cells
      const geometry = new PlaneGeometry(0.27, 0.27)
      const uv = geometry.getAttribute('uv')
      for (let k = 0; k < uv.count; k++) uv.setXY(k, u + uv.getX(k) / cells, v + uv.getY(k) / cells)
      return geometry
    },
  }
}

/**
 * The desktop computer. Owns the WebGL side only: the picture on the screen
 * is whatever canvas it is given, and it renders only when something moved.
 */
export class MachineScene {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(25, 1, 0.1, 60)
  private machine = new Group()
  private screenTexture: CanvasTexture
  private keys = new Map<string, Key>()
  private redKey!: Key
  private redTargets: Object3D[] = []
  private lamp!: MeshStandardMaterial
  private materials: Record<keyof MachinePalette, MeshStandardMaterial>
  private raycaster = new Raycaster()
  private yaw = REST_YAW
  private pitch = REST_PITCH
  private targetYaw = REST_YAW
  private targetPitch = REST_PITCH

  constructor(canvas: HTMLCanvasElement, picture: HTMLCanvasElement, palette: MachinePalette) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = NeutralToneMapping
    this.renderer.toneMappingExposure = 1
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap

    const pmrem = new PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.55
    pmrem.dispose()

    const enamel = (roughness: number, clearcoat: number) =>
      new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: 0.35 })
    this.materials = {
      body: enamel(0.5, 0.35),
      head: enamel(0.55, 0.2),
      key: enamel(0.5, 0.25),
      accent: enamel(0.5, 0.25),
      red: enamel(0.42, 0.4),
      dark: enamel(0.6, 0.1),
    }
    this.setPalette(palette)

    this.screenTexture = new CanvasTexture(picture)
    this.screenTexture.colorSpace = SRGBColorSpace
    this.screenTexture.anisotropy = 4

    this.buildBase()
    this.buildHead()
    this.buildKeyboard()
    this.buildLights()
    this.scene.add(this.machine)
  }

  setPalette(palette: MachinePalette): void {
    for (const name of Object.keys(palette) as (keyof MachinePalette)[]) {
      this.materials[name].color = new Color(palette[name])
    }
  }

  private add(
    geometry: BufferGeometry,
    material: Material,
    parent: Object3D,
    [x, y, z]: [number, number, number],
  ): Mesh {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  /** One continuous enamelled shell: low keyboard deck, then a sweep up to the neck. */
  private buildBase(): void {
    const width = 5.1
    const profile = new Shape()
    profile.moveTo(-2.75, 0)
    profile.lineTo(-2.75, 0.3)
    profile.lineTo(-0.42, 0.86)
    profile.bezierCurveTo(-0.1, 0.94, 0, 1.12, 0.26, 1.16)
    profile.lineTo(2.1, 1.16)
    profile.quadraticCurveTo(2.45, 1.16, 2.45, 0.8)
    profile.lineTo(2.45, 0)
    profile.closePath()
    const shell = new ExtrudeGeometry(profile, {
      depth: width,
      bevelEnabled: true,
      bevelSize: 0.1,
      bevelThickness: 0.14,
      bevelSegments: 5,
      curveSegments: 18,
    })
    shell.translate(0, 0.2, -width / 2)
    shell.rotateY(-Math.PI / 2)
    // After the turn the profile's −x (the keyboard side) must face the camera.
    shell.rotateY(Math.PI)
    this.add(shell, this.materials.body, this.machine, [0, 0, 0])
    this.add(new RoundedBoxGeometry(4.7, 0.2, 4.7, 2, 0.06), this.materials.dark, this.machine, [0, 0.1, 0.1])
    this.add(new CylinderGeometry(0.95, 1.15, 0.34, 48), this.materials.dark, this.machine, [0, 1.52, -1.1])
  }

  private buildHead(): void {
    const head = new Group()
    head.position.set(0, 3.13, -1.05)
    head.rotation.x = -0.07
    this.machine.add(head)

    const case_ = new ExtrudeGeometry(tubeShape(2.2, 1.42, 6), {
      depth: 1.7,
      bevelEnabled: true,
      bevelSize: 0.12,
      bevelThickness: 0.16,
      bevelSegments: 6,
    })
    case_.translate(0, 0, -0.85)
    this.add(case_, this.materials.head, head, [0, 0, 0])

    const back = new ExtrudeGeometry(tubeShape(1.6, 1.02, 5), {
      depth: 0.5,
      bevelEnabled: true,
      bevelSize: 0.3,
      bevelThickness: 0.4,
      bevelSegments: 5,
    })
    this.add(back, this.materials.body, head, [0, 0, -1.7])

    // Mustard band around the case, the machine's only stripe.
    const band = new ExtrudeGeometry(tubeShape(2.335, 1.555, 6), { depth: 0.2, bevelEnabled: false })
    this.add(band, this.materials.accent, head, [0, 0, -0.55])

    const front = 1.01
    const bezel = new ExtrudeGeometry(tubeShape(1.57, 1.2, 5), {
      depth: 0.02,
      bevelEnabled: true,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      bevelSegments: 3,
    })
    this.add(bezel, this.materials.dark, head, [-0.46, 0, front])

    const picture = new Mesh(
      glassGeometry(1.43, 1.06, 0.13),
      new MeshBasicMaterial({ map: this.screenTexture, toneMapped: false }),
    )
    picture.position.set(-0.46, 0, front + 0.05)
    head.add(picture)

    const glass = new Mesh(
      glassGeometry(1.43, 1.06, 0.13),
      new MeshPhysicalMaterial({
        color: 0x000000,
        roughness: 0.12,
        transparent: true,
        opacity: 0.16,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      }),
    )
    glass.position.set(-0.46, 0, front + 0.062)
    head.add(glass)

    // Control column: two knobs, the lamp, the speaker slots.
    const knob = (y: number, material: Material, angle: number) => {
      const group = new Group()
      group.position.set(1.66, y, front)
      group.rotation.z = angle
      head.add(group)
      const skirt = this.add(new CylinderGeometry(0.29, 0.31, 0.08, 40), this.materials.dark, group, [0, 0, 0.03])
      skirt.rotation.x = Math.PI / 2
      const cap = this.add(new CylinderGeometry(0.21, 0.24, 0.24, 40), material, group, [0, 0, 0.16])
      cap.rotation.x = Math.PI / 2
      this.add(new RoundedBoxGeometry(0.045, 0.2, 0.03, 2, 0.012), this.materials.dark, group, [0, 0.09, 0.28])
    }
    knob(0.82, this.materials.accent, -0.6)
    knob(0.1, this.materials.body, 0.5)
    for (let i = 0; i < 5; i++) {
      this.add(new RoundedBoxGeometry(0.52, 0.055, 0.05, 2, 0.02), this.materials.dark, head, [1.66, -0.46 - i * 0.13, front])
    }

    this.lamp = new MeshStandardMaterial({ color: 0xf2b531, emissive: 0xf2b531, emissiveIntensity: 1.2, roughness: 0.3 })
    const lamp = this.add(new CylinderGeometry(0.055, 0.055, 0.06, 20), this.lamp, head, [1.66, 1.18, front])
    lamp.rotation.x = Math.PI / 2
  }

  private buildKeyboard(): void {
    const deck = new Group()
    // Origin at the middle of the sloping deck, tilted to lie on it.
    deck.position.set(0, 0.2 + 0.58 + 0.1, 1.58)
    deck.rotation.x = DECK_ANGLE
    this.machine.add(deck)

    const well = new RoundedBoxGeometry(4.95, 0.08, 2.1, 3, 0.04)
    this.add(well, this.materials.dark, deck, [0, 0.0, 0.02])

    const glyphs = KEY_ROWS.join('').split('')
    const atlas = legendAtlas(glyphs)
    const legendMaterial = new MeshBasicMaterial({ map: atlas.texture, transparent: true, depthWrite: false })
    const capGeometry = new RoundedBoxGeometry(0.36, 0.22, 0.34, 4, 0.07)

    const place = (geometry: BufferGeometry, material: Material, x: number, z: number): Key => {
      const group = new Group()
      group.position.set(x, 0.17, z)
      this.add(geometry, material, group, [0, 0, 0])
      deck.add(group)
      return { group, pressedUntil: 0 }
    }

    const offsets = [0, 0.1, 0.2, 0.3]
    KEY_ROWS.forEach((row, r) => {
      row.split('').forEach((glyph, c) => {
        const x = -2.12 + offsets[r] + c * KEY_PITCH
        const z = -0.74 + r * 0.4
        const key = place(capGeometry, this.materials.key, x, z)
        const legend = new Mesh(atlas.plane(glyph), legendMaterial)
        legend.rotation.x = -Math.PI / 2
        legend.position.y = 0.112
        key.group.add(legend)
        this.keys.set(glyph, key)
      })
    })
    this.keys.set(' ', place(new RoundedBoxGeometry(2.5, 0.2, 0.3, 4, 0.07), this.materials.key, -0.1, 0.86))

    // The one red key.
    this.redKey = place(new RoundedBoxGeometry(0.4, 0.26, 0.76, 4, 0.08), this.materials.red, 2.2, 0.68)
    // A larger invisible target, so a finger can hit it.
    const target = new Mesh(new PlaneGeometry(0.9, 1.2), new MeshBasicMaterial({ visible: false }))
    target.rotation.x = -Math.PI / 2
    target.position.set(0, 0.15, 0)
    this.redKey.group.add(target)
    this.redTargets = [target, ...this.redKey.group.children]
  }

  private buildLights(): void {
    this.scene.add(new HemisphereLight(0xffffff, 0x9dbab2, 0.9))
    const sun = new DirectionalLight(0xfff4e0, 2.3)
    sun.position.set(-4.5, 8.5, 6)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.left = -5
    sun.shadow.camera.right = 8
    sun.shadow.camera.top = 5.5
    sun.shadow.camera.bottom = -5
    sun.shadow.radius = 5
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.02
    this.scene.add(sun)

    const floor = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: 0.24, color: 0x0b1f1d }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.scene.add(floor)
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    // Keep the whole machine in frame whichever side is the tight one.
    const distance = 16.4 * Math.max(1, 1.12 / this.camera.aspect)
    this.camera.position.set(0, 2.2 + distance * 0.27, distance)
    this.camera.lookAt(0.1, 1.85, 0)
    this.camera.updateProjectionMatrix()
  }

  /** Turns the machine; both values are offsets from its resting pose. */
  turn(yaw: number, pitch: number): void {
    this.targetYaw = REST_YAW + Math.max(-1.05, Math.min(1.5, yaw))
    this.targetPitch = REST_PITCH + Math.max(-0.12, Math.min(0.3, pitch))
  }

  /** Sinks the key with this legend. Returns false when there is no such key. */
  press(legend: string, now: number): boolean {
    const key = this.keys.get(legend.toUpperCase())
    if (key) key.pressedUntil = now + 130
    return key !== undefined
  }

  pressRed(now: number): void {
    this.redKey.pressedUntil = now + 180
  }

  /** Whether a point, in −1…1 canvas coordinates, is over the red key. */
  hitsRed(x: number, y: number): boolean {
    this.raycaster.setFromCamera(new Vector2(x, y), this.camera)
    return this.raycaster.intersectObjects(this.redTargets, false).length > 0
  }

  screenChanged(): void {
    this.screenTexture.needsUpdate = true
  }

  setLamp(on: boolean): void {
    this.lamp.emissiveIntensity = on ? 1.2 : 0.05
  }

  /** Eases towards the targets and draws. Returns true while still moving. */
  render(now: number, instant = false): boolean {
    let moving = false
    const ease = (from: number, to: number, rate: number) => {
      if (instant || Math.abs(to - from) < 0.0006) return to
      moving = true
      return from + (to - from) * rate
    }
    this.yaw = ease(this.yaw, this.targetYaw, 0.12)
    this.pitch = ease(this.pitch, this.targetPitch, 0.12)
    this.machine.rotation.set(this.pitch, this.yaw, 0)
    for (const key of [...this.keys.values(), this.redKey]) {
      const down = key.pressedUntil > now
      if (down) moving = true
      key.group.position.y = ease(key.group.position.y, down ? 0.17 - KEY_TRAVEL : 0.17, 0.45)
    }
    this.renderer.render(this.scene, this.camera)
    return moving
  }

  dispose(): void {
    this.scene.traverse((object) => {
      if (object instanceof Mesh) {
        object.geometry.dispose()
        const material = object.material as Material | Material[]
        for (const each of Array.isArray(material) ? material : [material]) each.dispose()
      }
    })
    this.scene.environment?.dispose()
    this.screenTexture.dispose()
    this.renderer.dispose()
  }
}
