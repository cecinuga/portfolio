import { FactCard, Introduction, QualityCard, SkillTags } from '../../components/HomeSections'
import { config } from '../../config'
import { Print } from './print/Print'

/** The great wave beside the introduction; the quality band is the deep water under it. */
export function Hero() {
  return (
    <section className="hero">
      <div className="hero__inner">
        <div className="hero__intro">
          <Print name="wave" />
          <div className="hero__kicker">{config.site.kicker}</div>
          <h1 className="hero__title">{config.site.title}</h1>
          <Introduction />
          <SkillTags />
        </div>
        <QualityCard />
        <FactCard />
      </div>
    </section>
  )
}
