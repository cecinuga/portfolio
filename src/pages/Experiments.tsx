import { Link, useNavigate } from 'react-router-dom'
import { config } from '../config'
import { HighlightTag } from '../components/HighlightTag'
import { ArrowUpRightIcon } from '../components/Icons'
import { PageHeader } from '../components/PageHeader'
import { Print } from '../components/Print'
import { StatusTag } from '../components/StatusTag'
import type { ExperimentEntry } from '../config'
import { trackEvent } from '../utils/analytics'
import {
  experimentSlug,
  formatLinkLabel,
  highlightedFirst,
} from '../utils/experiments'

/** Scenes for the highlighted cards, handed out in turn. */
const KITES = ['kite1', 'kite2', 'kite3'] as const

interface ExperimentCardProps {
  experiment: ExperimentEntry
  /** Position on the page; highlighted cards take their kite from it. */
  index: number
}

function ExperimentCard({ experiment, index }: ExperimentCardProps) {
  const navigate = useNavigate()
  const links = experiment.link ? Object.entries(experiment.link) : []
  const path = `/experiments/${experimentSlug(experiment.title)}`
  const trackOpen = () => trackEvent('experiment_open', { title: experiment.title })
  return (
    <article
      className={`card exp-card${experiment.highlighted ? ' exp-card--highlighted' : ''}`}
      onClick={() => {
        trackOpen()
        navigate(path)
      }}
    >
      {experiment.highlighted && (
        <div className="exp-card__art">
          <Print name={KITES[index % KITES.length]} />
        </div>
      )}
      <div className="exp-card__meta">
        {experiment.highlighted && <HighlightTag />}
        <StatusTag label={experiment.status} />
        <span className="exp-card__id">{experiment.id}</span>
      </div>
      <h3 className="exp-card__title">
        <Link
          to={path}
          onClick={(event) => {
            // The link navigates by itself; keep the card from doing it again.
            event.stopPropagation()
            trackOpen()
          }}
        >
          {experiment.title}
        </Link>
      </h3>
      <p className="exp-card__desc">{experiment.description}</p>
      {links.length > 0 && (
        <div className="link-row">
          {links.map(([label, href]) => (
            <a
              key={label}
              className="arrow-link"
              href={href}
              target="_blank"
              rel="noreferrer"
              onClick={(event) => {
                event.stopPropagation()
                trackEvent('experiment_link_click', { title: experiment.title, label })
              }}
            >
              {formatLinkLabel(label)} <ArrowUpRightIcon size={13} />
            </a>
          ))}
        </div>
      )}
    </article>
  )
}

export function Experiments() {
  return (
    <main className="page">
      <PageHeader
        kicker="The lab"
        title="Experiments"
        print="kites"
        note="Small research studies from my lab time. Some are still running."
      />
      <div className="card-grid">
        {highlightedFirst(config.experiments).map((experiment, index) => (
          <ExperimentCard
            key={`${experiment.id}-${experiment.title}`}
            experiment={experiment}
            index={index}
          />
        ))}
      </div>
    </main>
  )
}
