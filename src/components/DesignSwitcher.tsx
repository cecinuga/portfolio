import { useEffect, useRef, useState, type FocusEvent } from 'react'
import { config } from '../config'
import { readyDesign, useAppearance } from '../designs/AppearanceContext'
import { DesignEmblem } from './DesignEmblem'
import { CheckIcon, ChevronDownIcon } from './Icons'

/**
 * Gets every design ready the moment someone reaches for the menu, so that the
 * pick itself has nothing left to wait for. Those who never do download nothing.
 */
const readyAll = () => {
  // A design that fails to load here is tried again when it is picked.
  for (const { id } of config.designs.options) readyDesign(id).catch(() => {})
}

/** Header button that opens the list of designs. */
export function DesignSwitcher() {
  const { design, pending, setDesign } = useAppearance()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const closeOnLeave = (event: FocusEvent) => {
    if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(false)
  }

  const { title, options } = config.designs
  const name = options.find(({ id }) => id === design)?.name
  return (
    <div className="design-switcher" ref={root} onBlur={closeOnLeave}>
      <button
        ref={button}
        type="button"
        className="design-switcher__button cut"
        aria-label={`${title}: ${name}`}
        aria-expanded={open}
        aria-controls="design-menu"
        aria-busy={pending !== null}
        title={title}
        onPointerEnter={readyAll}
        onFocus={readyAll}
        onClick={() => setOpen(!open)}
      >
        <DesignEmblem design={pending ?? design} />
        <span className="design-switcher__name">{name}</span>
        <ChevronDownIcon />
      </button>
      <div className="design-switcher__menu cut" id="design-menu" hidden={!open}>
        <p className="design-switcher__title">{title}</p>
        <ul>
          {options.map(({ id, name, note }) => (
            <li key={id}>
              <button
                type="button"
                className="design-switcher__option"
                aria-current={id === design || undefined}
                onClick={() => {
                  setOpen(false)
                  button.current?.focus()
                  setDesign(id)
                }}
              >
                <DesignEmblem design={id} />
                <span>
                  <span className="design-switcher__name">{name}</span>
                  <small>{note}</small>
                </span>
                {id === design && <CheckIcon />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
