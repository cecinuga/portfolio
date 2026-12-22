import { config } from '../config'

/*
 * The blocks of the home page that say the same thing in every design. Each
 * design's Hero places them.
 */

const { site, about } = config

/** The skills. Scenery may react to `data-skill` when one is hovered. */
export function SkillTags() {
  return (
    <div className="tag-row">
      {about.skills.map((skill) => (
        <span key={skill} className="tag tag--skill" data-skill={skill}>
          {skill}
        </span>
      ))}
    </div>
  )
}

/** The introduction, one paragraph each. `from` skips those placed elsewhere. */
export function Introduction({ from = 0 }: { from?: number }) {
  return about.paragraphs.map(
    (paragraph, index) =>
      index >= from && (
        <p
          key={paragraph}
          className={index === 0 ? 'hero__lead' : 'hero__lead hero__lead--muted'}
        >
          {paragraph}
        </p>
      ),
  )
}

/** The quality manifesto. */
export function QualityCard() {
  const { title, intro, listLabel, values, paragraphs } = about.quality
  return (
    <div className="quality-card cut hero__aside">
      <h2>{title}</h2>
      <p className="quality-card__intro">{intro}</p>
      <p className="quality-card__label">{listLabel}</p>
      <div className="tag-row">
        {values.map((value) => (
          <span key={value} className="tag tag--value">
            {value}
          </span>
        ))}
      </div>
      <div className="quality-card__body">
        {paragraphs.map((paragraph) => (
          <p key={paragraph} className="quality-card__text">
            {paragraph}
          </p>
        ))}
      </div>
    </div>
  )
}

/** What Matteo is doing right now. */
export function FactCard() {
  return (
    <div className="card cut fact-card hero__full">
      <div className="fact-card__label">
        <span className="fact-card__dot" aria-hidden="true" />
        Right now
      </div>
      <div className="fact-card__rows">
        {site.rightNow.map((fact) => (
          <div key={fact.label}>
            <span>
              {fact.label}
              <span className="fact-card__separator"> · </span>
            </span>
            <strong>{fact.value}</strong>
          </div>
        ))}
      </div>
    </div>
  )
}
