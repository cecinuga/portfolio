import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ExperimentLinks, ExperimentMeta } from '../components/ExperimentDetails'
import { ArrowLeftIcon } from '../components/Icons'
import { MarkdownView } from '../components/MarkdownView'
import { Panel } from '../components/Panel'
import { StateLine } from '../components/StateLine'
import { useExperimentReadme } from '../hooks/useExperimentReadme'
import { trackEvent } from '../utils/analytics'
import { experimentReadmeLink, findExperimentBySlug } from '../utils/experiments'

/** Single-experiment page: renders the README behind the experiment's GitHub link. */
export function Experiment() {
  const { slug } = useParams()
  const experiment = findExperimentBySlug(slug ?? '')
  const { data: readme, loading, error } = useExperimentReadme(
    experiment ? experimentReadmeLink(experiment) : null,
  )

  useEffect(() => {
    if (!experiment) {
      trackEvent('experiment_not_found', { slug })
      return
    }
    trackEvent('experiment_detail_view', {
      id: experiment.id,
      title: experiment.title,
      status: experiment.status,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [experiment?.id])

  useEffect(() => {
    if (!experiment || loading || !error) return
    trackEvent('experiment_readme_error', { id: experiment.id, message: String(error) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [experiment?.id, loading, error])

  if (!experiment) {
    return (
      <main className="page detail">
        <Link to="/experiments" className="back-button cut key">
          <ArrowLeftIcon />
          All experiments
        </Link>
        <h1 className="detail__title">Experiment not found</h1>
        <p className="detail__note">
          No experiment matches this address —{' '}
          <Link to="/experiments">back to the list</Link>.
        </p>
      </main>
    )
  }

  return (
    <main className="page detail">
      <Link
        to="/experiments"
        className="back-button cut key"
        onClick={() => trackEvent('experiment_back_click', { id: experiment.id })}
      >
        <ArrowLeftIcon />
        All experiments
      </Link>
      <ExperimentMeta experiment={experiment} />
      <h1 className="detail__title">{experiment.title}</h1>
      <p className="detail__note">{experiment.description}</p>
      <ExperimentLinks experiment={experiment} />
      <StateLine
        loading={loading}
        error={error}
        loadingText="Fetching README from GitHub…"
      />
      {readme && !loading && (
        readme.markdown ? (
          <Panel label={experiment.id}>
            <MarkdownView html={readme.html} />
          </Panel>
        ) : (
          <div className="card cut detail__missing">
            README not found — open the links above to browse the code on
            GitHub.
          </div>
        )
      )}
    </main>
  )
}
