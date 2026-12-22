import type { PageHeaderProps } from '../types'
import { Ribbon } from './Ribbon'

/** Page heading beside the ribbon. */
export function PageHeader({ kicker, title, note }: PageHeaderProps) {
  return (
    <div className="page-header">
      <Ribbon variant="turn" />
      <div className="page-header__text">
        <div className="page-header__kicker">{kicker}</div>
        <h1 className="page-header__title">{title}</h1>
        {note && <p className="page-header__note">{note}</p>}
      </div>
    </div>
  )
}
