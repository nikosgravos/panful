import { useEffect, useRef, useState, type ReactNode } from 'react'
import { darkButton, goldButton } from './pixel'
import { markTutorialSeen } from './tutorialSeen'

// How to play, in four pictures: name an answer, it washes through five hidden rules, use what each
// pan shows you, strike gold. Each picture plays a short animation once (tap it to play it again).
// It opens by itself the first time someone taps Pan, and from "Picture guide" on the title.
// Swipe, tap the dots, or use the arrow keys to move between pictures.

export interface TutorialProps {
  /** The label on the last step's button ("Start panning" when it opened from Pan). */
  doneLabel: string
  onDone: () => void
  onClose: () => void
}

interface Step {
  title: string
  text: ReactNode
  art: () => ReactNode
}

const STEPS: Step[] = [
  { title: 'Name an answer', text: 'Type anything that fits the prompt and tap Pan.', art: () => <TypeArt /> },
  {
    title: 'Five hidden rules',
    text: 'Your answer washes through five rings, each a secret rule. It stops at the first rule it breaks.',
    art: () => <SieveArt />,
  },
  { title: 'Use what you learn', text: 'Every rule you reach stays shown. Aim your next pan at them. You get 6 pans, 45 seconds each: run out and the prompt ends.', art: () => <LearnArt /> },
  { title: 'Strike gold', text: 'Pass all five rules to hit the vein. The fewer pans, the more gold.', art: () => <GoldArt /> },
]

