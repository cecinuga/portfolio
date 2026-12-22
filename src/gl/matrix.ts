/** 4×4 matrices, column by column, the way WebGL reads them. */
export type Mat4 = Float32Array

export type Vec3 = readonly [number, number, number]

/** a · b */
export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16)
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + row] * b[column * 4 + k]
      out[column * 4 + row] = sum
    }
  }
  return out
}

/**
 * Perspective projection. `fov` is vertical, in radians. `shiftX` and `shiftY`
 * move the picture right and down by a fraction of the canvas, without the
 * distortion that turning the camera would bring.
 */
export function perspective(
  fov: number,
  aspect: number,
  near: number,
  far: number,
  shiftX = 0,
  shiftY = 0,
): Mat4 {
  const y = 1 / Math.tan(fov / 2)
  const out = new Float32Array(16)
  out[0] = y / aspect
  out[5] = y
  out[8] = -2 * shiftX
  out[9] = 2 * shiftY
  out[10] = (far + near) / (near - far)
  out[11] = -1
  out[14] = (2 * far * near) / (near - far)
  return out
}

/** Projection without perspective, for a light that shines from far away. */
export function orthographic(
  left: number,
  right: number,
  bottom: number,
  top: number,
  near: number,
  far: number,
): Mat4 {
  const out = new Float32Array(16)
  out[0] = 2 / (right - left)
  out[5] = 2 / (top - bottom)
  out[10] = 2 / (near - far)
  out[12] = (left + right) / (left - right)
  out[13] = (bottom + top) / (bottom - top)
  out[14] = (near + far) / (near - far)
  out[15] = 1
  return out
}

/** The axes of a camera at `eye` that looks at `target`: right, up and backward. */
export function cameraAxes(eye: Vec3, target: Vec3): [Vec3, Vec3, Vec3] {
  const back = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]])
  const right = normalize([back[2], 0, -back[0]])
  const up: Vec3 = [
    back[1] * right[2] - back[2] * right[1],
    back[2] * right[0] - back[0] * right[2],
    back[0] * right[1] - back[1] * right[0],
  ]
  return [right, up, back]
}

/** World to camera space. */
export function lookAt(eye: Vec3, target: Vec3): Mat4 {
  const [right, up, back] = cameraAxes(eye, target)
  return new Float32Array([
    right[0], up[0], back[0], 0,
    right[1], up[1], back[1], 0,
    right[2], up[2], back[2], 0,
    -dot(right, eye), -dot(up, eye), -dot(back, eye), 1,
  ])
}

export const translation = (x: number, y: number, z: number): Mat4 =>
  new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1])

/** Turns around one of the axes, by an angle in radians. */
export function rotation(axis: 'x' | 'y' | 'z', angle: number): Mat4 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  if (axis === 'x') return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1])
  if (axis === 'y') return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1])
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
}

/** m · (v, w): `w` is 1 for a point and 0 for a direction, which does not move. */
export function transform(m: Mat4, [x, y, z]: Vec3, w: 0 | 1): Vec3 {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12] * w,
    m[1] * x + m[5] * y + m[9] * z + m[13] * w,
    m[2] * x + m[6] * y + m[10] * z + m[14] * w,
  ]
}

/** The way back, for matrices that only turn and move. */
export function invertRigid(m: Mat4): Mat4 {
  const back = new Float32Array([
    m[0], m[4], m[8], 0,
    m[1], m[5], m[9], 0,
    m[2], m[6], m[10], 0,
    0, 0, 0, 1,
  ])
  back.set(transform(back, [-m[12], -m[13], -m[14]], 0), 12)
  return back
}

export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export function normalize([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}
