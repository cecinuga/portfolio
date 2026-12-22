import type { ReactNode } from 'react'

interface TimelineProps {
  /** The design's `TimelineItem`, one per entry. */
  children: ReactNode
}

/** Vertical timeline container. */
export function Timeline({ children }: TimelineProps) {
  return <div className="timeline">{children}</div>
}
