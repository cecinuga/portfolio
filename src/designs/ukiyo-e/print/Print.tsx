import { useEffect, useRef, useState } from 'react'
import { Cutouts } from './Cutouts'
import { isDrawn, loadScene } from './drawings'
import { SCENES, type SceneName } from './scenes'
import { useCamera } from './useCamera'

/** True once the drawings of a scene are here. */
function useScene(name: SceneName): boolean {
  const [, redraw] = useState(0)
  const drawn = isDrawn(name)
  useEffect(() => {
    if (drawn) return
    let cancelled = false
    // Decoration: if the drawings fail to load, the sky stays empty.
    loadScene(name).then(() => !cancelled && redraw((n) => n + 1), () => {})
    return () => {
      cancelled = true
    }
  }, [name, drawn])
  return drawn
}

interface PrintProps {
  name: SceneName
}

/**
 * A landscape built like a tatebanko, the Edo paper theatre: flat cut-outs
 * standing at different depths behind the page. Fills its positioned parent,
 * under the text, and is hidden from assistive technology.
 */
export function Print({ name }: PrintProps) {
  const stage = useRef<HTMLDivElement>(null)
  const camera = useRef<HTMLDivElement>(null)
  useCamera(stage, camera)
  const drawn = useScene(name)

  const { planes, kanji } = SCENES[name]
  return (
    <>
      <div className={`print print--${name}`} aria-hidden="true" ref={stage}>
        <div className="print__sky" />
        <div className="print__stage">
          <div className="print__camera" ref={camera}>
            {drawn && <Cutouts planes={planes} />}
          </div>
        </div>
      </div>
      {kanji && (
        <div className="cartouche" aria-hidden="true" lang="ja">
          <span className="cartouche__slip">{kanji}</span>
          <span className="cartouche__seal">m</span>
        </div>
      )}
    </>
  )
}
