import { useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import type { PageLink } from '../config'

interface NavMenuProps {
  pages: PageLink[]
}

/** Navigation to the site pages. A design may let the row scroll sideways on phones. */
export function NavMenu({ pages }: NavMenuProps) {
  const nav = useRef<HTMLElement>(null)
  const { pathname } = useLocation()

  // Centre the current page in the row. Scrolls the row only, never the page.
  useEffect(() => {
    const row = nav.current
    const link = row?.querySelector('.nav-menu__link--active')
    if (!row || !link) return
    const rowBox = row.getBoundingClientRect()
    const linkBox = link.getBoundingClientRect()
    row.scrollLeft +=
      linkBox.left + linkBox.width / 2 - (rowBox.left + rowBox.width / 2)
  }, [pathname])

  return (
    <nav ref={nav} className="nav-menu cut" aria-label="Main navigation">
      {pages.map((page) => (
        <NavLink
          key={page.path}
          to={page.path}
          end={page.path === '/'}
          className={({ isActive }) =>
            `key nav-menu__link${isActive ? ' nav-menu__link--active' : ''}`
          }
        >
          {page.label}
        </NavLink>
      ))}
    </nav>
  )
}
