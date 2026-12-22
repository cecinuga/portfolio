import { FactCard, Introduction, QualityCard, SkillTags } from '../../components/HomeSections'
import { config } from '../../config'

const { site, about } = config

/** The name stands on the city; everything longer starts at its foot. */
export function Hero() {
  return (
    <section className="hero">
      <div className="hero__stage">
        <div className="hero__kicker">{site.kicker}</div>
        <h1 className="hero__title">{site.title}</h1>
        <p className="hero__lead">{about.paragraphs[0]}</p>
      </div>
      <div className="hero__inner">
        <div className="hero__intro">
          <Introduction from={1} />
          <SkillTags />
        </div>
        <QualityCard />
        <FactCard />
      </div>
    </section>
  )
}
