import type { ReactNode } from 'react'
import { ExperimentDetails, experimentCardClass } from '../../components/ExperimentDetails'
import type { ExperimentEntry } from '../../config'
import type { ExperimentCardsProps } from '../types'
import { PunchedStrip } from './Punched'

interface CardsProps extends ExperimentCardsProps {
  className: string
  children: (experiment: ExperimentEntry) => ReactNode
}

function Cards({ className, experiments, children }: CardsProps) {
  if (experiments.length === 0) return null
  return (
    <div className={className}>
      {experiments.map((experiment) => (
        <article
          key={`${experiment.id}-${experiment.title}`}
          className={experimentCardClass(experiment)}
        >
          {children(experiment)}
        </article>
      ))}
    </div>
  )
}

/** Magnetic program cards. The highlighted ones come first, with their title punched in ASCII. */
export function ExperimentCards({ experiments }: ExperimentCardsProps) {
  return (
    <>
      <Cards className="exp-highlights" experiments={experiments.filter((e) => e.highlighted)}>
        {(experiment) => (
          <div className="exp-card__layout">
            <div className="exp-card__content">
              <ExperimentDetails experiment={experiment} />
            </div>
            <PunchedStrip text={experiment.title} />
          </div>
        )}
      </Cards>
      <Cards className="card-grid" experiments={experiments.filter((e) => !e.highlighted)}>
        {(experiment) => <ExperimentDetails experiment={experiment} />}
      </Cards>
    </>
  )
}
