import type { ArtName } from './drawings'

/** How a cut-out moves; each name is a `cutout--*` class in components.css. */
type Motion = 'swell' | 'ride' | 'rear' | 'fly' | 'walk' | 'drift' | 'pour'

interface PlaneBase {
  art: ArtName
  /** Distance behind the picture plane, in px. */
  z: number
  /** Distance from the bottom edge, in px at full scale. */
  b: number
  m?: Motion
  /** Duration of one motion cycle and its offset, in seconds. */
  t?: number
  d?: number
}

/** A cut-out that spans the whole width: water, hills, road, rain. */
export interface StripPlane extends PlaneBase {
  strip: true
  /** Height in px; the drawing's own height when absent. */
  h?: number
}

/** A single object standing on the stage. */
export interface PropPlane extends PlaneBase {
  strip?: false
  /** Drawn width in px at full scale. */
  w: number
  /** Left edge, and the left edge on narrow screens (900px and below). */
  x?: string
  mx?: string
  /** Anchored to the right edge by `dx` px instead (`mdx` on narrow screens). */
  right?: true
  dx?: number
  mdx?: number
  /** Left out on narrow screens. */
  wide?: true
  /** Path of the string that holds a kite. */
  line?: string
}

export type Plane = StripPlane | PropPlane

/** A print: planes from back to front, and the word on its cartouche. */
export interface Scene {
  kanji?: string
  planes: Plane[]
}

export type SceneName =
  | 'wave'
  | 'kites'
  | 'ships'
  | 'tokaido'
  | 'shower'
  | 'kite1'
  | 'kite2'
  | 'kite3'

