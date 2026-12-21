import { useCallback, useEffect, useRef, useState } from 'react'
import type { MachinePalette, MachineScene } from './scene'
import { Trainer } from './trainer'

const EPOCHS_PER_SECOND = 22
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

interface MachineProps {
  /** One plain sentence about what the screen is showing. */
  caption: string
  /** Label of the button that does the same as the machine's red key. */
  action: string
  onRetrain?: () => void
}

function readPalette(): MachinePalette {
  const style = getComputedStyle(document.documentElement)
  const token = (name: string) => style.getPropertyValue(`--${name}`).trim()
  return {
    body: token('petrol'),
    head: token('shell'),
    key: token('shell'),
    accent: token('mustard'),
    red: token('red-key'),
    dark: token('tube'),
  }
}

/**
 * The desktop computer of the home page. A small neural network really trains
 * on its screen. The picture is drawn on a plain canvas first, so there is
 * something to see at once; the 3D model loads after it and takes over. Where
 * WebGL is missing the flat screen simply stays.
 */
export function Machine({ caption, action, onRetrain }: MachineProps) {
  const pictureRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLCanvasElement>(null)
  const trainerRef = useRef<Trainer | null>(null)
  const sceneRef = useRef<MachineScene | null>(null)
  const wakeRef = useRef<() => void>(() => {})
  const [ready, setReady] = useState(false)

  const retrain = useCallback(() => {
    const trainer = trainerRef.current
    if (!trainer) return
    trainer.restart()
    if (window.matchMedia(REDUCED_MOTION).matches) trainer.finish()
    sceneRef.current?.pressRed(performance.now())
    sceneRef.current?.screenChanged()
    wakeRef.current()
    onRetrain?.()
  }, [onRetrain])

  // Training and drawing share one loop, which sleeps when nothing changes.
  useEffect(() => {
    const picture = pictureRef.current
    const stage = stageRef.current
    if (!picture || !stage) return
    const motion = window.matchMedia(REDUCED_MOTION)
    const trainer = new Trainer(picture)
    trainerRef.current = trainer
    if (motion.matches) trainer.finish()

    let frame = 0
    let last = 0
    let owed = 0
    let onScreen = true
    let disposed = false

    const tick = (now: number) => {
      frame = 0
      const elapsed = last ? Math.min(now - last, 100) : 16
      last = now
      if (!trainer.done) {
        owed += (elapsed / 1000) * EPOCHS_PER_SECOND
        if (owed >= 1) {
          trainer.advance(Math.floor(owed))
          owed %= 1
          sceneRef.current?.screenChanged()
        }
      }
      sceneRef.current?.setLamp(trainer.done || now % 700 < 420)
      const moving = sceneRef.current?.render(now, motion.matches) ?? false
      if (moving || !trainer.done) wake()
      else last = 0
    }
    const wake = () => {
      if (!frame && onScreen && !document.hidden && !disposed) frame = requestAnimationFrame(tick)
    }
    wakeRef.current = wake

    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      last = 0
      wake()
    })
    visibility.observe(stage)

    const size = new ResizeObserver(() => {
      if (!stage.clientWidth || !stage.clientHeight) return
      sceneRef.current?.resize(stage.clientWidth, stage.clientHeight)
      // Resizing clears the canvas, so draw at once, even while off screen.
      sceneRef.current?.render(performance.now())
      wake()
    })
    size.observe(stage)

    // The enamel follows the light and dark tokens.
    const theme = new MutationObserver(() => {
      sceneRef.current?.setPalette(readPalette())
      wake()
    })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    // Typing anywhere on the page sinks the matching key.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return
      if (sceneRef.current?.press(event.key, performance.now())) wake()
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('visibilitychange', wake)
    const onMotionChange = () => {
      if (motion.matches) trainer.finish()
      sceneRef.current?.screenChanged()
      wake()
    }
    motion.addEventListener('change', onMotionChange)

    void import('./scene')
      .then(async ({ MachineScene }) => {
        // The key legends are drawn once, so their font has to be there.
        await document.fonts.load('600 40px Archivo').catch(() => undefined)
        if (disposed) return
        const scene = new MachineScene(stage, picture, readPalette())
        scene.resize(stage.clientWidth, stage.clientHeight)
        scene.render(performance.now(), true)
        sceneRef.current = scene
        setReady(true)
        wake()
      })
      .catch(() => {
        // No WebGL, or the chunk did not load: the flat screen stays.
      })

    wake()
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      visibility.disconnect()
      size.disconnect()
      theme.disconnect()
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('visibilitychange', wake)
      motion.removeEventListener('change', onMotionChange)
      sceneRef.current?.dispose()
      sceneRef.current = null
      trainerRef.current = null
    }
  }, [])

  // Drag to turn. A press on the red key retrains instead.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage || !ready) return
    let start: { x: number; y: number } | null = null

    const local = (event: PointerEvent) => {
      const box = stage.getBoundingClientRect()
      return {
        x: ((event.clientX - box.left) / box.width) * 2 - 1,
        y: 1 - ((event.clientY - box.top) / box.height) * 2,
      }
    }
    const onDown = (event: PointerEvent) => {
      const { x, y } = local(event)
      if (sceneRef.current?.hitsRed(x, y)) {
        retrain()
        return
      }
      start = { x: event.clientX, y: event.clientY }
      stage.setPointerCapture(event.pointerId)
      stage.dataset.held = 'true'
    }
    const onMove = (event: PointerEvent) => {
      const scene = sceneRef.current
      if (!scene) return
      const { x, y } = local(event)
      if (start) {
        scene.turn((event.clientX - start.x) * 0.009, (event.clientY - start.y) * 0.004)
      } else if (event.pointerType === 'mouse') {
        stage.dataset.over = scene.hitsRed(x, y) ? 'red' : ''
        if (!window.matchMedia(REDUCED_MOTION).matches) scene.turn(x * 0.12, -y * 0.03)
      }
      wakeRef.current()
    }
    const onRelease = () => {
      start = null
      delete stage.dataset.held
      sceneRef.current?.turn(0, 0)
      wakeRef.current()
    }
    stage.addEventListener('pointerdown', onDown)
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerup', onRelease)
    stage.addEventListener('pointercancel', onRelease)
    stage.addEventListener('pointerleave', onRelease)
    return () => {
      stage.removeEventListener('pointerdown', onDown)
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerup', onRelease)
      stage.removeEventListener('pointercancel', onRelease)
      stage.removeEventListener('pointerleave', onRelease)
    }
  }, [ready, retrain])

  return (
    <figure className={`machine${ready ? ' machine--ready' : ''}`}>
      <div className="machine__stage">
        <div className="machine__tube" aria-hidden="true">
          <canvas ref={pictureRef} />
        </div>
        <canvas
          ref={stageRef}
          className="machine__model"
          role="img"
          aria-label="A desktop computer from the seventies. On its screen, a small neural network learns to separate two groups of points."
        />
      </div>
      <figcaption className="machine__caption">
        <span>{caption}</span>
        <button type="button" className="machine__retrain" onClick={retrain}>
          {action}
        </button>
      </figcaption>
    </figure>
  )
}
