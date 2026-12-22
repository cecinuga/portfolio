import { useNavigate } from 'react-router-dom'
import { ExperimentDetails, experimentCardClass } from '../../components/ExperimentDetails'
import type { ExperimentEntry } from '../../config'
import { trackEvent } from '../../utils/analytics'
import { experimentPath } from '../../utils/experiments'
import type { ExperimentCardsProps } from '../types'
import { Print } from './print/Print'

/** Scenes for the highlighted cards, handed out in turn. */
const KITES = ['kite1', 'kite2', 'kite3'] as const

interface ExperimentCardProps {
  experiment: ExperimentEntry
  /** Position on the page; highlighted cards take their kite from it. */
  index: number
}

/** The whole sheet opens the experiment; links on it keep their own target. */
function ExperimentCard({ experiment, index }: ExperimentCardProps) {
  const navigate = useNavigate()
  return (
    <article
      className={experimentCardClass(experiment)}
      onClick={(event) => {
        if ((event.target as Element).closest('a')) return
        trackEvent('experiment_open', { title: experiment.title })
        navigate(experimentPath(experiment))
      }}
    >
      {experiment.highlighted && (
        <div className="exp-card__art">
          <Print name={KITES[index % KITES.length]} />
        </div>
      )}
      <ExperimentDetails experiment={experiment} />
    </article>
  )
}

export function ExperimentCards({ experiments }: ExperimentCardsProps) {
  return (
    <div className="card-grid">
      {experiments.map((experiment, index) => (
        <ExperimentCard
          key={`${experiment.id}-${experiment.title}`}
          experiment={experiment}
          index={index}
        />
      ))}
    </div>
  )
}
