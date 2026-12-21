import type { ReactNode } from 'react'

interface PanelProps {
  label: string
  children: ReactNode
}

/** Sheet of listing paper with a typed label. */
export function Panel({ label, children }: PanelProps) {
  return (
    <section className="panel">
      <span className="panel__label">{label}</span>
      <div className="panel__body">{children}</div>
    </section>
  )
}
