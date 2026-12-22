import type { ComponentType, ReactNode } from 'react'
import type { ExperimentEntry } from '../config'

export interface PageHeaderProps {
  kicker: string
  title: string
  note?: string
}

export interface TimelineItemProps {
  title: string
  subtitle?: string
  period?: string
  children?: ReactNode
}

export interface ExperimentCardsProps {
  /** In display order: highlighted ones first. */
  experiments: ExperimentEntry[]
}

/** One font file. Faces without `eager` wait until a character needs them. */
export interface Font {
  family: string
  url: string
  /** A single weight, or a range such as `400 700` for a variable font. */
  weight: string
  unicodeRange?: string
  /** Needed for the first frame, so the design waits for it. */
  eager?: boolean
}

/**
 * What a design supplies. The pages own the content, the routes, the data and
 * the tracking; a design only fills in the parts whose markup is its own.
 * Everything else is shared markup, drawn differently by the design's CSS.
 */
export interface DesignKit {
  fonts: Font[]
  /** Scenery behind the whole app. */
  Stage?: ComponentType
  /** The home page. */
  Hero: ComponentType
  PageHeader: ComponentType<PageHeaderProps>
  TimelineItem: ComponentType<TimelineItemProps>
  ExperimentCards: ComponentType<ExperimentCardsProps>
  ThemeToggle: ComponentType
  /**
   * Fetches what the scenery of a page needs (see `pageView`), so that a switch
   * can wait for it and show the finished design in one frame.
   */
  prepare?: (view: string) => Promise<unknown>
}
