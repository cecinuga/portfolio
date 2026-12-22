import { ExperimentDetails, experimentCardClass } from '../../components/ExperimentDetails'
import type { ExperimentCardsProps } from '../types'

/** One grid. A highlighted card takes a whole row and shows its id as a cropped sign. */
export function ExperimentCards({ experiments }: ExperimentCardsProps) {
  return (
    <div className="card-grid">
      {experiments.map((experiment) => (
        <article
          key={`${experiment.id}-${experiment.title}`}
          className={experimentCardClass(experiment)}
          data-id={experiment.id}
        >
          <ExperimentDetails experiment={experiment} />
        </article>
      ))}
    </div>
  )
}
