import { normalize, transform, type Mat4, type Vec3 } from '../../../gl/matrix'

/** Three numbers per vertex and three vertices per triangle, as WebGL wants them. */
export interface Mesh {
  positions: number[]
  /**
   * One normal per vertex for a rounded surface. A mesh without them is faceted:
   * its shader finds the direction each triangle faces by itself.
   */
  normals?: number[]
  indices: number[]
}

export type Outline = [x: number, y: number][]

/** Closed superellipse |x/a|ⁿ + |y/b|ⁿ = 1: the outline of a picture tube. */
export function tubeOutline(halfWidth: number, halfHeight: number, exponent: number): Outline {
  const segments = 144
  const bend = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / exponent)
  return Array.from({ length: segments }, (_, i) => {
    const angle = -(i / segments) * Math.PI * 2
    return [bend(Math.cos(angle)) * halfWidth, bend(Math.sin(angle)) * halfHeight]
  })
}

/** Points on a Bézier curve through any number of controls, without its start. */
export function curve(controls: Outline, steps: number): Outline {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps
    let points = controls
    while (points.length > 1) {
      points = points.slice(1).map(([x, y], k) => [
        points[k][0] + (x - points[k][0]) * t,
        points[k][1] + (y - points[k][1]) * t,
      ])
    }
    return points[0]
  })
}

/** How far a corner moves so that both of its edges move out by one. */
function miter(outline: Outline, i: number): [number, number] {
  const at = (k: number) => outline[(k + outline.length) % outline.length]
  const [x, y] = at(i)
  const [ax, ay] = normalize([x - at(i - 1)[0], y - at(i - 1)[1], 0])
  const [bx, by] = normalize([at(i + 1)[0] - x, at(i + 1)[1] - y, 0])
  // Outward is to the left of a clockwise outline: (−dy, dx).
  const spread = 1 + ax * bx + ay * by
  return [(-ay - by) / spread, (ax + bx) / spread]
}

interface Bevel {
  /** How far the edge is rounded: sideways, and along the depth. */
  size: number
  thickness: number
  segments: number
}

/**
 * Gives an outline a depth and rounds its two edges. The outline runs clockwise,
 * and its first point has to see all the others, because the lids fan out from it.
 */
export function extrude(outline: Outline, depth: number, bevel?: Bevel): Mesh {
  const layers: { grow: number; z: number }[] = [
    { grow: bevel?.size ?? 0, z: 0 },
    { grow: bevel?.size ?? 0, z: depth },
  ]
  for (let b = (bevel?.segments ?? 0) - 1; bevel && b >= 0; b -= 1) {
    const angle = ((b / bevel.segments) * Math.PI) / 2
    const grow = bevel.size * Math.sin(angle)
    const z = bevel.thickness * Math.cos(angle)
    layers.unshift({ grow, z: -z })
    layers.push({ grow, z: depth + z })
  }
  const count = outline.length
  const miters = outline.map((_, i) => miter(outline, i))
  const positions = layers.flatMap(({ grow, z }) =>
    outline.flatMap(([x, y], i) => [x + miters[i][0] * grow, y + miters[i][1] * grow, z]),
  )
  const indices: number[] = []
  const top = (layers.length - 1) * count
  for (let i = 2; i < count; i += 1) {
    indices.push(0, i - 1, i, top, top + i, top + i - 1)
  }
  for (let layer = 0; layer < layers.length - 1; layer += 1) {
    for (let i = 0; i < count; i += 1) {
      const here = layer * count + i
      const before = layer * count + ((i + count - 1) % count)
      indices.push(here, before, here + count, before, before + count, here + count)
    }
  }
  return { positions, indices }
}

/** Two triangles for every square of a grid of (columns + 1) × (rows + 1) points. */
function gridIndices(columns: number, rows: number, first = 0): number[] {
  const indices: number[] = []
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = first + row * (columns + 1) + column
      const b = a + columns + 1
      indices.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  return indices
}

/** A box with every edge rounded. */
export function roundedBox(size: Vec3, segments: number, radius: number): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  const steps = segments * 2 + 1
  // Each face is a grid whose middle squares are the flat part. The offset of a
  // point from its nearest inner corner is also its normal.
  const round = (step: number) => (step <= segments ? step - segments : step - segments - 1) / steps
  for (const axis of [0, 1, 2]) {
    for (const side of [-1, 1]) {
      indices.push(...gridIndices(steps, steps, positions.length / 3))
      for (let row = 0; row <= steps; row += 1) {
        for (let column = 0; column <= steps; column += 1) {
          const offset = [0, 0, 0]
          const corner = [0, 0, 0]
          offset[axis] = (side * segments) / steps
          corner[axis] = side
          // On the far side the first axis runs backwards, to keep the winding.
          offset[(axis + 1) % 3] = round(column) * side
          corner[(axis + 1) % 3] = (column <= segments ? -1 : 1) * side
          offset[(axis + 2) % 3] = round(row)
          corner[(axis + 2) % 3] = row <= segments ? -1 : 1
          const normal = normalize(offset as unknown as Vec3)
          normals.push(...normal)
          for (const k of [0, 1, 2]) {
            positions.push(corner[k] * (size[k] / 2 - radius) + normal[k] * radius)
          }
        }
      }
    }
  }
  return { positions, normals, indices }
}

