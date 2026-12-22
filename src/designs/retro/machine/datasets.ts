export interface Point {
  x: number
  y: number
  label: 0 | 1
}

export type DatasetName = 'moons' | 'rings' | 'spiral'

export const DATASETS: DatasetName[] = ['moons', 'rings', 'spiral']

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

