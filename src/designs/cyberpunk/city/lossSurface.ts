/**
 * The toy loss surface the city is built from. Pure maths, no rendering:
 * `u` runs left → right and `v` far → near, both in [-1, 1].
 */

/** A Gaussian bump: positive amplitude is a hill, negative is a well. */
interface Bump {
  u: number
  v: number
  amplitude: number
  spread: number
}

const BUMPS: Bump[] = [
  { u: -0.42, v: -0.28, amplitude: 0.62, spread: 0.05 },
  { u: 0.62, v: -0.38, amplitude: 0.78, spread: 0.06 },
  { u: 0.12, v: -0.62, amplitude: 0.45, spread: 0.035 },
  { u: -0.8, v: 0.3, amplitude: 0.3, spread: 0.05 },
  { u: 0.78, v: 0.42, amplitude: 0.22, spread: 0.03 },
  // A local minimum: plain gradient descent can get stuck here, on purpose.
  { u: -0.42, v: 0.3, amplitude: -0.3, spread: 0.03 },
  { u: 0.2, v: 0.16, amplitude: -0.34, spread: 0.05 },
]

/** Loss at a point. Always positive; the global minimum sits near (0.2, 0.17). */
export function loss(u: number, v: number): number {
  let value = 0.42 + 0.5 * (u - 0.14) ** 2 + 0.55 * (v - 0.24) ** 2
  for (const b of BUMPS) {
    value += b.amplitude * Math.exp(-((u - b.u) ** 2 + (v - b.v) ** 2) / b.spread)
  }
  value += 0.018 * Math.sin(9 * u + 1) * Math.cos(8 * v)
  return Math.max(value, 0.02)
}

/** Central-difference gradient; accurate enough for a surface this smooth. */
export function gradient(u: number, v: number): [number, number] {
  const e = 1e-3
  return [
    (loss(u + e, v) - loss(u - e, v)) / (2 * e),
    (loss(u, v + e) - loss(u, v - e)) / (2 * e),
  ]
}

export interface DescentStep {
  u: number
  v: number
  loss: number
}

/**
 * SGD with momentum from a starting point, returned as the full path:
 *   m ← β·m + ∇L(w),  w ← w − η·m
 * Stops when the step becomes negligible or after `maxSteps`.
 */
export function descend(
  u: number,
  v: number,
  { learningRate = 0.0085, momentum = 0.86, maxSteps = 160 } = {},
): DescentStep[] {
  const path: DescentStep[] = [{ u, v, loss: loss(u, v) }]
  let mu = 0
  let mv = 0
  for (let step = 0; step < maxSteps; step += 1) {
    const [gu, gv] = gradient(u, v)
    mu = momentum * mu + gu
    mv = momentum * mv + gv
    u = Math.min(0.97, Math.max(-0.97, u - learningRate * mu))
    v = Math.min(0.97, Math.max(-0.97, v - learningRate * mv))
    path.push({ u, v, loss: loss(u, v) })
    if (step > 12 && Math.hypot(mu, mv) * learningRate < 4e-4) break
  }
  return path
}
