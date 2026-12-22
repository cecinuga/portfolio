interface MarkdownViewProps {
  /** Sanitized HTML, from `renderMarkdown`. */
  html: string
}

/** Rendered README, styled by the design. */
export function MarkdownView({ html }: MarkdownViewProps) {
  return <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
}
