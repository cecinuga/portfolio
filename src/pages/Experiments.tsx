import { config } from '../config'
import { useKit } from '../designs/AppearanceContext'
import { sortHighlightedFirst } from '../utils/experiments'

const experiments = sortHighlightedFirst(config.experiments)

export function Experiments() {
  const { PageHeader, ExperimentCards } = useKit()
  return (
    <main className="page">
      <PageHeader
        kicker="The lab"
        title="Experiments"
        note="Small research studies from my lab time. Some are still running."
      />
      <ExperimentCards experiments={experiments} />
    </main>
  )
}
