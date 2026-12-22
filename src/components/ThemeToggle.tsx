import { useAppearance } from '../designs/AppearanceContext'
import { trackEvent } from '../utils/analytics'
import { MoonIcon, SunIcon } from './Icons'

/** Switch between the light and dark themes, as an icon button. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useAppearance()
  return (
    <button
      type="button"
      className="icon-button cut"
      onClick={() => {
        trackEvent('theme_toggle', { to: theme === 'dark' ? 'light' : 'dark' })
        toggleTheme()
      }}
      title="Toggle theme"
      aria-label="Toggle color theme"
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
