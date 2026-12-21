import { lazy, Suspense, useRef } from 'react'
import { SCENES, type SceneName } from './print/scenes'
import { useCamera } from './print/useCamera'

/**
 * The drawings are a separate chunk of about 200 KB: the text and the sky show
 * first. They are decoration, so if the chunk fails to load the sky stays empty.
 */
const Cutouts = lazy(() =>
  import('./print/Cutouts').catch(() => ({ default: () => [] })),
)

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

  const { planes, kanji } = SCENES[name]
  return (
    <>
      <div className={`print print--${name}`} aria-hidden="true" ref={stage}>
        <div className="print__sky" />
        <div className="print__stage">
          <div className="print__camera" ref={camera}>
            <Suspense fallback={null}>
              <Cutouts planes={planes} />
            </Suspense>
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
