import DOMPurify from 'dompurify'
import { marked } from 'marked'

/** True for URLs that must not be rebased (already absolute or in-page). */
function isAbsolute(url: string): boolean {
  return /^(https?:|mailto:|data:|#)/i.test(url)
}

function resolve(url: string, base: string): string {
  return base + url.replace(/^\.?\//, '')
}

// Alphanumeric, no surrounding whitespace: `marked` trims paragraph edges,
// so a space-padded placeholder (e.g. ` MATH0 `) loses its spaces before it
// comes back out of `marked.parse`, and a space-anchored splice-back regex
// then never matches it (a standalone `$$...$$` block used to render as the
// literal text "MATH0" because of exactly this).
const MATH_PLACEHOLDER = (i: number) => `KATEXMATH${i}ENDMATH`
const MATH_PLACEHOLDER_RE = /KATEXMATH(\d+)ENDMATH/g
const CODE_PLACEHOLDER = (i: number) => `KATEXCODE${i}ENDCODE`
const CODE_PLACEHOLDER_RE = /KATEXCODE(\d+)ENDCODE/g

interface Expression {
  source: string
  displayMode: boolean
}

/**
 * Pulls LaTeX math (`$$...$$` block, `$...$` inline) out of the raw markdown
 * before it reaches `marked`, so `_`/`*`/`\` inside the math never gets
 * mangled by markdown emphasis/escaping rules. Fenced/inline code is left
 * untouched. Returns the markdown with placeholders in place of math, and the
 * expressions to render and splice back in.
 */
function extractMath(markdown: string): { markdown: string; expressions: Expression[] } {
  const expressions: Expression[] = []
  const take = (source: string, displayMode: boolean): string => {
    expressions.push({ source: source.trim(), displayMode })
    return MATH_PLACEHOLDER(expressions.length - 1)
  }

  // Protect fenced/inline code so `$` inside code blocks is never treated as math.
  const codeSlots: string[] = []
  const withoutMath = markdown
    .replace(/```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`/g, (match) => {
      codeSlots.push(match)
      return CODE_PLACEHOLDER(codeSlots.length - 1)
    })
    .replace(/\$\$([\s\S]+?)\$\$/g, (_m, source: string) => take(source, true))
    .replace(/\$([^\s$][^$\n]*?)\$/g, (_m, source: string) => take(source, false))

  return {
    markdown: withoutMath.replace(CODE_PLACEHOLDER_RE, (_m, i: string) => codeSlots[Number(i)]),
    expressions,
  }
}

/** KaTeX is larger than the rest of the site, so only a README with math loads it. */
async function renderExpressions(expressions: Expression[]): Promise<string[]> {
  if (expressions.length === 0) return []
  const { renderMath } = await import('./math')
  return expressions.map(({ source, displayMode }) => renderMath(source, displayMode))
}

/**
 * Renders README markdown to sanitized HTML.
 *
 * Relative image sources are rebased onto `assetBase` (raw.githubusercontent.com)
 * so diagrams and screenshots committed next to the README load correctly;
 * relative document links are rebased onto `linkBase` (github.com blob view).
 */
export async function renderMarkdown(
  markdown: string,
  assetBase: string,
  linkBase: string,
): Promise<string> {
  const { markdown: withPlaceholders, expressions } = extractMath(markdown)
  const rendered = await renderExpressions(expressions)
  let dirty = marked.parse(withPlaceholders, { gfm: true, async: false }) as string
  dirty = dirty.replace(MATH_PLACEHOLDER_RE, (_m, i: string) => rendered[Number(i)])
  const clean = DOMPurify.sanitize(dirty, { ADD_TAGS: ['annotation', 'semantics'] })

  // Post-process as DOM so raw HTML <img> tags in the markdown are covered too.
  const doc = new DOMParser().parseFromString(clean, 'text/html')

  doc.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') ?? ''
    if (src && !isAbsolute(src) && assetBase) {
      img.setAttribute('src', resolve(src, assetBase))
    }
    img.setAttribute('loading', 'lazy')
  })

  doc.querySelectorAll('a').forEach((anchor) => {
    const href = anchor.getAttribute('href') ?? ''
    if (href && !isAbsolute(href) && linkBase) {
      anchor.setAttribute('href', resolve(href, linkBase))
    }
    if (!href.startsWith('#')) {
      anchor.setAttribute('target', '_blank')
      anchor.setAttribute('rel', 'noreferrer')
    }
  })

  return doc.body.innerHTML
}
