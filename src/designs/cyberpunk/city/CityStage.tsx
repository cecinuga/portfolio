import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { config } from '../../../config'
import { pageView } from '../../../utils/pageView'
import type { CameraPose, CityScene, Telemetry } from './cityScene'

/** One vantage point per page; moving between pages flies the camera. */
export const CITY_POSES: Record<string, CameraPose> = {
  home: { azimuth: -0.42, elevation: 0.24, distance: 42, target: [0.06, 0.05, 2.4], shift: 0.2, lift: 0.18, heat: 0 },
  experiments: { azimuth: -0.5, elevation: 1.02, distance: 34, target: [0.1, 0, 0.5], shift: 0.24, lift: 0, heat: 1 },
  experiment: { azimuth: -0.2, elevation: 1.3, distance: 26, target: [0.1, 0.1, 0.5], shift: 0.24, lift: 0, heat: 1 },
  projects: { azimuth: 0.5, elevation: 0.2, distance: 42, target: [0.2, -0.1, 3.4], shift: 0.2, lift: 0.14, heat: 0 },
  experience: { azimuth: -0.3, elevation: 0.13, distance: 32, target: [0.12, 0.05, 3.2], shift: 0.2, lift: 0.12, heat: 0 },
  blog: { azimuth: 0.1, elevation: 0.1, distance: 48, target: [0.05, 0, 4.4], shift: 0.18, lift: 0.16, heat: 0 },
}

/** Below this width the title sits under the city, so the view is centred. */
const NARROW = 760

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/** Words shown as rooftop signs. */
const SIGNS = config.about.skills

/** The 3D city behind the page heading. Decorative: hidden from assistive tech. */
export function CityStage() {
  const view = pageView(useLocation().pathname)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<CityScene | null>(null)
  const [ready, setReady] = useState(false)
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null)
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia(REDUCED_MOTION).matches)

  useEffect(() => {
    const query = matchMedia(REDUCED_MOTION)
    const onChange = () => setReducedMotion(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    if (!stage || !canvas) return
    let cancelled = false
    let observer: IntersectionObserver | null = null

    // three.js is its own chunk: the page is readable before it arrives, and
    // stays fine (plain sky) when WebGL is not available.
    import('./cityScene')
      .then(({ createCityScene }) => {
        if (cancelled) return
        const scene = createCityScene(canvas, {
          signs: SIGNS,
          reducedMotion,
          onTelemetry: setTelemetry,
        })
        sceneRef.current = scene
        observer = new IntersectionObserver(([entry]) => scene.setRunning(entry.isIntersecting))
        observer.observe(stage)
        setReady(true)
      })
      .catch(() => {})

    return () => {
      cancelled = true
      observer?.disconnect()
      sceneRef.current?.dispose()
      sceneRef.current = null
      setReady(false)
    }
  }, [reducedMotion])

  const settled = useRef(false)
  useEffect(() => {
    if (!ready) {
      settled.current = false
      return
    }
    const apply = (immediate: boolean) => {
      // Own keys only: `view` comes from the address, and /constructor is one too.
      const pose = Object.hasOwn(CITY_POSES, view) ? CITY_POSES[view] : CITY_POSES.home
      const narrow = window.innerWidth < NARROW
      sceneRef.current?.setPose(narrow ? { ...pose, shift: 0, lift: 0 } : pose, immediate)
    }
    apply(!settled.current)
    settled.current = true
    const onResize = () => apply(true)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [view, ready])

  // Hovering a skill on the page lights its sign.
  useEffect(() => {
    const shell = stageRef.current?.parentElement
    if (!shell) return
    const onPointerOver = (event: PointerEvent) => {
      const tag = (event.target as Element).closest<HTMLElement>('[data-skill]')
      sceneRef.current?.highlight(tag?.dataset.skill ?? null)
    }
    shell.addEventListener('pointerover', onPointerOver)
    return () => shell.removeEventListener('pointerover', onPointerOver)
  }, [])

  // The page content lies over the canvas, so clicks are read from the shell and
  // only count when they land on empty stage.
  useEffect(() => {
    const shell = stageRef.current?.parentElement
    if (!shell) return
    const onClick = (event: MouseEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect()
      const target = event.target as HTMLElement
      if (!rect || event.clientY > rect.bottom || event.clientY < rect.top) return
      if (target.closest('a, button, input, .cut, .nav-menu, p, h1, .stage-hud')) return
      sceneRef.current?.drop({ x: event.clientX - rect.left, y: event.clientY - rect.top })
    }
    shell.addEventListener('click', onClick)
    return () => shell.removeEventListener('click', onClick)
  }, [])

  return (
    <div ref={stageRef} className={`stage stage--${view}`} data-ready={ready}>
      <canvas ref={canvasRef} className="stage__canvas" aria-hidden="true" />
      <div className="stage__scrim" aria-hidden="true" />
      {view === 'home' && ready && (
        <div className="stage-hud">
          <button type="button" className="stage-hud__button" onClick={() => sceneRef.current?.drop()}>
            Drop an optimizer
          </button>
          <span className="stage-hud__readout" aria-hidden="true">
            loss {telemetry ? telemetry.loss.toFixed(3) : '–'}
            <i /> step {telemetry ? telemetry.step : '–'}
          </span>
        </div>
      )}
    </div>
  )
}
