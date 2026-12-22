import type { DesignKit } from '../types'
import { ExperimentCards } from './ExperimentCards'
import { fonts } from './fonts'
import { Hero } from './Hero'
import { prepareMachine } from './machine/Machine'
import { PageHeader } from './PageHeader'
import { ThemeToggle } from './ThemeToggle'
import { TimelineItem } from './TimelineItem'

/** An Italian office machine from the seventies. */
export const kit: DesignKit = {
  fonts,
  Hero,
  PageHeader,
  TimelineItem,
  ExperimentCards,
  ThemeToggle,
  prepare: async (view) => {
    if (view === 'home') await prepareMachine()
  },
}
