import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { config } from './config'
import { applyFirstDesign } from './designs/AppearanceContext'
import { loadDesign } from './designs/loader'
import { savedDesign } from './designs/preferences'

async function start() {
  // If the saved design cannot be loaded, the default one may still be.
  const design = await loadDesign(savedDesign()).catch(() => loadDesign(config.designs.default))
  applyFirstDesign(design)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App design={design} />
    </StrictMode>,
  )
}

// Not a top-level await: the designs import shared code from this very chunk,
// which would then wait for them while they wait for it.
void start()
