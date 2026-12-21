interface RibbonProps {
  /** `frame` turns once around the machine; `turn` is the U of the page headers. */
  variant: 'frame' | 'turn'
}

const BANDS = ['mustard', 'sea', 'petrol']

/** The three-band supergraphic. It always runs off the right edge of the page. */
export function Ribbon({ variant }: RibbonProps) {
  const frame = variant === 'frame'
  return (
    <svg
      className={`ribbon ribbon--${variant}`}
      viewBox={frame ? undefined : '0 0 420 208'}
      preserveAspectRatio="xMaxYMid meet"
      aria-hidden="true"
    >
      {BANDS.map((band, i) => {
        const step = i * (frame ? 40 : 28)
        const radius = frame ? 190 - step : 90 - step
        const path = frame
          ? `M2400 ${28 + step}H${218}A${radius} ${radius} 0 0 0 ${28 + step} 218V2400`
          : `M2400 ${104 - radius}H150a${radius} ${radius} 0 0 0 0 ${radius * 2}H2400`
        return <path key={band} className={`ribbon__band ribbon__band--${band}`} d={path} />
      })}
    </svg>
  )
}
