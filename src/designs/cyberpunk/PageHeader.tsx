import type { PageHeaderProps } from '../types'

/** Page heading at the foot of the city stage. */
export function PageHeader({ kicker, title, note }: PageHeaderProps) {
  return (
    <div className="page-header">
      <div className="page-header__kicker">{kicker}</div>
      <h1 className="page-header__title">{title}</h1>
      {note && <p className="page-header__note">{note}</p>}
    </div>
  )
}
