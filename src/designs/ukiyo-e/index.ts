import { ThemeToggle } from '../../components/ThemeToggle'
import type { DesignKit } from '../types'
import { ExperimentCards } from './ExperimentCards'
import { fonts } from './fonts'
import { Hero } from './Hero'
import { PageHeader } from './PageHeader'
import { prepare } from './print/drawings'
import { TimelineItem } from './TimelineItem'

/** Every page is a woodblock print, built as a paper theatre. */
export const kit: DesignKit = {
  fonts,
  Hero,
  PageHeader,
  TimelineItem,
  ExperimentCards,
  ThemeToggle,
  prepare,
}
