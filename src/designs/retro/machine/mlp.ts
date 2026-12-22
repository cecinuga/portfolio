/**
 * The network that trains on the machine's screen. Nothing is pre-recorded:
 * this is a real multilayer perceptron, 2 → 10 → 10 → 1, learning a binary
 * classification problem with full-batch gradient descent (Adam).
 *
 *   h1 = tanh(W1·x + b1)     h2 = tanh(W2·h1 + b2)     p = σ(W3·h2 + b3)
 *   L  = −mean( y·log p + (1 − y)·log(1 − p) )
 */

export interface Point {
  x: number
  y: number
  label: 0 | 1
}

export type DatasetName = 'moons' | 'rings' | 'spiral'

export const DATASETS: DatasetName[] = ['moons', 'rings', 'spiral']

const HIDDEN = 10
const SIZES = [2, HIDDEN, HIDDEN, 1]

/** Small deterministic PRNG, so a seed always replays the same training run. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Points in [-1, 1]², classes interleaved, with a little gaussian noise. */
export function makeDataset(name: DatasetName, count: number, seed: number): Point[] {
  const random = mulberry32(seed)
  const noise = (scale: number) =>
    scale * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
  return Array.from({ length: count }, (_, i) => {
    const label = (i % 2) as 0 | 1
    const t = random()
    if (name === 'rings') {
      const angle = 2 * Math.PI * t
      const radius = (label ? 0.78 : 0.3) + noise(0.05)
      return { x: radius * Math.cos(angle), y: radius * Math.sin(angle), label }
    }
    if (name === 'spiral') {
      const angle = 0.5 + t * 4.4 + label * Math.PI
      const radius = 0.14 + t * 0.74
      return {
        x: radius * Math.cos(angle) + noise(0.02),
        y: radius * Math.sin(angle) + noise(0.02),
        label,
      }
    }
    const angle = Math.PI * t
    return label
      ? { x: 0.3 - 0.62 * Math.cos(angle) + noise(0.05), y: 0.22 - 0.72 * Math.sin(angle) + noise(0.05), label }
      : { x: -0.3 + 0.62 * Math.cos(angle) + noise(0.05), y: -0.22 + 0.72 * Math.sin(angle) + noise(0.05), label }
  })
}

interface Layer {
  inputs: number
  outputs: number
  /** Row-major weights followed by the biases, with their Adam moments. */
  params: Float32Array
  grads: Float32Array
  m: Float32Array
  v: Float32Array
}

export class Mlp {
  epoch = 0
  loss = Number.NaN
  private layers: Layer[]
  private activations: Float32Array[]
  private deltas: Float32Array[]

  constructor(seed: number) {
    const random = mulberry32(seed)
    this.layers = SIZES.slice(1).map((outputs, i) => {
      const inputs = SIZES[i]
      const length = outputs * (inputs + 1)
      const params = new Float32Array(length)
      // Xavier initialisation keeps tanh units out of saturation at epoch 0.
      const limit = Math.sqrt(6 / (inputs + outputs))
      for (let w = 0; w < outputs * inputs; w++) params[w] = (random() * 2 - 1) * limit
      return {
        inputs,
        outputs,
        params,
        grads: new Float32Array(length),
        m: new Float32Array(length),
        v: new Float32Array(length),
      }
    })
    this.activations = SIZES.map((size) => new Float32Array(size))
    this.deltas = SIZES.map((size) => new Float32Array(size))
  }

  /** Probability that (x, y) belongs to class 1. */
  predict(x: number, y: number): number {
    this.activations[0][0] = x
    this.activations[0][1] = y
    this.layers.forEach((layer, l) => {
      const input = this.activations[l]
      const output = this.activations[l + 1]
      const biases = layer.outputs * layer.inputs
      for (let o = 0; o < layer.outputs; o++) {
        let sum = layer.params[biases + o]
        for (let i = 0; i < layer.inputs; i++) sum += layer.params[o * layer.inputs + i] * input[i]
        output[o] = l === this.layers.length - 1 ? 1 / (1 + Math.exp(-sum)) : Math.tanh(sum)
      }
    })
    return this.activations[SIZES.length - 1][0]
  }

  /** One epoch: forward, backpropagation over every point, one Adam update. */
  step(points: Point[], learningRate = 0.02): void {
    const last = this.layers.length
    let loss = 0
    this.layers.forEach((layer) => layer.grads.fill(0))

    for (const point of points) {
      const p = this.predict(point.x, point.y)
      const safe = Math.min(Math.max(p, 1e-6), 1 - 1e-6)
      loss -= point.label ? Math.log(safe) : Math.log(1 - safe)
      // For a sigmoid output with cross-entropy, dL/dz collapses to p − y.
      this.deltas[last][0] = p - point.label
      for (let l = last - 1; l >= 0; l--) {
        const { inputs, outputs, params, grads } = this.layers[l]
        const input = this.activations[l]
        const delta = this.deltas[l + 1]
        const previous = this.deltas[l]
        previous.fill(0)
        for (let o = 0; o < outputs; o++) {
          for (let i = 0; i < inputs; i++) {
            grads[o * inputs + i] += delta[o] * input[i]
            previous[i] += delta[o] * params[o * inputs + i]
          }
          grads[outputs * inputs + o] += delta[o]
        }
        // d tanh(z)/dz = 1 − tanh(z)²
        for (let i = 0; i < inputs; i++) previous[i] *= 1 - input[i] * input[i]
      }
    }

    this.epoch += 1
    this.loss = loss / points.length
    const correct1 = 1 - 0.9 ** this.epoch
    const correct2 = 1 - 0.999 ** this.epoch
    for (const { params, grads, m, v } of this.layers) {
      for (let k = 0; k < params.length; k++) {
        const g = grads[k] / points.length
        m[k] = 0.9 * m[k] + 0.1 * g
        v[k] = 0.999 * v[k] + 0.001 * g * g
        params[k] -= (learningRate * (m[k] / correct1)) / (Math.sqrt(v[k] / correct2) + 1e-8)
      }
    }
  }
}
