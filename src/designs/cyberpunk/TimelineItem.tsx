import type { TimelineItemProps } from '../types'

/** One entry: the period hangs left of the rail, the rest stands right of it. */
export function TimelineItem({ title, subtitle, period, children }: TimelineItemProps) {
  return (
    <article className="timeline-item">
      <span className="timeline-item__node" aria-hidden="true" />
      {period && (
        <div className="timeline-item__meta">
          <span className="timeline-item__period">{period}</span>
        </div>
      )}
      <h2 className="timeline-item__title">{title}</h2>
      {subtitle && <span className="timeline-item__subtitle">{subtitle}</span>}
      {children}
    </article>
  )
}