/** An upright cylinder, or a cone cut short, closed at both ends. */
export function cylinder(top: number, bottom: number, height: number, sides: number): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const ring = (radius: number, y: number, up: number) => {
    for (let i = 0; i <= sides; i += 1) {
      const angle = (i / sides) * Math.PI * 2
      const x = Math.sin(angle)
      const z = Math.cos(angle)
      positions.push(radius * x, y, radius * z)
      normals.push(...(Number.isFinite(up) ? normalize([x, up, z]) : [0, Math.sign(up), 0]))
    }
  }
  const slope = (bottom - top) / height
  ring(bottom, -height / 2, slope)
  ring(top, height / 2, slope)
  ring(bottom, -height / 2, -Infinity)
  ring(top, height / 2, Infinity)
  const indices = gridIndices(sides, 1)
  const row = sides + 1
  for (let i = 2; i < sides; i += 1) {
    indices.push(2 * row, 2 * row + i, 2 * row + i - 1, 3 * row, 3 * row + i - 1, 3 * row + i)
  }
  return { positions, normals, indices }
}

/** Bulging glass: a grid pulled towards a disc, then pushed out at the centre. */
export function glass(halfWidth: number, halfHeight: number, bulge: number): Mesh & { uvs: number[] } {
  const steps = 28
  const squircle = 0.42
  const positions: number[] = []
  const uvs: number[] = []
  for (let row = 0; row <= steps; row += 1) {
    for (let column = 0; column <= steps; column += 1) {
      const u = (column / steps) * 2 - 1
      const v = (row / steps) * 2 - 1
      const x = u * Math.sqrt(1 - (squircle * v * v) / 2)
      const y = v * Math.sqrt(1 - (squircle * u * u) / 2)
      positions.push(x * halfWidth, y * halfHeight, bulge * (1 - (x * x + y * y) / 2))
      uvs.push(column / steps, 1 - row / steps)
    }
  }
  const indices = gridIndices(steps, steps)
  return { positions, uvs, indices, normals: smoothNormals(positions, indices) }
}

/** Each vertex faces the average way of its triangles, larger ones counting more. */
function smoothNormals(positions: number[], indices: number[]): number[] {
  const sums = new Float64Array(positions.length)
  for (let t = 0; t < indices.length; t += 3) {
    const corners = [0, 1, 2].map((k) => indices[t + k] * 3)
    const [a, b, c] = corners.map((at) => positions.slice(at, at + 3))
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const face = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    for (const at of corners) for (const k of [0, 1, 2]) sums[at + k] += face[k]
  }
  return Array.from(sums, (value, i) => {
    const at = i - (i % 3)
    return value / Math.hypot(sums[at], sums[at + 1], sums[at + 2])
  })
}

/** Bytes per vertex: the position, then the normal and a number of its own. */
export const VERTEX_BYTES = 20

/** A run of triangles in the index buffer. */
export interface Part {
  /** Where it starts, in bytes. */
  offset: number
  count: number
}

/** Collects meshes into one vertex and one index buffer. */
export class Assembly {
  private positions: number[] = []
  private extras: number[] = []
  private indices: number[] = []

  /** Adds a mesh where `place` puts it. `tag` comes back in the shader, for its material. */
  add({ positions, normals, indices }: Mesh, place: Mat4, tag: number) {
    const first = this.positions.length / 3
    for (let at = 0; at < positions.length; at += 3) {
      const triple = (from: number[]) => from.slice(at, at + 3) as unknown as Vec3
      const normal = normals ? transform(place, triple(normals), 0) : [0, 0, 0]
      this.positions.push(...transform(place, triple(positions), 1))
      this.extras.push(...normal.map((n) => Math.round(n * 32767)), tag)
    }
    for (const index of indices) this.indices.push(first + index)
  }

  /** Adds a mesh that shows a picture. It is not shaded, so its corners go where normals would. */
  addPicture({ positions, uvs, indices }: Omit<Mesh, 'normals'> & { uvs: number[] }, place: Mat4) {
    this.add({ positions, indices }, place, 0)
    const corners = uvs.length / 2
    for (let v = 0; v < corners; v += 1) {
      const at = this.extras.length - (corners - v) * 4
      this.extras[at] = Math.round(uvs[v * 2] * 32767)
      this.extras[at + 1] = Math.round(uvs[v * 2 + 1] * 32767)
    }
  }

  /** What `build` adds, as a part that can be drawn on its own. */
  part(build: () => void): Part {
    const start = this.indices.length
    build()
    return { offset: start * 2, count: this.indices.length - start }
  }

  finish(): { vertices: ArrayBuffer; indices: Uint16Array<ArrayBuffer> } {
    const count = this.positions.length / 3
    const vertices = new ArrayBuffer(count * VERTEX_BYTES)
    const floats = new Float32Array(vertices)
    const shorts = new Int16Array(vertices)
    for (let v = 0; v < count; v += 1) {
      for (let k = 0; k < 3; k += 1) floats[v * 5 + k] = this.positions[v * 3 + k]
      for (let k = 0; k < 4; k += 1) shorts[v * 10 + 6 + k] = this.extras[v * 4 + k]
    }
    return { vertices, indices: new Uint16Array(this.indices) }
  }
}

/** Whether a ray meets a box around the origin. */
export function rayHitsBox(origin: Vec3, direction: Vec3, size: Vec3): boolean {
  let enter = 0
  let leave = Infinity
  for (const k of [0, 1, 2]) {
    const a = (-size[k] / 2 - origin[k]) / direction[k]
    const b = (size[k] / 2 - origin[k]) / direction[k]
    enter = Math.max(enter, Math.min(a, b))
    leave = Math.min(leave, Math.max(a, b))
  }
  return enter <= leave
}
