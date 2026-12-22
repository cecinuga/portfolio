import { Link } from 'react-router-dom'
import type { ExperimentEntry } from '../config'
import { trackEvent } from '../utils/analytics'
import { experimentPath, formatLinkLabel } from '../utils/experiments'
import { HighlightTag } from './HighlightTag'
import { ArrowUpRightIcon } from './Icons'
import { StatusTag } from './StatusTag'

/** Class of an experiment card, highlighted or not. */
export const experimentCardClass = ({ highlighted }: ExperimentEntry) =>
  `card cut exp-card${highlighted ? ' exp-card--highlighted' : ''}`

/** Status, id and, when it has one, the highlight mark of an experiment. */
export function ExperimentMeta({ experiment }: { experiment: ExperimentEntry }) {
  return (
    <div className="exp-card__meta">
      {experiment.highlighted && <HighlightTag />}
      <StatusTag label={experiment.status} />
      <span className="exp-card__id">{experiment.id}</span>
    </div>
  )
}

/** The links configured for an experiment. */
export function ExperimentLinks({ experiment }: { experiment: ExperimentEntry }) {
  const links = Object.entries(experiment.link ?? {})
  if (links.length === 0) return null
  return (
    <div className="link-row">
      {links.map(([label, href]) => (
        <a
          key={label}
          className="arrow-link"
          href={href}
          target="_blank"
          rel="noreferrer"
          onClick={() =>
            trackEvent('experiment_link_click', {
              id: experiment.id,
              title: experiment.title,
              label,
            })
          }
        >
          {formatLinkLabel(label)} <ArrowUpRightIcon />
        </a>
      ))}
    </div>
  )
}

/** What every experiment card says; the card around it belongs to the design. */
export function ExperimentDetails({ experiment }: { experiment: ExperimentEntry }) {
  return (
    <>
      <ExperimentMeta experiment={experiment} />
      <h3 className="exp-card__title">
        <Link
          to={experimentPath(experiment)}
          onClick={() => trackEvent('experiment_open', { title: experiment.title })}
        >
          {experiment.title}
        </Link>
      </h3>
      <p className="exp-card__desc">{experiment.description}</p>
      <ExperimentLinks experiment={experiment} />
    </>
  )
}
