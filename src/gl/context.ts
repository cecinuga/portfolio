/**
 * The thin layer both 3D scenes stand on. They draw a handful of known things,
 * so they talk to WebGL2 directly; a general engine would be a hundred times
 * the size of this folder.
 */

export interface Program {
  use(): void
  /** Location of a uniform; null, which WebGL ignores, for one the shader dropped. */
  uniform(name: string): WebGLUniformLocation | null
}

export interface Context {
  gl: WebGL2RenderingContext
  /** Starts compiling. The browser may do so on another thread: see `whenCompiled`. */
  program(vertex: string, fragment: string): Program
  buffer(data: BufferSource | number, usage?: GLenum, target?: GLenum): WebGLBuffer
  vertexArray(): WebGLVertexArrayObject
  texture(): WebGLTexture
  /** Runs `start` once every program so far can be used without a pause. */
  whenCompiled(start: () => void): void
  /** Gives the memory back. Loses the context for good if its canvas has left the page. */
  dispose(): void
}

/** `#version` has to be the very first line of a shader. */
const source = (code: string) => `#version 300 es\nprecision highp float;\n${code}`

/** Opens WebGL2 on a canvas. Throws where the browser has none. */
export function openContext(canvas: HTMLCanvasElement): Context {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!gl) throw new Error('WebGL2 is not available')
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  const programs: WebGLProgram[] = []
  const cleanups: (() => void)[] = []
  let frame = 0
  let disposed = false

  return {
    gl,
    program(vertex, fragment) {
      const program = gl.createProgram()
      for (const [type, code] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ] as const) {
        const shader = gl.createShader(type)!
        gl.shaderSource(shader, source(code))
        gl.compileShader(shader)
        gl.attachShader(program, shader)
        gl.deleteShader(shader) // Goes when the program does.
      }
      gl.linkProgram(program)
      programs.push(program)
      cleanups.push(() => gl.deleteProgram(program))

      const locations = new Map<string, WebGLUniformLocation | null>()
      return {
        use: () => gl.useProgram(program),
        uniform(name) {
          let location = locations.get(name)
          if (location === undefined) {
            location = gl.getUniformLocation(program, name)
            locations.set(name, location)
          }
          return location
        },
      }
    },

    buffer(data, usage = gl.STATIC_DRAW, target = gl.ARRAY_BUFFER) {
      const buffer = gl.createBuffer()
      gl.bindBuffer(target, buffer)
      // The two overloads look the same from here but not to TypeScript.
      if (typeof data === 'number') gl.bufferData(target, data, usage)
      else gl.bufferData(target, data, usage)
      cleanups.push(() => gl.deleteBuffer(buffer))
      return buffer
    },

    vertexArray() {
      const array = gl.createVertexArray()
      gl.bindVertexArray(array)
      cleanups.push(() => gl.deleteVertexArray(array))
      return array
    },

    texture() {
      const texture = gl.createTexture()
      cleanups.push(() => gl.deleteTexture(texture))
      return texture
    },

    whenCompiled(start) {
      const poll = () => {
        if (disposed) return
        const pending =
          parallel &&
          programs.some((p) => !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))
        if (pending) {
          frame = requestAnimationFrame(poll)
          return
        }
        const broken = programs.find((p) => !gl.getProgramParameter(p, gl.LINK_STATUS))
        if (broken) console.error('Shader:', gl.getProgramInfoLog(broken))
        else start()
      }
      poll()
    },

    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      cleanups.forEach((clean) => clean())
      // The picture is the largest thing a scene holds: often 50 MB and more.
      canvas.width = canvas.height = 1
      // A page may only have a few live contexts, so don't leave it to the collector.
      if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

export interface Attribute {
  location: number
  buffer: WebGLBuffer
  /** Numbers per vertex. */
  size: number
  /** Bytes from one vertex to the next, when the buffer holds more than this. */
  stride?: number
  offset?: number
  /** One value per instance instead of one per vertex. */
  instanced?: boolean
}

/** Adds float attributes to the bound vertex array. */
export function setAttributes(gl: WebGL2RenderingContext, attributes: Attribute[]) {
  for (const { location, buffer, size, stride = 0, offset = 0, instanced } of attributes) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset)
    if (instanced) gl.vertexAttribDivisor(location, 1)
  }
}
