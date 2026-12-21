import type { ReactNode } from 'react'

interface PanelProps {
  label: string
  children: ReactNode
}

/** Surface container with a small label in its top-left corner. */
export function Panel({ label, children }: PanelProps) {
  return (
    <section className="panel cut">
      <span className="panel__label">{label}</span>
      <div className="panel__body">{children}</div>
    </section>
  )
}
