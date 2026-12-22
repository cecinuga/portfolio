/**
 * The network on the machine's screen: a real multilayer perceptron, trained
 * live. It is written in Rust (see wasm/network) and compiled to WebAssembly,
 * which here learns about 13 times as fast as the same network in JavaScript.
 */
import { once } from '../../../utils/once'
import type { Point } from './datasets'
import simdModule from './network-simd.wasm?inline'
import plainModule from './network.wasm?url'

/** Size of the picture of what the network thinks, in cells. */
export const COLUMNS = 64
export const ROWS = 48
/** Number of points that it learns from. */
export const POINTS = 140

interface Exports {
  memory: WebAssembly.Memory
  points(): number
  pixels(): number
  restart(seed: number): void
  train(epochs: number, rate: number, goal: number): number
  loss(): number
  paint(): void
}

export interface Network {
  epoch: number
  readonly loss: number
  /** Starts over on other points, with random weights that depend on the seed only. */
  restart(points: Point[], seed: number): void
  /** Trains for some epochs, or until the loss is under `goal`. */
  train(epochs: number, rate: number, goal: number): void
  /** Colours each cell by the class it would go to. The image is reused every time. */
  paint(): ImageData
}

/** The small module travels inside this script. Browsers from before 2023 fetch the other one. */
async function moduleBytes(): Promise<BufferSource> {
  const base64 = simdModule.slice(simdModule.indexOf(',') + 1)
  const simd = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
  if (WebAssembly.validate(simd)) return simd
  return (await fetch(plainModule)).arrayBuffer()
}

/** One network for the page. Its memory is a single block of 64 KB. */
export const network = once(async () => {
  const { instance } = await WebAssembly.instantiate(await moduleBytes())
  const wasm = instance.exports as unknown as Exports
  const { buffer } = wasm.memory
  const inputs = new Float32Array(buffer, wasm.points(), POINTS * 3)
  // The canvas reads straight from the memory that Rust writes.
  const pixels = new Uint8ClampedArray(buffer, wasm.pixels(), COLUMNS * ROWS * 4)
  const picture = new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>, COLUMNS, ROWS)

  const network: Network = {
    epoch: 0,
    get loss() {
      return wasm.loss()
    },
    restart(points, seed) {
      points.forEach(({ x, y, label }, i) => {
        inputs[i] = x
        inputs[POINTS + i] = y
        inputs[POINTS * 2 + i] = label
      })
      wasm.restart(seed)
      this.epoch = 0
    },
    train(epochs, rate, goal) {
      this.epoch = wasm.train(epochs, rate, goal)
    },
    paint() {
      wasm.paint()
      return picture
    },
  }
  return network
})
