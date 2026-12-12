import { useEffect, useId, useMemo, useState } from 'react'
import { MAX_GOLD, curveHeight, formatGold, type ScoreDistribution } from '../engine'
import { useReducedMotion } from './hooks'
import { FONT, drop, mix, ring, shadow } from './pixel'
import { beatPercent, standingText } from './verdict'

/** The curve's drawing area: its height, the room above the peak and at the sides for the coin, and the scale under it. */
const H = 56
const TOP = 9
const SIDE = 9
const AXIS = 15
/** Height of the whole card, reserved while the scores load so nothing jumps. */
const CARD_HEIGHT = 110
/** How long the gold takes to pour along the curve to your score. */
const SWEEP_MS = 1100
const TICKS = [500, 1000, 1500, 2000]

/** The curve's small labels, in the typewriter face of the prompts. */
const small = (color: string, size: number) => ({ fontFamily: FONT.elite, fontSize: size, lineHeight: 1, color })


/** The element's width in CSS pixels, kept up to date, so the curve is drawn crisp at its real size. */
function useWidth(el: HTMLElement | null, fallback: number): number {
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(60, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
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
 * Where your gold sits among today's panners: how many scored what, as a smooth line over 0–2,500,
 * most of them around the average and fewer toward either end. The share you beat pours in as molten gold up to your coin, staked on the line; the rest
 * stays dark. A scale runs underneath, with your place marked on it. A card of its own, outlined,
 * filled and labelled in `color` (the tier you reached).
 */
export function ScoreCurve({ dist, gold, animate = true, color = '#ffd34d' }: { dist: ScoreDistribution | null; gold: number; animate?: boolean; color?: string }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const w = useWidth(box, 300)
  const reduced = useReducedMotion()
  const p = useSweep(!!dist, reduced || !animate)
  // React's ids contain characters that aren't safe inside url(#…).
  const id = `curve-${useId().replace(/[^\w-]/g, '')}`

  const scale = useMemo(() => ({ x: (g: number) => SIDE + (Math.max(0, Math.min(MAX_GOLD, g)) / MAX_GOLD) * (w - SIDE * 2), y: (g: number) => (dist ? H - 1 - curveHeight(dist, g) * (H - 1 - TOP) : H) }), [dist, w])
  // Only the coin moves while the gold pours; the line is worked out once.
  const { line, area } = useMemo(() => {
    const steps = Math.max(60, Math.round(w / 2.5))
    const pts = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * MAX_GOLD).map((g) => `${scale.x(g).toFixed(1)},${scale.y(g).toFixed(1)}`)
    const line = `M${pts.join(' L')}`
    return { line, area: `${line} L${scale.x(MAX_GOLD)},${H} L${scale.x(0)},${H} Z` }
  }, [scale, w])

  if (!dist) return <div style={{ height: CARD_HEIGHT }} aria-hidden />

  const { x, y } = scale
  const coinX = x(gold * p), coinY = y(gold * p)
  const done = p >= 1
  const percent = beatPercent(dist, gold)
  const estimate = dist.source === 'mock'
  const youX = Math.max(SIDE + 8, Math.min(w - SIDE - 8, coinX))

  return (
    <figure
      role="img"
      aria-label={`${standingText(dist, gold)}. Today's average is ${formatGold(Math.round(dist.mean / 10) * 10)} gold; you have ${formatGold(gold)}.${estimate ? ' Estimated.' : ''}`}
      style={{ margin: 0, height: CARD_HEIGHT, boxSizing: 'border-box', padding: '8px 10px 4px', display: 'flex', flexDirection: 'column', gap: 4, background: 'var(--ink, #2a1a14)', boxShadow: shadow(ring(2, color), drop()) }}
    >
      <div aria-hidden style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, height: 18 }}>
        <span style={{ ...small(color, 13), whiteSpace: 'nowrap' }}>
          Today's panners {w >= 320 && <span style={{ color: '#b39a72' }}>· avg {formatGold(Math.round(dist.mean / 10) * 10)}</span>}
        </span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 5, whiteSpace: 'nowrap' }}>
          {percent !== null && <span style={small('#c9b48c', 12)}>Better than</span>}
          <span style={{ fontFamily: FONT.rye, fontSize: 18, lineHeight: 1, color, textShadow: '1px 1px 0 #3a1a1e' }}>{percent === null ? 'Top score' : `${percent}%`}</span>
          {estimate && <span style={small('#a08a68', 11)}>est.</span>}
        </span>
      </div>

      <div ref={setBox} aria-hidden style={{ position: 'relative', height: H + AXIS }}>
        <svg width={w} height={H + AXIS} viewBox={`0 0 ${w} ${H + AXIS}`} style={{ display: 'block', overflow: 'visible' }}>
          <defs>
            <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={mix(color, '#ffffff', 0.45)} />
              <stop offset="0.5" stopColor={color} />
              <stop offset="1" stopColor={mix(color, '#2a1408', 0.45)} stopOpacity="0.75" />
            </linearGradient>
            <linearGradient id={`${id}-rest`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#8a5a2a" stopOpacity="0.75" />
              <stop offset="1" stopColor="#5e3a1a" stopOpacity="0.15" />
            </linearGradient>
            <radialGradient id={`${id}-coin`} cx="0.35" cy="0.3" r="0.8">
              <stop offset="0" stopColor={mix(color, '#ffffff', 0.75)} />
              <stop offset="0.5" stopColor={color} />
              <stop offset="1" stopColor={mix(color, '#2a1408', 0.35)} />
            </radialGradient>
            <clipPath id={`${id}-beat`}>
              <rect x={0} y={0} width={coinX} height={H} />
            </clipPath>
          </defs>

          {TICKS.map((g) => (
            <line key={g} x1={x(g)} x2={x(g)} y1={TOP} y2={H - 1} stroke="#7a4c22" strokeWidth={1} opacity={0.22} />
          ))}

          {/* Everyone. */}
          <path d={area} fill={`url(#${id}-rest)`} />
          <path d={line} fill="none" stroke="#c08a4a" strokeWidth={1.4} strokeLinejoin="round" opacity={0.9} />

          {/* Those you beat: molten gold, with a bright rim. */}
          <g clipPath={`url(#${id}-beat)`}>
            <path d={area} fill={`url(#${id}-gold)`} />
            <path d={line} fill="none" stroke={mix(color, '#ffffff', 0.7)} strokeWidth={1.8} strokeLinejoin="round" />
          </g>

          {/* The day's average. */}
          <line x1={x(dist.mean)} x2={x(dist.mean)} y1={y(dist.mean) + 3} y2={H - 1} stroke={coinX > x(dist.mean) ? '#7a4c22' : '#c9a46a'} strokeWidth={1} strokeDasharray="1.5 2.5" opacity={0.9} />

          {/* The scale. */}
          <line x1={x(0)} x2={x(MAX_GOLD)} y1={H - 0.5} y2={H - 0.5} stroke="#7a4c22" strokeWidth={1} />
          {[0, ...TICKS, MAX_GOLD].map((g) => (
            <g key={g}>
              <line x1={x(g)} x2={x(g)} y1={H} y2={H + 3.5} stroke="#b39a72" strokeWidth={1} opacity={0.7} />
              {Math.abs(x(g) - youX) > 22 && (
                <text x={g === 0 ? x(g) - 3 : g === MAX_GOLD ? x(g) + 3 : x(g)} y={H + 13} textAnchor={g === 0 ? 'start' : g === MAX_GOLD ? 'end' : 'middle'} style={{ fontFamily: FONT.elite, fontSize: 10 }} fill="#b39a72">
                  {formatGold(g)}
                </text>
              )}
            </g>
          ))}

          {/* Your claim: a stake down to the scale and a gold coin on the line. */}
          <line x1={coinX} x2={coinX} y1={Math.min(coinY, H - 8)} y2={H + 3} stroke="#fbe8c0" strokeWidth={1.5} />
          <circle cx={coinX} cy={Math.min(coinY, H - 6)} r={5.5} fill={`url(#${id}-coin)`} stroke="#3a1a1e" strokeWidth={1.5} />
          <circle cx={coinX} cy={Math.min(coinY, H - 6)} r={2.6} fill="none" stroke={mix(color, '#2a1408', 0.35)} strokeWidth={1} opacity={0.9} />
          <text x={youX} y={H + 13} textAnchor="middle" style={{ fontFamily: FONT.elite, fontSize: 11, opacity: done ? 1 : 0, transition: 'opacity 240ms ease-out' }} fill={color}>
            YOU
          </text>
        </svg>
        {/* The glint, in its own little picture so its twinkle runs on the compositor. */}
        {done && (
          <svg className="curve-glint" width={9} height={9} viewBox="-4.5 -4.5 9 9" style={{ position: 'absolute', left: coinX + 6 - 4.5, top: Math.min(coinY, H - 6) - 9 + 4.2 - 4.5, overflow: 'visible', pointerEvents: 'none' }}>
            <path d="M0,-4.2 l1.2,3 3,1.2 -3,1.2 -1.2,3 -1.2,-3 -3,-1.2 3,-1.2 Z" fill="#fffbe6" />
          </svg>
        )}
      </div>
    </figure>
  )
}
