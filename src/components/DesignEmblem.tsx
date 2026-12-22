import type { ReactNode } from 'react'
import type { DesignId } from '../config'

/**
 * A stamp-sized picture of each design. The colours are fixed: a picture of a
 * design has to look the same from inside the other two.
 */
const EMBLEMS: Record<DesignId, ReactNode> = {
  cyberpunk: (
    <>
      <path fill="#1d5561" d="M0 0h32v32H0z" />
      <path fill="#0f3b44" d="M0 0h32v12H0z" />
      <path fill="#091a20" d="M2 12h7v20H2zM12 5h8v27h-8zM23 15h7v17h-7z" />
      <path fill="#74e6ec" d="M4 15h3v2H4zM25 18h3v2h-3zM14 14h2v2h-2z" />
      <path fill="#f7e733" d="M12 5h8v3h-8zM17 11h2v2h-2zM4 20h3v2H4zM14 19h2v2h-2zM25 23h3v2h-3z" />
      <path fill="none" stroke="#ff4d66" strokeWidth="2" d="m0 24 9 2 8 3 15 1" />
    </>
  ),
  'ukiyo-e': (
    <>
      <path fill="#eceee2" d="M0 0h32v32H0z" />
      <circle cx="21" cy="11" r="6.5" fill="#cf3a27" />
      <path
        fill="#1f4a80"
        d="M0 32V15c3-6 9-8 14-5 3 2 4 5 2 7-1-2-4-3-6-1-2 3 1 8 7 8 6 1 9-3 15-3v11z"
      />
      <path
        fill="none"
        stroke="#fbfaf3"
        strokeWidth="1.8"
        strokeLinecap="round"
        d="M2 15c3-4 8-5 11-3M3 22c3 5 8 7 14 6M20 28c4 0 7-2 11-2"
      />
    </>
  ),
  retro: (
    <>
      <path fill="#cfe0da" d="M0 0h32v32H0z" />
      <rect x="3" y="5" width="26" height="23" rx="5" fill="#1c5a5e" />
      <rect x="7" y="8" width="18" height="8" rx="2.5" fill="#0b1f1d" />
      <path fill="none" stroke="#84e8be" strokeWidth="1.6" d="m9 13 4-2 4 2 6-3" />
      <path
        stroke="#fdfcf6"
        strokeWidth="4"
        strokeLinecap="round"
        d="M9 22h.01M15 22h.01"
      />
      <path stroke="#d4301f" strokeWidth="5" strokeLinecap="round" d="M21.5 22h1.5" />
    </>
  ),
}

export function DesignEmblem({ design }: { design: DesignId }) {
  return (
    <svg className="design-emblem" viewBox="0 0 32 32" aria-hidden="true">
      {EMBLEMS[design]}
    </svg>
  )
}
