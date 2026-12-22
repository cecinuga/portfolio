import { useEffect, useState, type RefObject } from 'react'

/**
 * Browsers may take the GPU away from a page, for example while a phone sleeps,
 * and give it back later. This says whether a canvas has it, so that the effect
 * that builds its scene can depend on it, and build the scene again.
 */
export function useGpu(canvasRef: RefObject<HTMLCanvasElement | null>): boolean {
  const [available, setAvailable] = useState(true)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onLost = (event: Event) => {
      event.preventDefault() // Asks to get it back.
      setAvailable(false)
    }
    const onRestored = () => setAvailable(true)
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
    }
  }, [canvasRef])
  return available
}
