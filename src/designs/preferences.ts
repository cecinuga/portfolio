import { config, type DesignId, type Theme } from '../config'

/*
 * What the visitor picked, in localStorage. The boot script that vite.config.ts
 * writes into index.html reads the same keys before the first paint.
 */
const DESIGN_KEY = 'portfolio-design'
/** The old `portfolio-theme` was also written without a choice, so it says nothing. */
const THEME_KEY = 'portfolio-theme-choice'

/** Storage can be missing or blocked; the site then forgets, but works. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Nothing to do: the choice lasts until the page is closed.
  }
}

export function savedDesign(): DesignId {
  const saved = read(DESIGN_KEY)
  const option = config.designs.options.find(({ id }) => id === saved)
  return option?.id ?? config.designs.default
}

export const saveDesign = (id: DesignId) => write(DESIGN_KEY, id)

/** Null until the visitor uses the theme toggle: each design then opens its own way. */
export function savedTheme(): Theme | null {
  const saved = read(THEME_KEY)
  return saved === 'dark' || saved === 'light' ? saved : null
}

export const saveTheme = (theme: Theme) => write(THEME_KEY, theme)

export function defaultTheme(id: DesignId): Theme {
  return config.designs.options.find((option) => option.id === id)?.theme ?? 'light'
}
