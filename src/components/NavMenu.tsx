import { NavLink } from 'react-router-dom'
import type { PageLink } from '../config'

interface NavMenuProps {
  pages: PageLink[]
}

/** Page selector: interlocked keys, the current one stays down with its lamp lit. */
export function NavMenu({ pages }: NavMenuProps) {
  return (
    <nav className="nav-menu" aria-label="Main navigation">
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
