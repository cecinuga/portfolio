import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import type { DesignId, Theme } from '../config'
import { trackEvent } from '../utils/analytics'
import { pageView } from '../utils/pageView'
import { applyDesign, loadDesign, type LoadedDesign } from './loader'
import { defaultTheme, savedTheme, saveDesign, saveTheme } from './preferences'
import type { DesignKit } from './types'

interface AppearanceValue {
  design: DesignId
  kit: DesignKit
  theme: Theme
  toggleTheme: () => void
  /** Design that was picked but is still loading. */
  pending: DesignId | null
  setDesign: (id: DesignId) => void
}

const AppearanceContext = createContext<AppearanceValue | null>(null)

const root = document.documentElement

/** Applies the first design. Runs before React, so nothing is drawn twice. */
export function applyFirstDesign(design: LoadedDesign) {
  root.dataset.theme = savedTheme() ?? defaultTheme(design.id)
  applyDesign(design)
}

/** Loads a design and the scenery of the current page, ready to be shown at once. */
export async function readyDesign(id: DesignId): Promise<LoadedDesign> {
  const design = await loadDesign(id)
  // Scenery is decoration: a design without it still shows.
  await design.kit.prepare?.(pageView(window.location.pathname)).catch(() => {})
  return design
}

/** Cross-fades a synchronous change where the browser can, and just makes it elsewhere. */
function fade(change: () => void) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (still || !document.startViewTransition) change()
  // A fade is cut short when the next one starts. The change itself is still made.
  else document.startViewTransition(change).ready.catch(() => {})
}

interface AppearanceProviderProps {
  /** The design already applied by `applyFirstDesign`. */
  first: LoadedDesign
  children: ReactNode
}

/** Holds the active design and theme, and changes them. */
export function AppearanceProvider({ first, children }: AppearanceProviderProps) {
  const [active, setActive] = useState(first)
  const [theme, setTheme] = useState(root.dataset.theme as Theme)
  const [pending, setPending] = useState<DesignId | null>(null)
  const shown = useRef(first)
  const wanted = useRef(first.id)

  const toggleTheme = useCallback(() => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
    root.dataset.theme = next
    saveTheme(next)
    setTheme(next)
  }, [])

  const setDesign = useCallback(async (id: DesignId) => {
    wanted.current = id
    setPending(id === shown.current.id ? null : id)
    if (id === shown.current.id) return
    let design: LoadedDesign
    try {
      design = await readyDesign(id)
    } catch {
      // Offline, most likely. The design on screen stays.
      if (wanted.current === id) setPending(null)
      return
    }
    if (wanted.current !== id) return // A later pick overtook this one.

    fade(() => {
      if (wanted.current !== id) return
      trackEvent('design_switch', { from: shown.current.id, to: id })
      saveDesign(id)
      const nextTheme = savedTheme() ?? defaultTheme(id)
      // The document first: scenes read their colours from the CSS as they mount.
      root.dataset.theme = nextTheme
      root.dataset.switched = ''
      applyDesign(design, shown.current)
      shown.current = design
      flushSync(() => {
        setActive(design)
        setTheme(nextTheme)
        setPending(null)
      })
    })
  }, [])

  const value = useMemo(
    () => ({ design: active.id, kit: active.kit, theme, toggleTheme, pending, setDesign }),
    [active, theme, toggleTheme, pending, setDesign],
  )
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>
}

export function useAppearance(): AppearanceValue {
  const value = useContext(AppearanceContext)
  if (!value) throw new Error('useAppearance must be used inside AppearanceProvider')
  return value
}

/** The parts of the page that the active design draws its own way. */
export const useKit = (): DesignKit => useAppearance().kit
