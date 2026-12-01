import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { MAX_GOLD, curveHeight, formatGold, type ScoreDistribution } from '../engine'
import { useReducedMotion } from './hooks'
import { FONT, inset, label } from './pixel'
import { beatPercent, standingText } from './verdict'

/** The curve's drawing area: its height, the room left above the peak and at the sides for the coin. */
const H = 40
const TOP = 8
const SIDE = 8
/** Height of the whole card, reserved while the scores load so nothing jumps. */
const CARD_HEIGHT = 76
/** How long the gold takes to pour along the curve to your score. */
const SWEEP_MS = 1100

/** The element's width in CSS pixels, kept up to date, so the curve is drawn crisp at its real size. */
function useWidth(ref: RefObject<HTMLElement | null>, fallback: number): number {
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(60, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return width
}

/** 0 → 1 over SWEEP_MS once `start` is true, easing out; 1 at once with reduced motion or `instant`. */
function useSweep(start: boolean, instant: boolean): number {
  const [p, setP] = useState(0)
  useEffect(() => {
    if (!start || instant) return
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / SWEEP_MS)
      setP(1 - (1 - k) ** 3)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [start, instant])
  return instant ? 1 : p
}

/**
 * Where your gold sits among today's panners, in the game's style: a dark inset card (like the
 * vein's) holding a bell curve over 0–2,500 that peaks at the day's mean. The share you beat pours
 * in as molten gold up to your coin, staked on the curve; the rest stays dark, hatched walnut. Big
 * number top right, the day's average top left. About 76px tall, any width.
 */
export function ScoreCurve({ dist, gold, animate = true }: { dist: ScoreDistribution | null; gold: number; animate?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const w = useWidth(box, 300)
  const reduced = useReducedMotion()
  const p = useSweep(!!dist, reduced || !animate)
  // React's ids contain characters that aren't safe inside url(#…).
  const id = `curve-${useId().replace(/[^\w-]/g, '')}`

  if (!dist) return <div style={{ height: CARD_HEIGHT }} aria-hidden />

  const x = (g: number) => SIDE + (Math.max(0, Math.min(MAX_GOLD, g)) / MAX_GOLD) * (w - SIDE * 2)
  const y = (g: number) => H - 1 - curveHeight(dist, g) * (H - 1 - TOP)
  const steps = Math.max(30, Math.round(w / 4))
  const pts = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * MAX_GOLD).map((g) => `${x(g).toFixed(1)},${y(g).toFixed(1)}`)
  const line = `M${pts.join(' L')}`
  const area = `${line} L${x(MAX_GOLD)},${H} L${x(0)},${H} Z`

  const now = gold * p // the coin's place as it slides along the curve
  const coinX = x(now)
  const coinY = y(now)
  const done = p >= 1
  const tagLeft = coinX > w - 44
  const percent = beatPercent(dist, gold)
  const estimate = dist.source === 'mock'

  return (
    <figure
      role="img"
      aria-label={`${standingText(dist, gold)}. Today's average is ${formatGold(dist.mean)} gold; you have ${formatGold(gold)}.${estimate ? ' Estimated.' : ''}`}
      style={{ margin: 0, height: CARD_HEIGHT, boxSizing: 'border-box', padding: '7px 10px 6px', display: 'flex', flexDirection: 'column', gap: 4, background: '#1a0f0b', boxShadow: inset(2, '#7a4c22') }}
    >
      <div aria-hidden style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, height: 18 }}>
        <span style={{ ...label('#ffd34d', 10), whiteSpace: 'nowrap' }}>
          Today's panners <span style={{ color: '#8a7458' }}>· avg {formatGold(Math.round(dist.mean / 10) * 10)}</span>
        </span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 5, whiteSpace: 'nowrap' }}>
          {percent !== null && <span style={label('#c9b48c', 10)}>Beat</span>}
          <span style={{ fontFamily: FONT.rye, fontSize: 18, lineHeight: 1, color: '#ffd34d', textShadow: '1px 1px 0 #3a1a1e' }}>{percent === null ? 'Top score' : `${percent}%`}</span>
          {estimate && <span style={label('#6e5a40', 9)}>est.</span>}
        </span>
      </div>

      <div ref={box} aria-hidden style={{ position: 'relative', height: H }}>
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} style={{ display: 'block', overflow: 'visible' }}>
          <defs>
            <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe98a" />
              <stop offset="0.45" stopColor="#f2b325" />
              <stop offset="1" stopColor="#b8650a" />
            </linearGradient>
            <linearGradient id={`${id}-rest`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5e3a1a" />
              <stop offset="1" stopColor="#2e1c10" />
            </linearGradient>
            <pattern id={`${id}-hatch`} width="5" height="5" patternUnits="userSpaceOnUse">
              <path d="M-1,1 l2,-2 M0,5 l5,-5 M4,6 l2,-2" stroke="#7a4c22" strokeWidth="1" opacity="0.55" />
            </pattern>
            <radialGradient id={`${id}-coin`} cx="0.35" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#fff6c8" />
              <stop offset="0.5" stopColor="#f2b325" />
              <stop offset="1" stopColor="#c97a0e" />
            </radialGradient>
            <clipPath id={`${id}-beat`}>
              <rect x={0} y={0} width={coinX} height={H} />
            </clipPath>
          </defs>

          {/* Everyone: dark walnut with a fine hatch. */}
          <path d={area} fill={`url(#${id}-rest)`} />
          <path d={area} fill={`url(#${id}-hatch)`} />
          <path d={line} fill="none" stroke="#a8743c" strokeWidth={1.25} strokeLinejoin="round" opacity={0.85} />

          {/* Those you beat: molten gold, with a bright rim. */}
          <g clipPath={`url(#${id}-beat)`}>
            <path d={area} fill={`url(#${id}-gold)`} />
            <path d={line} fill="none" stroke="#fff1b8" strokeWidth={1.75} strokeLinejoin="round" />
          </g>

          {/* The day's mean: the peak, marked down to the ground. */}
          <line x1={x(dist.mean)} x2={x(dist.mean)} y1={y(dist.mean) + 3} y2={H - 1} stroke={coinX > x(dist.mean) ? '#7a4c22' : '#c9a46a'} strokeWidth={1} strokeDasharray="1.5 2.5" opacity={0.9} />
          <line x1={x(0)} x2={x(MAX_GOLD)} y1={H - 0.5} y2={H - 0.5} stroke="#5e3a1a" strokeWidth={1} />

          {/* Your claim: a stake down to the ground and a gold coin on the curve. */}
          <line x1={coinX} x2={coinX} y1={coinY} y2={H} stroke="#fbe8c0" strokeWidth={1.5} opacity={0.9} />
          <circle cx={coinX} cy={coinY} r={5.5} fill={`url(#${id}-coin)`} stroke="#3a1a1e" strokeWidth={1.5} />
          <circle cx={coinX} cy={coinY} r={2.6} fill="none" stroke="#c97a0e" strokeWidth={1} opacity={0.9} />
          {done && <path className="curve-glint" d={`M${coinX + 6},${coinY - 9} l1.2,3 3,1.2 -3,1.2 -1.2,3 -1.2,-3 -3,-1.2 3,-1.2 Z`} fill="#fffbe6" />}

          {/* The tag, beside the coin (left of it near the right edge). */}
          <g style={{ opacity: done ? 1 : 0, transition: 'opacity 240ms ease-out' }} transform={`translate(${tagLeft ? coinX - 36 : coinX + 9}, ${Math.max(0, Math.min(H - 12, coinY - 6))})`}>
            <rect width={27} height={12} fill="#fbe8c0" />
            <text x={13.5} y={9} textAnchor="middle" style={{ fontFamily: FONT.ui, fontSize: 8.5, fontWeight: 600, letterSpacing: 1 }} fill="#1a0f0b">
              YOU
            </text>
          </g>
        </svg>
      </div>
    </figure>
  )
}
