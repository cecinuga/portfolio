import { ReadmePreview } from '../components/ReadmePreview'
import { StateLine } from '../components/StateLine'
import { useKit } from '../designs/AppearanceContext'
import { useRepoReadmes } from '../hooks/useRepoReadmes'

export function Projects() {
  const { PageHeader } = useKit()
  const { data: readmes, loading, error } = useRepoReadmes()

  return (
    <main className="page">
      <PageHeader
        kicker="Open source"
        title="My Projects"
        note="My GitHub repositories, fetched live. Each card shows the first lines of its README — follow the link to read the rest."
      />
      <StateLine
        loading={loading}
        error={error}
        loadingText="Fetching repositories from GitHub…"
      />
      {readmes && (
        <div className="card-grid card-grid--wide">
          {readmes.map((readme) => (
            <article key={readme.repo} className="card cut project-card">
              <div className="project-card__head">
                <h3>{readme.title ?? readme.repo.split('/')[1] ?? readme.repo}</h3>
                <span className="project-card__repo">{readme.repo}</span>
              </div>
              <ReadmePreview readme={readme} />
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
