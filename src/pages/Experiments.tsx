import { Link } from 'react-router-dom'
import { config } from '../config'
import { ArrowUpRightIcon } from '../components/Icons'
import { PageHeader } from '../components/PageHeader'
import { PunchedStrip } from '../components/Punched'
import { StatusTag } from '../components/StatusTag'
import type { ExperimentEntry } from '../config'
import { trackEvent } from '../utils/analytics'
import { experimentSlug, formatLinkLabel } from '../utils/experiments'

/** Magnetic program card. The title link covers the whole card, so all of it is clickable. */
function ExperimentCard({ experiment }: { experiment: ExperimentEntry }) {
  const links = experiment.link ? Object.entries(experiment.link) : []
  const content = (
    <>
      <div className="exp-card__meta">
        {experiment.highlighted && <span className="exp-card__flag">Highlighted</span>}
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
              {formatLinkLabel(label)} <ArrowUpRightIcon size={13} />
            </a>
          ))}
        </div>
      )}
    </>
  )

  if (!experiment.highlighted) {
    return <article className="card exp-card">{content}</article>
  }
  return (
    <article className="card exp-card exp-card--highlighted">
      <div className="exp-card__layout">
        <div className="exp-card__content">{content}</div>
        <PunchedStrip text={experiment.title} />
      </div>
    </article>
  )
}

function ExperimentCards({ experiments }: { experiments: ExperimentEntry[] }) {
  return experiments.map((experiment) => (
    <ExperimentCard
      key={`${experiment.id}-${experiment.title}`}
      experiment={experiment}
    />
  ))
}

export function Experiments() {
  const highlighted = config.experiments.filter((experiment) => experiment.highlighted)
  const others = config.experiments.filter((experiment) => !experiment.highlighted)
  return (
    <main className="page">
      <PageHeader
        kicker="The lab"
        title="Experiments"
        note="Small research studies from my lab time. Some are still running."
      />
      {highlighted.length > 0 && (
        <div className="exp-highlights">
          <ExperimentCards experiments={highlighted} />
        </div>
      )}
      <div className="card-grid">
        <ExperimentCards experiments={others} />
      </div>
    </main>
  )
}