export const SCENES: Record<SceneName, Scene> = {
  /** Home: the great wave, for a first meeting. */
  wave: {
    kanji: '自己紹介',
    planes: [
      { art: 'sun', z: 1100, w: 190, b: 268, x: '50.5%', mx: '7%' },
      { art: 'mist1', z: 940, w: 600, b: 560, x: '57%', m: 'drift' },
      { art: 'fuji', z: 860, w: 430, b: 234, x: '41%', mx: '-7%' },
      { art: 's1', z: 760, strip: true, b: 122, m: 'swell', t: 10, d: -2 },
      { art: 'boat', z: 690, w: 168, b: 212, x: '30%', wide: true, m: 'ride', t: 8, d: -3 },
      { art: 's2', z: 610, strip: true, b: 62, m: 'swell', t: 9, d: -6 },
      { art: 's3', z: 460, strip: true, b: -14, m: 'swell', t: 8.4, d: -1 },
      { art: 'boat', z: 380, w: 330, b: 150, x: '35%', mx: '-8%', m: 'ride', t: 7, d: -1 },
      { art: 'wave', z: 220, w: 980, b: -14, right: true, dx: -130, m: 'rear' },
      { art: 's4', z: 110, strip: true, b: -150, m: 'swell', t: 7.6, d: -4 },
      { art: 's5', z: 0, strip: true, b: -318, m: 'swell', t: 7, d: -2 },
    ],
  },
  /** Experiments: you build it, let it go, and see if it flies. */
  kites: {
    kanji: '実験',
    planes: [
      { art: 'mist2', z: 1000, w: 520, b: 236, x: '46%', m: 'drift' },
      { art: 'mist1', z: 900, w: 560, b: 168, x: '66%', m: 'drift', t: 52 },
      { art: 'hillA', z: 760, strip: true, b: -34 },
      { art: 'kite3', z: 640, w: 118, b: 300, x: '50%', mx: '34%', m: 'fly', t: 8, d: -3, line: 'M100 74Q40 300 -60 620' },
      { art: 'kite2', z: 520, w: 92, b: 268, x: '81%', mx: '80%', m: 'fly', t: 10, d: -6, line: 'M60 80Q10 260 -140 560' },
      { art: 'hillB', z: 420, strip: true, b: -78 },
      { art: 'kite1', z: 240, w: 104, b: 148, x: '64%', mx: '55%', m: 'fly', t: 9, d: -1, line: 'M60 80Q90 300 -30 640' },
      { art: 'hillC', z: 60, strip: true, b: -92 },
      { art: 'flyer', z: 30, w: 54, b: 32, x: '57%', mx: '46%', m: 'walk' },
      { art: 'flyer', z: 30, w: 50, b: 42, x: '69%', mx: '66%', m: 'walk', d: -0.7 },
    ],
  },
  /** My Projects: things that have left the harbour. */
  ships: {
    kanji: '作品',
    planes: [
      { art: 'sun', z: 1100, w: 150, b: 150, x: '49%', mx: '8%' },
      { art: 'mist1', z: 940, w: 560, b: 206, x: '66%', m: 'drift' },
      { art: 'hillA', z: 860, strip: true, b: -84 },
      { art: 's1', z: 760, strip: true, b: 2, m: 'swell', t: 10, d: -2 },
      { art: 'ship', z: 700, w: 104, b: 96, x: '51%', mx: '13%', m: 'ride', t: 9, d: -2 },
      { art: 's2', z: 610, strip: true, b: -62, m: 'swell', t: 9, d: -6 },
      { art: 'ship', z: 540, w: 176, b: 60, x: '82%', wide: true, m: 'ride', t: 8, d: -5 },
      { art: 'gull', z: 500, w: 54, b: 330, x: '58%', mx: '30%', m: 'fly' },
      { art: 'gull', z: 420, w: 38, b: 296, x: '62%', mx: '38%', m: 'fly', d: -4 },
      { art: 's3', z: 400, strip: true, b: -146, m: 'swell', t: 8.4, d: -1 },
      { art: 'ship', z: 200, w: 292, b: 14, x: '61%', mx: '43%', m: 'ride', t: 7.4, d: -1 },
      { art: 's4', z: 0, strip: true, b: -304, m: 'swell', t: 7.6, d: -4 },
    ],
  },
  /** Work Experience: a career is a road with stations. */
  tokaido: {
    kanji: '職歴',
    planes: [
      { art: 'mist1', z: 1000, w: 600, b: 230, x: '58%', m: 'drift' },
      { art: 'fuji', z: 900, w: 520, b: 84, x: '40%', mx: '-6%' },
      { art: 'mist2', z: 820, w: 400, b: 96, x: '36%', mx: '-10%', m: 'drift', t: 50 },
      { art: 'hillB', z: 640, strip: true, b: -104 },
      { art: 'torii', z: 420, w: 172, b: 74, x: '64%', mx: '32%' },
      { art: 'road', z: 200, strip: true, b: -96 },
      { art: 'walk1', z: 150, w: 56, b: 42, x: '52%', mx: '10%', m: 'walk' },
      { art: 'walk2', z: 140, w: 58, b: 34, x: '57%', mx: '22%', m: 'walk', d: -0.4 },
      { art: 'walk3', z: 130, w: 56, b: 44, x: '78%', wide: true, m: 'walk', d: -0.9 },
      { art: 'pine', z: 0, w: 290, b: -56, right: true, dx: -150, mdx: 30 },
    ],
  },
  /** Blog: something to read while it rains. */
  shower: {
    kanji: '随筆',
    planes: [
      { art: 'hillA', z: 900, strip: true, b: -40 },
      { art: 's1', z: 760, strip: true, b: -10, m: 'swell', t: 10, d: -2 },
      { art: 's3', z: 520, strip: true, b: -150, m: 'swell', t: 8.4, d: -1 },
      { art: 'umb1', z: 262, w: 88, b: 178, x: '58%', mx: '40%', m: 'walk' },
      { art: 'umb2', z: 262, w: 88, b: 190, x: '72%', m: 'walk', d: -0.7 },
      { art: 'bridge', z: 250, strip: true, b: -166 },
      { art: 'rain', z: 0, strip: true, b: 0, h: 520, m: 'pour' },
    ],
  },
  /** Small stages for the highlighted experiment cards. */
  kite1: {
    planes: [
      { art: 'mist2', z: 700, w: 420, b: 150, x: '10%', m: 'drift' },
      { art: 'hillB', z: 500, strip: true, b: -120 },
      { art: 'kite1', z: 60, w: 132, b: 40, x: '50%', m: 'fly', line: 'M60 80Q10 280 -160 520' },
      { art: 'kite3', z: 300, w: 110, b: 300, x: '14%', m: 'fly', d: -4, line: 'M100 74Q60 300 -40 620' },
    ],
  },
  kite2: {
    planes: [
      { art: 'mist1', z: 700, w: 520, b: 170, x: '20%', m: 'drift' },
      { art: 'hillA', z: 500, strip: true, b: -90 },
      { art: 'kite2', z: 60, w: 176, b: 130, x: '46%', m: 'fly', line: 'M60 80Q10 260 -160 460' },
      { art: 'kite1', z: 340, w: 74, b: 180, x: '16%', m: 'fly', d: -4, line: 'M60 80Q90 300 -30 640' },
    ],
  },
  kite3: {
    planes: [
      { art: 'mist2', z: 700, w: 420, b: 210, x: '30%', m: 'drift' },
      { art: 'hillC', z: 500, strip: true, b: -110 },
      { art: 'kite3', z: 60, w: 250, b: 180, x: '30%', m: 'fly', line: 'M100 74Q60 260 -60 420' },
      { art: 'kite2', z: 340, w: 70, b: 270, x: '14%', m: 'fly', d: -4, line: 'M60 80Q10 260 -140 560' },
    ],
  },
}

const SCENE_OF_VIEW: Partial<Record<string, SceneName>> = {
  home: 'wave',
  experiments: 'kites',
  projects: 'ships',
  experience: 'tokaido',
  blog: 'shower',
}

/** The print at the top of a page (see `pageView`). A single experiment has none. */
export const sceneOf = (view: string): SceneName | undefined =>
  Object.hasOwn(SCENE_OF_VIEW, view) ? SCENE_OF_VIEW[view] : undefined
