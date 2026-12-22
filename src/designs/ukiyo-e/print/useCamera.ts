import { useEffect, type RefObject } from 'react'

/** Furthest tilt in degrees: sideways and up/down with the pointer, down with the scroll. */
const TILT = { pointerX: 7, pointerY: 1.6, scroll: 5 }

/** Share of the remaining distance covered per frame. */
const EASE = 0.07

/**
 * Tilts the paper stage a few degrees with the pointer and the scroll, so its
 * planes slide past each other. Stops while the stage is off screen (which also
 * pauses its cut-outs) and holds still under reduced motion.
 */
export function useCamera(
  stage: RefObject<HTMLElement | null>,
  camera: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const stageEl = stage.current
    const cameraEl = camera.current
    if (!stageEl || !cameraEl) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pointer = { x: 0, y: 0 }
    const target = { x: 0, y: 0 }
    const tilt = { x: 0, y: 0 }
    let frame = 0
    let visible = false

    const apply = () => {
      cameraEl.style.setProperty('--ry', `${tilt.x.toFixed(3)}deg`)
      cameraEl.style.setProperty('--rx', `${tilt.y.toFixed(3)}deg`)
    }

    const step = () => {
      tilt.x += (target.x - tilt.x) * EASE
      tilt.y += (target.y - tilt.y) * EASE
      apply()
      const distance = Math.abs(target.x - tilt.x) + Math.abs(target.y - tilt.y)
      frame = distance > 0.01 ? requestAnimationFrame(step) : 0
    }

    const aim = () => {
      if (!visible || reducedMotion.matches) return
      const { top, height } = stageEl.getBoundingClientRect()
      const scrolled = Math.min(1, Math.max(0, -top / (height || 1)))
      target.x = pointer.x * TILT.pointerX
      target.y = -pointer.y * TILT.pointerY - scrolled * TILT.scroll
      if (!frame) frame = requestAnimationFrame(step)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1
      aim()
    }

    const onMotionPreference = () => {
      if (!reducedMotion.matches) return aim()
      cancelAnimationFrame(frame)
      frame = 0
      tilt.x = tilt.y = 0
      apply()
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      stageEl.classList.toggle('print--asleep', !visible)
      aim()
    })

    observer.observe(stageEl)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('scroll', aim, { passive: true })
    reducedMotion.addEventListener('change', onMotionPreference)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('scroll', aim)
      reducedMotion.removeEventListener('change', onMotionPreference)
    }
  }, [stage, camera])
}
