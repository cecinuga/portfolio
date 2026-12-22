import { Link } from 'react-router-dom'
import { config } from '../config'
import { useKit } from '../designs/AppearanceContext'
import { trackEvent } from '../utils/analytics'
import { DesignSwitcher } from './DesignSwitcher'
import { DownloadIcon } from './Icons'
import { NavMenu } from './NavMenu'
import { SocialBar } from './SocialBar'

/** Site header: brand, socials, resume download, design menu, theme toggle and navigation. */
export function Header() {
  const { ThemeToggle } = useKit()
  return (
    <header className="header">
      <div className="header__top">
        <Link to="/" className="header__brand">
          <span className="header__mark">m</span>
          <span>
            <span className="header__name">{config.site.title}</span>
            <small>{config.site.tagline}</small>
          </span>
        </Link>
        <div className="header__right">
          <SocialBar socials={config.socials} />
          <a
            className="resume-button key key--red"
            href={config.resume.download}
            download
            onClick={() => trackEvent('resume_download', { file: config.resume.download })}
          >
            <DownloadIcon />
            Resume
          </a>
          <DesignSwitcher />
          <ThemeToggle />
        </div>
      </div>
      <NavMenu pages={config.pages} />
    </header>
  )
}
