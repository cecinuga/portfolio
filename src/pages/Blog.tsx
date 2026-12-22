import { Link } from 'react-router-dom'
import { Timeline } from '../components/Timeline'
import { config } from '../config'
import { useKit } from '../designs/AppearanceContext'

export function Blog() {
  const { PageHeader, TimelineItem } = useKit()
  return (
    <main className="page">
      <PageHeader kicker="Notes" title="Blog" />
      {config.blog.length === 0 ? (
        <div className="card cut empty-card">
          <h2>Nothing here yet</h2>
          <p>
            The first posts are on the way. In the meantime, the{' '}
            <Link to="/projects">projects</Link> page has plenty to read.
          </p>
        </div>
      ) : (
        <Timeline>
          {config.blog.map((post) => (
            <TimelineItem
              key={post.id}
              title={post.title}
              subtitle={post.id}
              period={post.date}
            >
              <p className="post-excerpt">{post.excerpt}</p>
              {post.link && (
                <p className="post-link">
                  <a href={post.link} target="_blank" rel="noreferrer">
                    Read the full post
                  </a>
                </p>
              )}
            </TimelineItem>
          ))}
        </Timeline>
      )}
    </main>
  )
}
