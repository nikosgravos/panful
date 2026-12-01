import { useId } from 'react'
import { MAX_GOLD, curveHeight, formatGold, type ScoreDistribution } from '../engine'
import { label } from './pixel'
import { standingText } from './verdict'

const W = 300
const H = 40
/** Height of the whole figure (curve and caption), reserved while the scores load. */
const SCORE_CURVE_HEIGHT = 57

/**
 * Where your gold sits among today's panners: a bell curve over 0–2,500 that peaks at the day's
 * mean, filled gold up to your score. Kept to one short strip so it fits a phone's result card.
 */
export function ScoreCurve({ dist, gold }: { dist: ScoreDistribution | null; gold: number }) {
  // React's ids contain characters that aren't safe inside url(#…).
  const clip = `curve-${useId().replace(/[^\w-]/g, '')}`
  if (!dist) return <div style={{ height: SCORE_CURVE_HEIGHT }} aria-hidden />
  const x = (g: number) => (Math.max(0, Math.min(MAX_GOLD, g)) / MAX_GOLD) * W
  const y = (g: number) => H - 1 - curveHeight(dist, g) * (H - 5)
  const pts = Array.from({ length: 61 }, (_, i) => (i / 60) * MAX_GOLD).map((g) => `${x(g).toFixed(1)},${y(g).toFixed(1)}`)
  const line = `M${pts.join(' L')}`
  const area = `${line} L${W},${H} L0,${H} Z`
  const you = x(gold)
  const youPct = (you / W) * 100
  const standing = standingText(dist, gold)
  const estimate = dist.source === 'mock'

  return (
    <figure role="img" aria-label={`${standing}. Today's average is ${formatGold(dist.mean)} gold; you have ${formatGold(gold)}.${estimate ? ' Estimated.' : ''}`} style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 3, height: SCORE_CURVE_HEIGHT, boxSizing: 'border-box' }}>
      <div style={{ position: 'relative', height: H }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={H} aria-hidden style={{ display: 'block' }}>
          <defs>
            <clipPath id={clip}>
              <rect x={0} y={0} width={you} height={H} />
            </clipPath>
          </defs>
          <path d={area} fill="#4a2e1a" />
          <path d={area} fill="#f2b325" clipPath={`url(#${clip})`} />
          <path d={line} fill="none" stroke="#c9a46a" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          <line x1={x(dist.mean)} x2={x(dist.mean)} y1={y(dist.mean)} y2={H} stroke="#1a0f0b" strokeWidth={1} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
          <line x1={you} x2={you} y1={0} y2={H} stroke="#fbe8c0" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </svg>
        <span aria-hidden style={{ ...label('#1a0f0b', 9), position: 'absolute', top: 0, left: `${Math.max(6, Math.min(94, youPct))}%`, transform: 'translateX(-50%)', padding: '0 3px', background: '#fbe8c0', fontWeight: 600, letterSpacing: 1 }}>
          You
        </span>
      </div>
      <div aria-hidden style={{ display: 'flex', justifyContent: 'space-between', gap: 8, ...label('#a8916c', 10), letterSpacing: 1 }}>
        <span>Avg {formatGold(Math.round(dist.mean / 10) * 10)}</span>
        <span style={{ color: '#ffd34d', fontWeight: 600 }}>
          {standing}
          {estimate && <span style={{ color: '#8a7458', fontWeight: 500 }}> · est.</span>}
        </span>
      </div>
    </figure>
  )
}
