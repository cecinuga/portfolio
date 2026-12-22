import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * Opens every page at its top, where the scenery and the heading are. Back and
 * forward are left alone: the browser restores their scroll position itself.
 */
export function useScrollToTop() {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()

  useLayoutEffect(() => {
    // Entrance animations are off after a design switch; a new page has them again.
    delete document.documentElement.dataset.switched
    if (navigationType !== 'POP') window.scrollTo(0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])
}
