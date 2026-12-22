import { useLocation } from 'react-router-dom'
import { pageView } from '../../utils/pageView'
import type { PageHeaderProps } from '../types'
import { Print } from './print/Print'
import { sceneOf } from './print/scenes'

/** Page heading, set in the sky of the page's print. */
export function PageHeader({ kicker, title, note }: PageHeaderProps) {
  const scene = sceneOf(pageView(useLocation().pathname))
  return (
    <div className="page-header">
      {scene && <Print name={scene} />}
      <div className="page-header__kicker">{kicker}</div>
      <h1 className="page-header__title">{title}</h1>
      {note && <p className="page-header__note">{note}</p>}
    </div>
  )
}
