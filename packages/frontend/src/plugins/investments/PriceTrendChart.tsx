import { useState } from 'react'
import type { PricePoint } from '../news/OtherNews/types'

type Range = 'month' | 'quarter'

const RANGE_DAYS: Record<Range, number> = { month: 30, quarter: 90 }

const CHART_WIDTH = 220
const CHART_HEIGHT = 48

function sliceRange(points: PricePoint[], range: Range): PricePoint[] {
  const cutoff = Date.now() - RANGE_DAYS[range] * 24 * 60 * 60 * 1000
  return points.filter((p) => new Date(p.date).getTime() >= cutoff)
}

function buildPath(points: PricePoint[]): string {
  if (points.length === 0) return ''
  const closes = points.map((p) => p.close)
  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const span = max - min || 1

  return points
    .map((p, i) => {
      const x = (i / Math.max(points.length - 1, 1)) * CHART_WIDTH
      const y = CHART_HEIGHT - ((p.close - min) / span) * CHART_HEIGHT
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

const containerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.4rem',
}

const toggleRowStyle: React.CSSProperties = {
  display: 'flex',
  gap: '0.35rem',
}

function toggleButtonStyle(active: boolean): React.CSSProperties {
  return {
    padding: '0.2rem 0.5rem',
    background: active ? 'var(--bg-sidebar-active)' : 'transparent',
    border: '1px solid var(--border-default)',
    borderRadius: '4px',
    color: active ? 'var(--accent)' : 'var(--text-secondary)',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.6rem',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    cursor: 'pointer',
  }
}

const changeLabelStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: '0.65rem',
}

const emptyStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: '0.62rem',
  color: 'var(--text-muted)',
}

export function PriceTrendChart({ priceHistory }: { priceHistory: PricePoint[] }) {
  const [range, setRange] = useState<Range>('month')

  const points = sliceRange(priceHistory, range)

  if (points.length < 2) {
    return <div style={emptyStyle}>No price data yet</div>
  }

  const first = points[0].close
  const last = points[points.length - 1].close
  const changePct = ((last - first) / first) * 100
  const changeColor = changePct >= 0 ? 'var(--accent)' : '#d9534f'

  return (
    <div style={containerStyle}>
      <div style={toggleRowStyle}>
        <button style={toggleButtonStyle(range === 'month')} onClick={() => setRange('month')}>
          1M
        </button>
        <button style={toggleButtonStyle(range === 'quarter')} onClick={() => setRange('quarter')}>
          3M
        </button>
        <span style={{ ...changeLabelStyle, color: changeColor, marginLeft: 'auto' }}>
          {changePct >= 0 ? '+' : ''}
          {changePct.toFixed(1)}%
        </span>
      </div>
      <svg width={CHART_WIDTH} height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
        <path d={buildPath(points)} fill="none" stroke={changeColor} strokeWidth={1.5} />
      </svg>
    </div>
  )
}
