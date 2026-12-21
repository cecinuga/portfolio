import { useEffect } from 'react'
import { Machine } from '../components/machine/Machine'
import { Ribbon } from '../components/Ribbon'
import { config } from '../config'
import { trackEvent } from '../utils/analytics'

const trackRetrain = () => trackEvent('machine_retrain')

/** Home: hero introduction, skills, the machine, the quality manifesto and current status. */
export function Home() {
  const { site, about } = config

  useEffect(() => {
    trackEvent('home_view', { skill_count: about.skills.length })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <main className="page">
      <section className="hero">
        <div className="hero__inner">
          <div className="hero__intro">
            <div className="hero__kicker">{site.kicker}</div>
            <h1 className="hero__title">{site.title}</h1>
            {about.paragraphs.map((paragraph, index) => (
              <p
                key={paragraph}
                className={
                  index === 0 ? 'hero__lead' : 'hero__lead hero__lead--muted'
                }
              >
                {paragraph}
              </p>
            ))}
            <div className="tag-row">
              {about.skills.map((skill) => (
                <span key={skill} className="tag tag--accent">
                  {skill}
                </span>
              ))}
            </div>
          </div>
          <div className="hero__machine">
            <Ribbon variant="frame" />
            <Machine
              caption={site.machine.caption}
              action={site.machine.action}
              onRetrain={trackRetrain}
            />
          </div>
          <div className="quality-card hero__aside">
            <h2>{about.quality.title}</h2>
            <p className="quality-card__intro">{about.quality.intro}</p>
            <p className="quality-card__label">{about.quality.listLabel}</p>
            <div className="tag-row">
              {about.quality.values.map((value) => (
                <span key={value} className="tag tag--sage">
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
          <div className="fact-card hero__full">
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
