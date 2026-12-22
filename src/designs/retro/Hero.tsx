import { FactCard, Introduction, QualityCard, SkillTags } from '../../components/HomeSections'
import { config } from '../../config'
import { trackEvent } from '../../utils/analytics'
import { Machine } from './machine/Machine'
import { Ribbon } from './Ribbon'

const { site } = config

const trackRetrain = () => trackEvent('machine_retrain')

/** The introduction beside the machine, then the manifesto and the instrument panel. */
export function Hero() {
  return (
    <section className="hero">
      <div className="hero__inner">
        <div className="hero__intro">
          <div className="hero__kicker">{site.kicker}</div>
          <h1 className="hero__title">{site.title}</h1>
          <Introduction />
          <SkillTags />
        </div>
        <div className="hero__machine">
          <Ribbon variant="frame" />
          <Machine
            caption={site.machine.caption}
            action={site.machine.action}
            onRetrain={trackRetrain}
          />
        </div>
        <QualityCard />
        <FactCard />
      </div>
    </section>
  )
}
