import katex from 'katex'
import 'katex/dist/katex.min.css'

/** Renders one LaTeX expression to HTML, or gives the source back if it can't. */
export function renderMath(source: string, displayMode: boolean): string {
  try {
    return katex.renderToString(source, { displayMode, throwOnError: false })
  } catch {
    return displayMode ? `$$${source}$$` : `$${source}$`
  }
}
