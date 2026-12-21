import { StarIcon } from './Icons'

/** Marks an experiment flagged `highlighted` in the site config. */
export function HighlightTag() {
  return (
    <span className="highlight-tag">
      <StarIcon size={13} />
      Highlighted
    </span>
  )
}
