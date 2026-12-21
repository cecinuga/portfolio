import { useTheme } from '../theme/ThemeContext'
import { trackEvent } from '../utils/analytics'
import { MoonIcon, SunIcon } from './Icons'

/** Two-position slide switch between the day and night themes. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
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
      <SunIcon size={18} />
      <MoonIcon size={18} />
      <span className="theme-toggle__knob" aria-hidden="true">
        {theme === 'dark' ? <MoonIcon size={18} /> : <SunIcon size={18} />}
      </span>
    </button>
  )
}
