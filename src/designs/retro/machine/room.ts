/**
 * The room that the machine reflects: a grey studio with a few lamps, already
 * blurred for four degrees of roughness, plus the table that says how much light
 * a surface reflects. Working this out takes a GPU a while and megabytes of
 * memory, so it was done once; see tools/bake-room.
 */
import data from './room.txt?raw'

/** The full chain has a level for each of 0…5; the two sharpest are not used here. */
export const ROOM_LEVELS = 5
export const FIRST_LEVEL = 2

/** Side of a cube face at each level, and the darkest and brightest value as powers of two. */
const LEVELS = [
  { side: 64, darkest: -3.6985, brightest: 4.944 },
  { side: 32, darkest: -2.3427, brightest: 3.7177 },
  { side: 16, darkest: -1.4599, brightest: 2.2691 },
  { side: 8, darkest: -1.1006, brightest: 1.0196 },
]
const FACES = 6
const TABLE_SIDE = 16

/** Values are written as one of 91 characters: # to ~ without the backslash. */
const BASE = 91

/** Reads the values back, moving along the text. */
function reader() {
  let at = 0
  return () => {
    const code = data.charCodeAt(at)
    at += 1
    return code - (code > 92 ? 36 : 35)
  }
}

/** Uploads the room as a cube map and the reflectance as a small table. */
export function uploadRoom(gl: WebGL2RenderingContext, room: WebGLTexture, reflectance: WebGLTexture) {
  const read = reader()
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, room)
  LEVELS.forEach(({ side, darkest, brightest }, level) => {
    for (let face = 0; face < FACES; face += 1) {
      const steps = new Int16Array(side * side)
      const light = new Float32Array(side * side)
      for (let i = 0; i < steps.length; i += 1) {
        // Written as the difference from what the texels to the left and above
        // suggest. In a blurred picture that is nearly always zero, which packs well.
        const left = steps[i - 1]
        const above = steps[i - side]
        const guess =
          i === 0 ? 0 : i < side ? left : i % side ? left + above - steps[i - side - 1] : above
        const step = (read() - (BASE >> 1) + guess) % BASE
        steps[i] = step < 0 ? step + BASE : step
        light[i] = 2 ** (darkest + (steps[i] / (BASE - 1)) * (brightest - darkest))
      }
      const target = gl.TEXTURE_CUBE_MAP_POSITIVE_X + face
      gl.texImage2D(target, level, gl.R16F, side, side, 0, gl.RED, gl.FLOAT, light)
    }
  })
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAX_LEVEL, LEVELS.length - 1)
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)

  const table = Float32Array.from({ length: TABLE_SIDE * TABLE_SIDE * 2 }, () => {
    const high = read()
    return (high * BASE + read()) / (BASE * BASE - 1)
  })
  gl.bindTexture(gl.TEXTURE_2D, reflectance)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, TABLE_SIDE, TABLE_SIDE, 0, gl.RG, gl.FLOAT, table)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
}
