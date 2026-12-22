interface MarkdownSource {
  markdown: string
  assetBase: string
  linkBase: string
}

/** A README together with its sanitized HTML. */
export type Rendered<T> = T & { html: string }

/**
 * Renders a README as soon as it arrives. The markdown renderer is a chunk of
 * its own, downloaded alongside the README, because half of the pages never
 * show one.
 */
export async function withHtml<T extends MarkdownSource>(source: Promise<T>): Promise<Rendered<T>> {
  const [readme, { renderMarkdown }] = await Promise.all([source, import('./markdown')])
  return {
    ...readme,
    html: await renderMarkdown(readme.markdown, readme.assetBase, readme.linkBase),
  }
}
