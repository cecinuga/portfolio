import { useState } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { CityStage } from './city/CityStage'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { config } from './config'
import { usePageTracking } from './hooks/usePageTracking'
import { useScrollToTop } from './hooks/useScrollToTop'
import { Blog } from './pages/Blog'
import { Experiment } from './pages/Experiment'
import { Experiments } from './pages/Experiments'
import { Home } from './pages/Home'
import { Projects } from './pages/Projects'
import { WorkExperience } from './pages/WorkExperience'
import { ThemeProvider } from './theme/ThemeContext'

/** Names the city vantage point for a route: its first path segment, or `experiment` for a single one. */
function cityView(pathname: string): string {
  const [section = 'home', slug] = pathname.split('/').filter(Boolean)
  return section === 'experiments' && slug ? 'experiment' : section
}

/**
 * Router-scoped shell — separate component so it can reach route context. The
 * city lives here, once, so moving between pages flies its camera instead of
 * building it again.
 */
function AppShell() {
  usePageTracking()
  useScrollToTop()
  const view = cityView(useLocation().pathname)
  const [hoveredSkill, setHoveredSkill] = useState<string | null>(null)

  return (
    <div className="shell">
      <CityStage
        view={view}
        signs={config.about.skills}
        highlighted={hoveredSkill}
        controls={view === 'home'}
      />
      <div className="app">
        <Header />
        <Routes>
          <Route path="/" element={<Home onSkillHover={setHoveredSkill} />} />
          <Route path="/experiments" element={<Experiments />} />
          <Route path="/experiments/:slug" element={<Experiment />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/experience" element={<WorkExperience />} />
          <Route path="/blog" element={<Blog />} />
        </Routes>
        <Footer />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ThemeProvider>
  )
}
