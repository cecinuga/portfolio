/*
 * Runs in the head of the page, before the app has even downloaded: picks the
 * saved design, sets its theme and starts fetching its files next to the app's
 * own. Without it they would only be found once the app had started.
 *
 * vite.config.ts compiles this file by itself into index.html, so it can't
 * import anything. It reads the same keys as preferences.ts.
 */
interface BootDesign {
  id: string
  theme: string
  js: string[]
  css: string[]
  fonts: string[]
}

/** Filled in by the build, first the default one. The lists are empty in dev. */
declare const __DESIGNS__: BootDesign[]

{
  const read = (key: string) => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null // Storage is blocked: open as on a first visit.
    }
  }
  const saved = read('portfolio-design')
  const theme = read('portfolio-theme-choice')
  const design = __DESIGNS__.find(({ id }) => id === saved) ?? __DESIGNS__[0]

  const root = document.documentElement
  root.dataset.design = design.id
  root.dataset.theme = theme === 'dark' || theme === 'light' ? theme : design.theme

  const link = (rel: string, href: string, attributes: Record<string, string> = {}) => {
    const element = document.createElement('link')
    element.rel = rel
    for (const name in attributes) element.setAttribute(name, attributes[name])
    element.href = `/${href}`
    document.head.append(element)
  }
  for (const href of design.css) link('stylesheet', href, { 'data-design': design.id })
  for (const href of design.js) link('modulepreload', href)
  for (const href of design.fonts) {
    link('preload', href, { as: 'font', type: 'font/woff2', crossorigin: '' })
  }
}
