import { useEffect } from 'react'
import { config } from '../config'
import { trackEvent } from '../utils/analytics'

interface HomeProps {
  /** Reports the skill under the pointer, null when there is none. */
  onSkillHover: (skill: string | null) => void
}

/** Home: hero introduction, skills, current status and the quality manifesto. */
export function Home({ onSkillHover }: HomeProps) {
  const { site, about } = config
  // Only the first paragraph is short enough to sit on the city.
  const [lead, ...paragraphs] = about.paragraphs

  useEffect(() => {
    trackEvent('home_view', { skill_count: about.skills.length })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A tag that unmounts under the pointer never fires pointerleave.
  useEffect(() => () => onSkillHover(null), [onSkillHover])

  return (
    <main className="page">
      <section className="hero">
        <div className="hero__stage">
          <div className="hero__kicker">{site.kicker}</div>
          <h1 className="hero__title">{site.title}</h1>
          <p className="hero__lead">{lead}</p>
        </div>
        <div className="hero__inner">
          <div className="hero__intro">
            {paragraphs.map((paragraph) => (
              <p key={paragraph} className="hero__lead hero__lead--muted">
                {paragraph}
              </p>
            ))}
            <div className="tag-row" style={{ marginTop: 26 }}>
              {about.skills.map((skill) => (
                <span
                  key={skill}
                  className="tag tag--skill"
                  onPointerEnter={() => onSkillHover(skill)}
                  onPointerLeave={() => onSkillHover(null)}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
          <div className="quality-card cut hero__aside">
            <h2>{about.quality.title}</h2>
            <p className="quality-card__intro">{about.quality.intro}</p>
            <p className="quality-card__label">{about.quality.listLabel}</p>
            <div className="tag-row" style={{ marginBottom: 24 }}>
              {about.quality.values.map((value) => (
                <span key={value} className="tag tag--value">
                  {value}
                </span>
              ))}
            </div>
            {about.quality.paragraphs.map((paragraph) => (
              <p key={paragraph} className="quality-card__text">
                {paragraph}
              </p>
            ))}
          </div>
          <div className="card cut fact-card hero__full">
            <div className="fact-card__label">
              <span className="fact-card__dot" aria-hidden="true" />
              Right now
            </div>
            <div className="fact-card__rows">
              {site.rightNow.map((fact) => (
                <div key={fact.label}>
                  <span>{fact.label}</span>
                  <strong>{fact.value}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
