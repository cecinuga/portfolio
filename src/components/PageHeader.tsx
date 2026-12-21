import type { ReactNode } from 'react'
import { Ribbon } from './Ribbon'

interface PageHeaderProps {
  kicker: string
  title: string
  note?: string
  /** Optional action (e.g. a button) rendered next to the title. */
  action?: ReactNode
  /** 'feature' promotes the note to a prominent, highly readable lead line. */
  variant?: 'default' | 'feature'
}

/** Standard page heading block with kicker line and optional note, beside the ribbon. */
export function PageHeader({
  kicker,
  title,
  note,
  action,
  variant = 'default',
}: PageHeaderProps) {
  const rootClass =
    variant === 'feature' ? 'page-header page-header--feature' : 'page-header'
  return (
    <div className={rootClass}>
      <Ribbon variant="turn" />
      <div className="page-header__text">
        <div className="page-header__kicker">{kicker}</div>
        <div className="page-header__row">
          <h1 className="page-header__title">{title}</h1>
          {action}
        </div>
        {note && <p className="page-header__note">{note}</p>}
      </div>
    </div>
  )
}
