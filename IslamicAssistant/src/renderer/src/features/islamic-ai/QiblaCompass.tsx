/**
 * 🕌 Qibla Compass — SVG compass pointing to the Kaaba
 * Uses the live bearing from islamicAIStore.prayerTimes.qiblaDirection
 */

import { useIslamicAIStore } from './islamicAIStore'

interface QiblaCompassProps {
  size?: number
}

export function QiblaCompass({ size = 120 }: QiblaCompassProps) {
  const { prayerTimes } = useIslamicAIStore()
  const bearing = prayerTimes?.qiblaDirection ?? null
  const city    = prayerTimes?.city ?? ''

  if (bearing === null || bearing === 0) return null

  const cx = size / 2
  const cy = size / 2
  const r  = size / 2 - 6

  // Cardinal labels
  const cardinals = [
    { label: 'N', angle: 0   },
    { label: 'E', angle: 90  },
    { label: 'S', angle: 180 },
    { label: 'W', angle: 270 },
  ]

  // Needle tip & tail positions
  const toXY = (angleDeg: number, radius: number) => {
    const rad = (angleDeg - 90) * (Math.PI / 180)
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) }
  }

  const needleTip  = toXY(bearing, r - 8)
  const needleTail = toXY(bearing + 180, r * 0.4)
  const needleL    = toXY(bearing + 90, 6)
  const needleR    = toXY(bearing - 90, 6)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Outer ring */}
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth={1.5} />

        {/* Tick marks */}
        {Array.from({ length: 36 }).map((_, i) => {
          const a  = i * 10
          const isMajor = a % 90 === 0
          const inner = toXY(a, r - (isMajor ? 8 : 4))
          const outer = toXY(a, r - 1)
          return (
            <line key={i}
              x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y}
              stroke="var(--border)" strokeWidth={isMajor ? 1.5 : 0.8}
            />
          )
        })}

        {/* Cardinal letters */}
        {cardinals.map(c => {
          const pos = toXY(c.angle, r - 16)
          return (
            <text key={c.label} x={pos.x} y={pos.y + 4}
              textAnchor="middle" fontSize={9} fontWeight={700}
              fill={c.label === 'N' ? 'var(--error)' : 'var(--text-secondary)'}
              fontFamily="inherit"
            >
              {c.label}
            </text>
          )
        })}

        {/* Qibla needle — gold arrow */}
        <polygon
          points={`${needleTip.x},${needleTip.y} ${needleL.x},${needleL.y} ${needleTail.x},${needleTail.y} ${needleR.x},${needleR.y}`}
          fill="var(--islamic-gold)"
          opacity={0.9}
        />

        {/* Kaaba icon at tip */}
        <text x={needleTip.x} y={needleTip.y - 10}
          textAnchor="middle" fontSize={10}
        >🕋</text>

        {/* Centre dot */}
        <circle cx={cx} cy={cy} r={4} fill="var(--islamic-gold)" />
        <circle cx={cx} cy={cy} r={2} fill="var(--bg-primary)" />
      </svg>

      <div style={{ fontSize: 11, color: 'var(--text-secondary)', textAlign: 'center', lineHeight: 1.5 }}>
        <strong style={{ color: 'var(--islamic-gold)' }}>{bearing}°</strong>
        {city && city !== 'Current Location' ? ` from ${city}` : ' from your location'}
      </div>
    </div>
  )
}
