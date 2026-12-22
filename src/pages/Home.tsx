import { useEffect } from 'react'
import { config } from '../config'
import { useKit } from '../designs/AppearanceContext'
import { trackEvent } from '../utils/analytics'

/** Home: hero introduction, skills, current status and the quality manifesto. */
export function Home() {
  const { Hero } = useKit()

  useEffect(() => {
    trackEvent('home_view', { skill_count: config.about.skills.length })
  }, [])

  return (
    <main className="page">
      <Hero />
    </main>
  )
}
