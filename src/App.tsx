import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { AppearanceProvider, useKit } from './designs/AppearanceContext'
import type { LoadedDesign } from './designs/loader'
import { usePageTracking } from './hooks/usePageTracking'
import { useScrollToTop } from './hooks/useScrollToTop'
import { Blog } from './pages/Blog'
import { Experiment } from './pages/Experiment'
import { Experiments } from './pages/Experiments'
import { Home } from './pages/Home'
import { Projects } from './pages/Projects'
import { WorkExperience } from './pages/WorkExperience'

/**
 * Router-scoped shell — separate component so the hooks can reach route context.
 * The stage stands beside the app, not around it: a design change then swaps the
 * scenery and leaves the open page, its data and its scroll position alone.
 */
function AppShell() {
  usePageTracking()
  useScrollToTop()
  const { Stage } = useKit()
  return (
    <div className="shell">
      {Stage && <Stage />}
      <div className="app">
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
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

export default function App({ design }: { design: LoadedDesign }) {
  return (
    <AppearanceProvider first={design}>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AppearanceProvider>
  )
}
