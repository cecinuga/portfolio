import type { ReactNode } from 'react'
import { PunchedTape } from './Punched'

interface TimelineProps {
  children: ReactNode
}

/** Vertical timeline container; children should be TimelineItem. */
export function Timeline({ children }: TimelineProps) {
  return <div className="timeline">{children}</div>
}

interface TimelineItemProps {
  title: string
  subtitle?: string
  period?: string
  children?: ReactNode
}

/** One sheet on the timeline, beside a tape punched with its subtitle in ASCII. */
export function TimelineItem({
  title,
  subtitle,
  period,
  children,
}: TimelineItemProps) {
  return (
    <article className="timeline-item">
      <PunchedTape text={subtitle ?? title} />
      <div className="timeline-item__sheet">
        {period && <div className="timeline-item__period">{period}</div>}
        <h2 className="timeline-item__title">{title}</h2>
        {subtitle && <span className="timeline-item__subtitle">{subtitle}</span>}
        {children}
      </div>
    </article>
  )
}
