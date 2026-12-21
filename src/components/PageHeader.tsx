import type { ReactNode } from 'react'
import { Print } from './Print'
import type { SceneName } from './print/scenes'

interface PageHeaderProps {
  kicker: string
  title: string
  note?: string
  /** Optional action (e.g. a button) rendered next to the title. */
  action?: ReactNode
  /** Scene printed behind the heading. */
  print?: SceneName
}

/** Standard page heading block: kicker, title and optional note, set in the sky of a print. */
export function PageHeader({ kicker, title, note, action, print }: PageHeaderProps) {
  return (
    <div className="page-header">
      {print && <Print name={print} />}
      <div className="page-header__kicker">{kicker}</div>
      <div className="page-header__row">
        <h1 className="page-header__title">{title}</h1>
        {action}
      </div>
      {note && <p className="page-header__note">{note}</p>}
    </div>
  )
}
