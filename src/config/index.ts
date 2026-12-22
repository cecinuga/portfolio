import rawConfig from './site.config.json'

export interface SocialLink {
  name: string
  url: string
}

export interface PageLink {
  label: string
  path: string
}

/** Maps a button label (e.g. "github", "web-app") to the URL it opens. */
export type ExperimentLinks = Record<string, string>

export interface ExperimentEntry {
  id: string
  title: string
  status: string
  description: string
  link: ExperimentLinks | null
  /**
   * Features the experiment: it moves to the top of the list on a larger card,
   * drawn in the way of the active design. Leave it out for a normal card, and
   * set it on two at most, because a highlight only works while it is rare.
   */
  highlighted?: boolean
}

export interface BlogEntry {
  id: string
  date: string
  title: string
  excerpt: string
  link: string | null
}

export interface FactEntry {
  label: string
  value: string
}

/** Words around the 3D computer on the Retro home page. */
export interface MachineCopy {
  /** Says in plain words what its screen is doing. */
  caption: string
  /** Label of the button that does the same as its red key. */
  action: string
}

export type Theme = 'dark' | 'light'

/** Names a folder in src/designs. */
export type DesignId = 'cyberpunk' | 'ukiyo-e' | 'retro'

export interface DesignOption {
  id: DesignId
  name: string
  /** One line about it, for the header menu. */
  note: string
  /** Theme the design opens with until the visitor picks one. */
  theme: Theme
}

export interface QualitySection {
  title: string
  intro: string
  listLabel: string
  values: string[]
  paragraphs: string[]
}

export interface SiteConfig {
  site: {
    title: string
    tagline: string
    kicker: string
    rightNow: FactEntry[]
    machine: MachineCopy
  }
  designs: {
    /** Name of the header menu. */
    title: string
    /** What a first visit shows. */
    default: DesignId
    /** The header menu, in order. */
    options: DesignOption[]
  }
  resume: {
    /** Plaintext resume parsed at runtime by Work Experience. */
    path: string
    /** File served behind the header's Resume download button. */
    download: string
  }
  pages: PageLink[]
  socials: SocialLink[]
  github: {
    username: string
    readmePreviewLines: number
    repositories: string[]
  }
  about: {
    paragraphs: string[]
    skills: string[]
    quality: QualitySection
  }
  experiments: ExperimentEntry[]
  blog: BlogEntry[]
}

export const config: SiteConfig = rawConfig as SiteConfig
