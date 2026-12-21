import type { CSSProperties } from 'react'
import { ART, type Drawing } from './art'
import type { Plane } from './scenes'

type CssVars = CSSProperties & Record<`--${string}`, string | number | undefined>

/** Size, place and timing of a cut-out, read by the `.cut` rules. */
function cutStyle(plane: Plane, drawing: Drawing): CssVars {
  const timing: CssVars = {
    '--b': plane.b,
    '--t': plane.t === undefined ? undefined : `${plane.t}s`,
    '--d': plane.d === undefined ? undefined : `${plane.d}s`,
  }
  if (plane.strip) return { ...timing, '--h': plane.h ?? drawing.height }
  return {
    ...timing,
    '--w': plane.w,
    '--h': (plane.w * drawing.height) / drawing.width,
    '--x': plane.x,
    '--mx': plane.mx,
    '--dx': plane.dx,
    '--mdx': plane.mdx,
  }
}

function cutClass(plane: Plane): string {
  const classes = ['cut', plane.strip ? 'cut--strip' : 'cut--prop']
  if (plane.m) classes.push(`cut--${plane.m}`)
  if (!plane.strip && plane.right) classes.push('cut--right')
  if (!plane.strip && plane.wide) classes.push('cut--wide')
  return classes.join(' ')
}

/** The drawn planes of a print. Loaded on its own because it carries the drawings. */
export default function Cutouts({ planes }: { planes: Plane[] }) {
  return planes.map((plane, index) => {
    const drawing: Drawing = ART[plane.art]
    const line =
      !plane.strip && plane.line ? `<path class="kite-line" d="${plane.line}"/>` : ''
    return (
      <div key={index} className="plane" style={{ '--z': plane.z } as CssVars}>
        <div className={cutClass(plane)} style={cutStyle(plane, drawing)}>
          <svg
            viewBox={`${drawing.left ?? 0} 0 ${drawing.width} ${drawing.height}`}
            preserveAspectRatio={plane.strip ? 'xMidYMin slice' : 'xMidYMax meet'}
            dangerouslySetInnerHTML={{ __html: line + drawing.shapes }}
          />
        </div>
      </div>
    )
  })
}