export function Tutorial({ doneLabel, onDone, onClose }: TutorialProps) {
  const [step, setStep] = useState(0)
  const [replay, setReplay] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const go = (to: number) => setStep(Math.max(0, Math.min(STEPS.length - 1, to)))
  const last = step === STEPS.length - 1
  const { title, text, art } = STEPS[step]

  useEffect(() => {
    markTutorialSeen()
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setStep((s) => Math.min(STEPS.length - 1, s + 1))
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="tut-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        className="tut"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tut-title"
        tabIndex={-1}
        onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={(e) => {
          const from = swipe.current
          swipe.current = null
          if (!from) return
          const dx = e.clientX - from.x, dy = e.clientY - from.y
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(step + (dx < 0 ? 1 : -1))
        }}
      >
        <button type="button" className="tut-close" onClick={onClose} aria-label="Close how to play">
          ×
        </button>
        <p className="tut-count">
          How to play · {step + 1}/{STEPS.length}
        </p>
        <button type="button" className="tut-stage" key={`${step}:${replay}`} onClick={() => setReplay((r) => r + 1)} aria-label="Play the picture again">
          {art()}
        </button>
        <h2 id="tut-title" className="tut-title">
          {title}
        </h2>
        <p className="tut-text">{text}</p>
        <ol className="tut-dots">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button type="button" className={i === step ? 'on' : undefined} onClick={() => go(i)} aria-label={`Picture ${i + 1}: ${s.title}`} aria-current={i === step ? 'step' : undefined} />
            </li>
          ))}
        </ol>
        <div className="tut-nav">
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} style={{ ...darkButton, height: 44, fontSize: 14, flex: '0 0 92px' }}>
              Back
            </button>
          )}
          <button type="button" onClick={() => (last ? onDone() : setStep(step + 1))} style={{ ...goldButton, height: 44, fontSize: 16, flex: 1 }}>
            {last ? doneLabel : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// The pictures, all 260 × 150 viewBox units, drawn like the game: wood, steel, sand, teal water.

const W = 260
const H = 150
const Art = ({ children }: { children: ReactNode }) => (
  <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden="true">
    {children}
  </svg>
)

/** The sign, an answer being typed, and Pan being pressed. */
function TypeArt() {
  return (
    <Art>
      <rect x={30} y={14} width={200} height={38} fill="#7c4a27" stroke="#1a0f0b" strokeWidth={3} />
      <path d="M33 21 H227" stroke="#9a6236" strokeWidth={2} />
      <text x={130} y={40} textAnchor="middle" className="tut-rye" fontSize={19} fill="#fbe8c0">
        Name a fruit
      </text>
      <g>
        <rect x={30} y={78} width={138} height={40} fill="#2a1a14" stroke="#ffd34d" strokeWidth={3} />
        <clipPath id="tut-typed">
          <rect className="tut-typed" x={40} y={82} width={80} height={32} />
        </clipPath>
        <text x={42} y={104} className="tut-elite" fontSize={19} fill="#fbe8c0" clipPath="url(#tut-typed)">
          Mango
        </text>
        <rect className="tut-caret" x={42} y={88} width={2} height={20} fill="#ffd34d" />
      </g>
      <g className="tut-press">
        <rect x={176} y={78} width={54} height={40} fill="#f2b325" stroke="#3a1a1e" strokeWidth={3} />
        <rect x={177.5} y={111} width={51} height={5.5} fill="#c97a0e" />
        <text x={203} y={104} textAnchor="middle" className="tut-ui" fontSize={16} fill="#2a1a14">
          PAN
        </text>
      </g>
      <path className="tut-finger" d="M214 132 l-6 -14 m0 0 l-3 7 m3 -7 l7 3" stroke="#fbe8c0" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Art>
  )
}

// The pan from above, as in the game: five rings round a vein (sieve 1 outside).
const CX = 74
const CY = 75
const FLOOR = 58
const VEIN = 16
const BAND = (FLOOR - VEIN) / 5
const mid = (k: number) => FLOOR - BAND * k - BAND / 2
type Ring = 'sand' | 'clear' | 'caught'
const RING_FILL: Record<Ring, string> = { sand: '#c2a46a', clear: '#5fb0ad', caught: '#c4675a' }

/** A ✓ or ✗ badge. */
function Badge({ x, y, ok, r = 6.5, className, style }: { x: number; y: number; ok: boolean; r?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={className} style={style}>
        <circle r={r} fill={ok ? '#ffd34d' : '#d8392b'} stroke="#1e1418" strokeWidth={1.6} />
        {ok ? (
          <path d={`M${-r * 0.45} 0 l${r * 0.3} ${r * 0.32} l${r * 0.55} ${-r * 0.62}`} stroke="#1e1418" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d={`M${-r * 0.35} ${-r * 0.35} l${r * 0.7} ${r * 0.7} m0 ${-r * 0.7} l${-r * 0.7} ${r * 0.7}`} stroke="#fff" strokeWidth={1.8} strokeLinecap="round" />
        )}
      </g>
    </g>
  )
}

/** Where ring k's badge sits: on its ring, each a little further round, so neighbours never touch. */
const badgeAt = (k: number) => [CX + mid(k) * Math.cos(-0.25 + k * 0.3), CY + mid(k) * Math.sin(-0.25 + k * 0.3)] as const

/**
 * The pan: `end` gives each ring's final state; `delay` (seconds) when each one changes to it from
 * sand (null: it starts that way).
 */
function PanArt({ end, delay, gold }: { end: Ring[]; delay: (number | null)[]; gold?: boolean }) {
  return (
    <g>
      <circle cx={CX} cy={CY + 3} r={66} fill="#5e676d" />
      <circle cx={CX} cy={CY} r={66} fill="#c9d0d4" stroke="#1e1418" strokeWidth={2.5} />
      <path d={`M${CX - 52} ${CY - 38} A66 66 0 0 1 ${CX + 52} ${CY - 38}`} stroke="#f4f7f8" strokeWidth={2} fill="none" opacity={0.8} />
      {end.map((state, k) => {
        const d = delay[k]
        return (
          <circle
            key={k}
            cx={CX}
            cy={CY}
            r={mid(k)}
            fill="none"
            strokeWidth={BAND}
            stroke={d === null ? RING_FILL[state] : RING_FILL.sand}
            className={d === null ? undefined : `tut-ring-${state}`}
            style={d === null ? undefined : { animationDelay: `${d}s` }}
          />
        )
      })}
      {end.map((state, k) =>
        state === 'clear' ? (
          <circle key={k} cx={CX} cy={CY} r={FLOOR - BAND * k} fill="none" stroke="#ffd34d" strokeWidth={0.8} className={delay[k] === null ? undefined : 'tut-pop'} style={delay[k] === null ? undefined : { animationDelay: `${delay[k]}s` }} />
        ) : null,
      )}
      <circle cx={CX} cy={CY} r={VEIN} fill="#3a3027" stroke="#1e1418" strokeWidth={1} />
      {[
        [-6, -4],
        [5, -7],
        [7, 4],
        [-3, 7],
        [0, 0],
        [-9, 3],
      ].map(([dx, dy], i) => (
        <circle key={i} cx={CX + dx} cy={CY + dy} r={1.1} fill="#ffd34d" />
      ))}
      {gold &&
        [0, 60, 120, 180, 240, 300].map((deg, i) => (
          <circle
            key={deg}
            className="tut-nugget"
            style={{ animationDelay: `${0.7 + i * 0.08}s` }}
            cx={CX + 10 * Math.cos((deg * Math.PI) / 180)}
            cy={CY + 10 * Math.sin((deg * Math.PI) / 180)}
            r={i % 2 ? 3.4 : 4.4}
            fill="#ffd34d"
            stroke="#8a5208"
            strokeWidth={1.2}
          />
        ))}
      {end.map((state, k) => {
        if (state === 'sand') return null
        const [x, y] = badgeAt(k)
        const d = delay[k]
        return <Badge key={k} x={x} y={y} r={5} ok={state === 'clear'} className={d === null ? undefined : 'tut-pop'} style={d === null ? undefined : { animationDelay: `${d}s` }} />
      })}
    </g>
  )
}

/** A key on the right: what each colour of ring means. */
function Legend({ y0 = 44 }: { y0?: number }) {
  const rows: [Ring, string][] = [
    ['clear', 'Got through'],
    ['caught', 'Caught it'],
    ['sand', 'Still hidden'],
  ]
  return (
    <g>
      {rows.map(([state, label], i) => (
        <g key={state} transform={`translate(154 ${y0 + i * 24})`}>
          <rect width={16} height={12} y={-9} fill={RING_FILL[state]} stroke="#1e1418" strokeWidth={1.4} />
          <text x={22} y={1} className="tut-elite" fontSize={11} fill="#fbe8c0">
            {label}
          </text>
        </g>
      ))}
    </g>
  )
}

/** "Apple" rolls in: through rings 1–3, caught at ring 4. */
function SieveArt() {
  return (
    <Art>
      <PanArt end={['clear', 'clear', 'clear', 'caught', 'sand']} delay={[0.7, 1.0, 1.3, 1.6]} />
      <g className="tut-roll">
        <circle cx={CX} cy={CY} r={4.6} fill="#e8463a" stroke="#1e1418" strokeWidth={1.4} />
        <path d={`M${CX} ${CY - 4.6} q1 -3 3 -3.6`} stroke="#4a7a2a" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      </g>
      <text x={CX} y={CY + mid(3) + 3} textAnchor="middle" className="tut-ui tut-pop" style={{ animationDelay: '1.8s' }} fontSize={8} fill="#fbe8c0">
        APPLE
      </text>
      <text x={154} y={22} className="tut-ui tut-fade" fontSize={12} fill="#ffd34d" letterSpacing={1}>
        PAN 1: APPLE
      </text>
      <Legend />
    </Art>
  )
}

/** The rules pan 1 reached, Apple caught at the fourth; then pan 2, aimed at them, gets through all five. */
function LearnArt() {
  const rows: { rule: string; state: Ring }[] = [
    { rule: "Doesn't grow on a vine", state: 'clear' },
    { rule: 'Bigger than a golf ball', state: 'clear' },
    { rule: 'Not a citrus fruit', state: 'clear' },
    { rule: 'One big seed or stone', state: 'caught' },
    { rule: 'Grown in the tropics', state: 'sand' },
  ]
  const SWAP = '1.5s'
  const REVEAL = '1.9s'
  const rowY = (i: number) => 24 + i * 25
  const label = (y: number, rule: string) => (
    <text x={16} y={y + 14} className="tut-elite" fontSize={12.5} fill="#fbe8c0">
      {rule}
    </text>
  )
  return (
    <Art>
      <g className="tut-hide" style={{ animationDelay: SWAP }}>
        <text x={8} y={14} className="tut-ui" fontSize={11.5} fill="#fbe8c0" letterSpacing={1}>
          PAN 1: APPLE
        </text>
      </g>
      <g className="tut-show" style={{ animationDelay: SWAP }}>
        <text x={8} y={14} className="tut-ui" fontSize={11.5} fill="#ffd34d" letterSpacing={1}>
          PAN 2: MANGO
        </text>
      </g>
      {rows.map(({ rule, state }, i) => {
        const y = rowY(i)
        const row = (fill: string) => <rect x={8} y={y} width={244} height={20} fill={fill} stroke="#1e1418" strokeWidth={1.6} />
        if (state === 'clear')
          return (
            <g key={rule}>
              {row(RING_FILL.clear)}
              {label(y, rule)}
              <Badge x={238} y={y + 10} ok />
            </g>
          )
        if (state === 'caught')
          return (
            <g key={rule}>
              {row(RING_FILL.caught)}
              <g className="tut-show" style={{ animationDelay: SWAP }}>
                {row(RING_FILL.clear)}
              </g>
              {label(y, rule)}
              <g className="tut-hide" style={{ animationDelay: SWAP }}>
                <text x={224} y={y + 14} textAnchor="end" className="tut-ui" fontSize={10} fill="#fbe8c0">
                  APPLE
                </text>
                <Badge x={238} y={y + 10} ok={false} />
              </g>
              <g className="tut-show" style={{ animationDelay: SWAP }}>
                <Badge x={238} y={y + 10} ok />
              </g>
            </g>
          )
        return (
          <g key={rule}>
            {row(RING_FILL.sand)}
            {[24, 60, 98, 140, 182, 222].map((x, j) => (
              <ellipse key={x} cx={x} cy={y + 10 + (j % 2 ? 3 : -3)} rx={5} ry={2.6} fill="#9a7f4c" />
            ))}
            <g className="tut-show" style={{ animationDelay: REVEAL }}>
              {row(RING_FILL.clear)}
              {label(y, rule)}
              <Badge x={238} y={y + 10} ok />
            </g>
          </g>
        )
      })}
    </Art>
  )
}

/** All five clear: the vein lights up and pays out. */
function GoldArt() {
  const pays: [string, string][] = [
    ['Pan 1–2', '450'],
    ['Pan 3', '400'],
    ['Pan 4', '350'],
    ['Pan 5', '300'],
    ['Pan 6', '250'],
  ]
  return (
    <Art>
      <PanArt end={['clear', 'clear', 'clear', 'clear', 'clear']} delay={[null, null, null, 0.2, 0.45]} gold />
      <text x={CX} y={17} textAnchor="middle" className="tut-rye tut-rise" fontSize={18} fill="#ffd34d" stroke="#3a1a1e" strokeWidth={3} paintOrder="stroke">
        +450
      </text>
      {pays.map(([pan, gold], i) => (
        <g key={pan} transform={`translate(158 ${30 + i * 21})`} className={i === 0 ? 'tut-best' : undefined}>
          <text className="tut-ui" fontSize={11.5} fill={i === 0 ? '#ffd34d' : '#fbe8c0'} letterSpacing={0.5}>
            {pan.toUpperCase()}
          </text>
          <text x={74} textAnchor="end" className="tut-rye" fontSize={13} fill={i === 0 ? '#ffd34d' : '#e8d3a8'}>
            {gold}
          </text>
        </g>
      ))}
      <text x={158} y={140} className="tut-elite" fontSize={9.5} fill="#fbe8c0">
        5 rounds a day
      </text>
    </Art>
  )
}

