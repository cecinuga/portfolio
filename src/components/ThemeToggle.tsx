import { useTheme } from '../theme/ThemeContext'
import { trackEvent } from '../utils/analytics'
import { MoonIcon, SunIcon } from './Icons'

/** Switch between the night (dark) and day (light) themes. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  return (
    <button
      className="icon-button cut"
      onClick={() => {
        trackEvent('theme_toggle', { to: theme === 'dark' ? 'light' : 'dark' })
        toggleTheme()
      }}
      title="Toggle theme"
      aria-label="Toggle color theme"
    >
      {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
    </button>
  )
}
