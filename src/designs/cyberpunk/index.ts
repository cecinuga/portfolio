import { ThemeToggle } from '../../components/ThemeToggle'
import type { DesignKit } from '../types'
import { CityStage } from './city/CityStage'
import { ExperimentCards } from './ExperimentCards'
import { fonts } from './fonts'
import { Hero } from './Hero'
import { PageHeader } from './PageHeader'
import { TimelineItem } from './TimelineItem'

/** Gradient City: a 3D skyline whose tower heights are a loss surface. */
export const kit: DesignKit = {
  fonts,
  Stage: CityStage,
  Hero,
  PageHeader,
  TimelineItem,
  ExperimentCards,
  ThemeToggle,
}
