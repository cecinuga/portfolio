import type { DesignId } from '../config'
import { once } from '../utils/once'
import { pageView } from '../utils/pageView'
import type { DesignKit, Font } from './types'
import cyberpunkCss from './cyberpunk/styles/index.css?url'
import ukiyoeCss from './ukiyo-e/styles/index.css?url'
import retroCss from './retro/styles/index.css?url'

/**
 * Each design is a chunk of its own plus one stylesheet. Nothing of a design is
 * downloaded until it is shown, or until the visitor reaches for the menu.
 */
const SOURCES: Record<DesignId, { css: string; module: () => Promise<{ kit: DesignKit }> }> = {
  cyberpunk: { css: cyberpunkCss, module: () => import('./cyberpunk') },
  'ukiyo-e': { css: ukiyoeCss, module: () => import('./ukiyo-e') },
  retro: { css: retroCss, module: () => import('./retro') },
}

/** Longest a design waits for its fonts before it shows with a stand-in. */
const FONT_PATIENCE = 600

export interface LoadedDesign {
  id: DesignId
  kit: DesignKit
  faces: FontFace[]
}

function linkFor(id: DesignId): HTMLLinkElement | null {
  return document.querySelector(`link[data-design="${id}"]`)
}

/** Downloads a stylesheet without applying it. The boot script may have done it already. */
function loadStylesheet(id: DesignId): Promise<void> {
  let link = linkFor(id)
  if (link?.sheet) return Promise.resolve()
  if (!link) {
    link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = SOURCES[id].css
    link.media = 'not all'
    link.dataset.design = id
    document.head.append(link)
  }
  const pending = link
  return new Promise((resolve, reject) => {
    pending.addEventListener('load', () => resolve(), { once: true })
    pending.addEventListener('error', () => {
      pending.remove()
      reject(new Error(`Stylesheet of ${id} did not load`))
    }, { once: true })
  })
}

function openFont({ family, url, weight, unicodeRange, eager }: Font): FontFace {
  const face = new FontFace(family, `url(${url})`, { weight, unicodeRange, display: 'swap' })
  if (eager) face.load().catch(() => {})
  return face
}

/** Resolves once the face is usable, or has failed, or took too long. */
const settled = (face: FontFace) =>
  Promise.race([
    face.loaded.catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, FONT_PATIENCE)),
  ])

/** Fetches the scenery of the current page. It is decoration: a design without it still shows. */
export async function loadScenery(kit: DesignKit): Promise<void> {
  await kit.prepare?.(pageView(window.location.pathname)).catch(() => {})
}

async function load(id: DesignId): Promise<LoadedDesign> {
  const [{ kit }] = await Promise.all([SOURCES[id].module(), loadStylesheet(id)])
  // Nothing waits for it here, but this way it travels together with the fonts.
  void loadScenery(kit)
  const faces = kit.fonts.map(openFont)
  await Promise.all(faces.filter((_, i) => kit.fonts[i].eager).map(settled))
  return { id, kit, faces }
}

const DESIGNS = {
  cyberpunk: once(() => load('cyberpunk')),
  'ukiyo-e': once(() => load('ukiyo-e')),
  retro: once(() => load('retro')),
}

export const loadDesign = (id: DesignId): Promise<LoadedDesign> => DESIGNS[id].load()

/**
 * Puts a loaded design on the document. Only one stylesheet applies at a time,
 * so the three can use the same class names, and style work stays that of one.
 */
export function applyDesign({ id, faces }: LoadedDesign, previous?: LoadedDesign) {
  for (const face of faces) document.fonts.add(face)
  linkFor(id)!.media = 'all'
  document.documentElement.dataset.design = id
  if (!previous || previous.id === id) return
  linkFor(previous.id)!.media = 'not all'
  for (const face of previous.faces) document.fonts.delete(face)
}
