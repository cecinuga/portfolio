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
   * Shows the experiment first on the Experiments page, on a larger mustard
   * card labelled "Highlighted". Leave it out for an ordinary card.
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

/** Words around the 3D computer on the home page. */
export interface MachineCopy {
  /** Says in plain words what its screen is doing. */
  caption: string
  /** Label of the button that does the same as its red key. */
  action: string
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
