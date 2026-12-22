import { MoonIcon, SunIcon } from '../../components/Icons'
import { trackEvent } from '../../utils/analytics'
import { useAppearance } from '../AppearanceContext'

/** Two-position slide switch between the day and night themes. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useAppearance()
  return (
    <button
      type="button"
      className="theme-toggle"
      role="switch"
      aria-checked={theme === 'dark'}
      onClick={() => {
        trackEvent('theme_toggle', { to: theme === 'dark' ? 'light' : 'dark' })
        toggleTheme()
      }}
      title="Toggle theme"
      aria-label="Dark theme"
    >
      <SunIcon />
      <MoonIcon />
      <span className="theme-toggle__knob" aria-hidden="true">
        {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
      </span>
    </button>
  )
}
