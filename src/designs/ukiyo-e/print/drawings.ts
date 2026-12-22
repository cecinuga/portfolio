import { SCENES, sceneOf, type SceneName } from './scenes'

/**
 * A cut-out that stands on a print stage.
 *
 * The files in ./drawings are generated: copy new shapes in, don't edit the
 * paths by hand. Fills are plate classes from components.css (`b5`, `w`, `r`,
 * …), so a theme change re-inks them. New shapes should go through SVGO first,
 * which writes the same curves in about half the text.
 */
export interface Drawing {
  /** viewBox width and height. */
  width: number
  height: number
  /** viewBox left edge, when the drawing does not start at 0. */
  left?: number
  /** SVG markup. */
  shapes: string
}

/** The drawings come in three files, so a page downloads only what its print shows. */
const FILES = {
  land: () => import('./drawings/land'),
  sea: () => import('./drawings/sea'),
  wave: () => import('./drawings/wave'),
}

type FileName = keyof typeof FILES
type DrawingsOf<Name extends FileName> = Awaited<ReturnType<(typeof FILES)[Name]>>['default']
export type ArtName = { [Name in FileName]: keyof DrawingsOf<Name> }[FileName]

const FILES_OF: Record<SceneName, FileName[]> = {
  wave: ['land', 'sea', 'wave'],
  kites: ['land'],
  ships: ['land', 'sea'],
  tokaido: ['land'],
  shower: ['land', 'sea'],
  kite1: ['land'],
  kite2: ['land'],
  kite3: ['land'],
}

const drawings: Partial<Record<ArtName, Drawing>> = {}

export const drawingOf = (art: ArtName): Drawing | undefined => drawings[art]

/** True when a scene can be drawn without waiting. */
export const isDrawn = (scene: SceneName): boolean =>
  SCENES[scene].planes.every(({ art }) => art in drawings)

/** Downloads the drawings of a scene, unless they are there already. */
export async function loadScene(scene: SceneName): Promise<void> {
  const files = await Promise.all(FILES_OF[scene].map((name) => FILES[name]()))
  for (const file of files) Object.assign(drawings, file.default)
}

/** The drawings of the print at the top of a page, see `DesignKit.prepare`. */
export async function prepare(view: string): Promise<void> {
  const scene = sceneOf(view)
  if (scene) await loadScene(scene)
}
