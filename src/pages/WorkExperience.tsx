import { useEffect } from 'react'
import { StateLine } from '../components/StateLine'
import { Timeline } from '../components/Timeline'
import { useKit } from '../designs/AppearanceContext'
import { useResume } from '../hooks/useResume'
import { trackEvent } from '../utils/analytics'
import { findSection, type ResumeEntry } from '../utils/resumeParser'

function EntryBullets({ bullets }: { bullets: string[] }) {
  return (
    <ul className="entry-bullets">
      {bullets.map((bullet) => (
        <li key={bullet}>{bullet}</li>
      ))}
    </ul>
  )
}

function ExperienceTimeline({ entries }: { entries: ResumeEntry[] }) {
  const { TimelineItem } = useKit()
  return (
    <Timeline>
      {entries.map((entry) => (
        <TimelineItem
          key={`${entry.title}-${entry.period}`}
          title={entry.title}
          subtitle={entry.organization}
          period={entry.period}
        >
          <EntryBullets bullets={entry.bullets} />
        </TimelineItem>
      ))}
    </Timeline>
  )
}

export function WorkExperience() {
  const { PageHeader } = useKit()
  const { data: resume, loading, error } = useResume()
  const experience = resume ? findSection(resume, 'EXPERIENCE') : undefined

  useEffect(() => {
    if (loading) return
    if (error) {
      trackEvent('work_experience_error', { message: String(error) })
    } else if (experience) {
      trackEvent('work_experience_view', { entry_count: experience.entries.length })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, error, experience])

  return (
    <main className="page">
      <PageHeader
        kicker="Career"
        title="Work Experience"
        note="Where I've worked and what I did there — straight from my resume."
      />
      <StateLine loading={loading} error={error} loadingText="Parsing resume…" />
      {experience && <ExperienceTimeline entries={experience.entries} />}
    </main>
  )
}
