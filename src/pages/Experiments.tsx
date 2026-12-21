import { Link } from 'react-router-dom'
import { config } from '../config'
import { ArrowUpRightIcon } from '../components/Icons'
import { PageHeader } from '../components/PageHeader'
import { StatusTag } from '../components/StatusTag'
import type { ExperimentEntry } from '../config'
import { trackEvent } from '../utils/analytics'
import { experimentSlug, formatLinkLabel, sortHighlightedFirst } from '../utils/experiments'

/** One experiment. The title link covers the whole card; the other links sit above it. */
function ExperimentCard({ experiment }: { experiment: ExperimentEntry }) {
  const links = experiment.link ? Object.entries(experiment.link) : []
  return (
    <article
      className={`card cut exp-card${experiment.highlighted ? ' exp-card--highlighted' : ''}`}
      data-id={experiment.id}
    >
      <div className="exp-card__meta">
        <StatusTag label={experiment.status} />
        <span className="exp-card__id">{experiment.id}</span>
      </div>
      <h3 className="exp-card__title">
        <Link
          to={`/experiments/${experimentSlug(experiment.title)}`}
          onClick={() => trackEvent('experiment_open', { title: experiment.title })}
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
              onClick={() =>
                trackEvent('experiment_link_click', { title: experiment.title, label })
              }
            >
              {formatLinkLabel(label)} <ArrowUpRightIcon size={14} />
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
        note="Small research studies from my lab time. Some are still running."
      />
      <div className="card-grid">
        {sortHighlightedFirst(config.experiments).map((experiment) => (
          <ExperimentCard
            key={`${experiment.id}-${experiment.title}`}
            experiment={experiment}
          />
        ))}
      </div>
    </main>
  )
}
