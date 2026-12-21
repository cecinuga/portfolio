import { useId } from 'react'

/** ASCII codes as eight-channel paper tape: true where a hole is punched. */
export function punch(text: string): boolean[][] {
  const ascii = text
    .normalize('NFKD')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7e]/g, '')
  return Array.from(ascii, (character) => {
    const code = character.charCodeAt(0)
    return Array.from({ length: 8 }, (_, bit) => ((code >> (7 - bit)) & 1) === 1)
  })
}

const PITCH = 11
/** Data channels leave a gap after the fifth for the small sprocket holes. */
const channel = (bit: number) => (bit < 5 ? bit : bit + 1) * PITCH + PITCH

interface PunchedProps {
  /** The text the holes spell, in ASCII, most significant bit first. */
  text: string
}

/** Vertical tape beside a timeline entry. The text repeats to fill the height. */
export function PunchedTape({ text }: PunchedProps) {
  const id = useId()
  const rows = punch(`${text}  `)
  return (
    <svg className="punched-tape" aria-hidden="true">
      <defs>
        <pattern id={id} width={PITCH * 10} height={rows.length * PITCH} patternUnits="userSpaceOnUse">
          {rows.map((bits, row) => {
            const y = row * PITCH + PITCH / 2
            return (
              <g key={row}>
                <circle className="punched__hole" cx={channel(4) + PITCH} cy={y} r={1.6} />
                {bits.map(
                  (hole, bit) =>
                    hole && <circle key={bit} className="punched__hole" cx={channel(bit)} cy={y} r={3.6} />,
                )}
              </g>
            )
          })}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

/** Horizontal punched strip, one column per character. */
export function PunchedStrip({ text }: PunchedProps) {
  const columns = punch(text)
  const width = columns.length * PITCH + PITCH
  return (
    <svg className="punched-strip" viewBox={`0 0 ${width} ${PITCH * 10}`} preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      {columns.map((bits, column) => {
        const x = column * PITCH + PITCH
        return (
          <g key={column}>
            <circle className="punched__hole" cx={x} cy={channel(4) + PITCH} r={1.6} />
            {bits.map(
              (hole, bit) =>
                hole && <circle key={bit} className="punched__hole" cx={x} cy={channel(bit)} r={3.6} />,
            )}
          </g>
        )
      })}
    </svg>
  )
}
