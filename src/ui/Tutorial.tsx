import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { darkButton, goldButton } from './pixel'

// How to play, in four pictures drawn like the real screen: the sign, the gold pan with its five
// rings, the dock with the pans left and the fuse. Name an answer, it rolls in through five hidden
// rules, use what the pan shows you, strike gold. Each picture plays once when its step opens (tap it
// to play it again). It opens from "How to play" in Settings, on the same plain dark panel. Swipe, tap
// the dots, or use the arrow keys to move between pictures.

interface Step {
  title: string
  text: ReactNode
  art: () => ReactNode
}

const STEPS: Step[] = [
  { title: 'Name an answer', text: 'Read the prompt on the sign, type anything that fits it, and tap Pan.', art: () => <TypeArt /> },
  {
    title: 'Five hidden rules',
    text: 'Your answer rolls in through five rings, each a hidden rule. It stops at the first rule it breaks, and that ring turns red.',
    art: () => <SieveArt />,
  },
  {
    title: 'Use what you learn',
    text: 'Every rule you reach stays on the pan. You get 6 pans: 40 seconds for the first, 30 for each after. Run out and the round ends.',
    art: () => <LearnArt />,
  },
  {
    title: 'Strike gold',
    text: 'Pass all five rules to strike the vein: 450 gold on pan 1 or 2, then 50 less for each pan after. Strike all five rounds for 250 more.',
    art: () => <GoldArt />,
  },
]

export function Tutorial({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0)
  const [replay, setReplay] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const go = (to: number) => setStep(Math.max(0, Math.min(STEPS.length - 1, to)))
  const last = step === STEPS.length - 1
  const { title, text, art } = STEPS[step]

  useEffect(() => {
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
        <div className="tut-head">
          <p className="tut-heading">How to play</p>
          <span className="tut-count">
            {step + 1}/{STEPS.length}
          </span>
          <button type="button" className="tut-close" onClick={onClose} aria-label="Close how to play">
            ×
          </button>
        </div>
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
            <button type="button" onClick={() => setStep(step - 1)} style={{ ...darkButton, height: 44, fontSize: 20, flex: '0 0 92px' }}>
              Back
            </button>
          )}
          <button type="button" onClick={() => (last ? onClose() : setStep(step + 1))} style={{ ...goldButton, height: 44, fontSize: 22, flex: 1 }}>
            {last ? 'Got it' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// The pictures, all 260 × 170 viewBox units, in the game's own colours (Play.tsx, index.css).

const W = 260
const H = 170
const Art = ({ children }: { children: ReactNode }) => (
  <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden="true">
    {children}
  </svg>
)

/** A safe id for SVG references (clip paths, text paths) from React's useId. */
const useSvgId = () => `tut${useId().replace(/[^a-zA-Z0-9]/g, '')}`

/** A delay as an inline style. */
const after = (s: number | undefined, more: CSSProperties = {}): CSSProperties | undefined => (s === undefined ? (Object.keys(more).length ? more : undefined) : { animationDelay: `${s}s`, ...more })

// The example round, the same in every picture: "Name a fruit". Apple is caught at the fourth rule;
// Mango gets through all five.
const RULES = ["Doesn't grow on a vine", 'Bigger than a golf ball', 'Not a citrus fruit', 'One big seed or stone', 'Grown in the tropics']

type Ring = 'sand' | 'clear' | 'caught'

/** The game's colours. */
const C = {
  ink: '#14110e',
  sand: '#c99a5c',
  sandLine: '#a87a44',
  water: ['#b1dedb', '#76b1b1', '#578e90'],
  tint: '#d8432f',
  gold: '#ffd34d',
  cream: '#fff6e0',
  goldText: '#ffe9a8',
  wood: '#6b4424',
  woodDark: '#4a2c16',
}

/** The gold gradient used by nuggets, badges and the struck vein (one per picture). */
function GoldDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-gold`} cx="0.4" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#fff3b0" />
        <stop offset="0.45" stopColor="#ffd34d" />
        <stop offset="1" stopColor="#c97a0e" />
      </radialGradient>
      <radialGradient id={`${id}-water`}>
        <stop offset="0" stopColor={C.water[0]} />
        <stop offset="0.7" stopColor={C.water[1]} />
        <stop offset="1" stopColor={C.water[2]} />
      </radialGradient>
      <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e4e9ec" />
        <stop offset="0.5" stopColor="#b8c0c6" />
        <stop offset="1" stopColor="#6a7278" />
      </linearGradient>
    </defs>
  )
}

/** A ✓ (gold) or ✗ (red) badge, as on the real pan. */
function Badge({ x, y, r, ok, delay, className = 'tut-pop' }: { x: number; y: number; r: number; ok: boolean; delay?: number; className?: string }) {
  const k = r / 8.6
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <g className={delay === undefined ? undefined : className} style={after(delay)}>
        <circle r={r} fill={ok ? C.gold : '#c0392b'} stroke="#1e1418" strokeWidth={1.4} />
        <path
          d={ok ? 'M -3.8 0.2 L -1.2 2.9 L 4 -2.8' : 'M -3 -3 L 3 3 M 3 -3 L -3 3'}
          transform={`scale(${k.toFixed(3)})`}
          fill="none"
          stroke={ok ? '#3a1a1e' : '#fbe8c0'}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </g>
  )
}

interface PanProps {
  id: string
  cx: number
  cy: number
  r: number
  /** Each ring's state at the start, outer ring (the first rule) first. */
  from: Ring[]
  /** And at the end. */
  to: Ring[]
  /** The answer caught (it lies in the ring that caught it). */
  caught?: { ring: number; name: string }
  /** A nugget dropping in and rolling to this ring (5: the vein), starting at `start` seconds. */
  roll?: { ring: number; start: number }
  /** The vein struck by this answer: gold, its name and the gold won. */
  struck?: { name: string; gold: string }
}

/** River pebbles in the sand, as on the real pan. */
const PEBBLES = ['#9a8e78', '#7fb3b3', '#b07a5a', '#c9c2b0']

/** Seconds the nugget takes to cross one ring. */
const PER_RING = 0.32

/**
 * The gold pan from above, as in the game: a steel rim, turquoise water, five rings round the vein
 * (the first rule outside). A ring under sand hides its rule; once an answer reaches it, its rule
 * runs along its top, with a ✓ (gold edge) or a ✗ (red) in a row just below 3 o'clock.
 */
function Pan({ id, cx, cy, r, from, to, caught, roll, struck }: PanProps) {
  const floor = r * 0.937
  const vein = r * 0.263
  const band = (floor - vein) / 5
  const mid = (k: number) => floor - band * k - band / 2
  const badgeY = band * 0.62
  const ruleMax = band * 0.64
  // A rule as big as fits along its arc (Special Elite is about 0.6 em a letter).
  const ruleFont = (k: number) => Math.min(ruleMax, (Math.PI * 0.9 * mid(k)) / (RULES[k].length * 0.6 + 1))
  const ruleArc = (k: number) => mid(k) - ruleFont(k) * 0.34
  const top = (rad: number) => `M ${cx - rad} ${cy} A ${rad} ${rad} 0 0 1 ${cx + rad} ${cy}`
  const bottom = (rad: number) => `M ${cx - rad} ${cy} A ${rad} ${rad} 0 0 0 ${cx + rad} ${cy}`
  // The nugget lands on the rim (a little outside the first ring) and rolls in at one ring per
  // PER_RING seconds; each ring changes as it reaches it (5: the vein's edge).
  const landing = floor + band * 0.6
  const reach = (k: number) => (roll ? roll.start + (0.6 + k) * PER_RING : undefined)
  const rollTo = roll ? (roll.ring >= 5 ? 0 : mid(roll.ring)) : 0
  const changes = (k: number) => from[k] !== to[k]
  const specks = [
    [-0.5, -0.3],
    [0.35, -0.55],
    [0.55, 0.2],
    [-0.2, 0.55],
    [0.05, -0.05],
    [-0.65, 0.2],
    [0.3, 0.6],
  ]
  return (
    <g>
      {/* The pan: its wall, the rim, the water. */}
      <circle cx={cx} cy={cy + r * 0.035} r={r} fill="#3e454b" stroke={C.ink} strokeWidth={1.6} />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-rim)`} stroke={C.ink} strokeWidth={1.6} />
      <circle cx={cx} cy={cy} r={floor + 0.5} fill={`url(#${id}-water)`} stroke="#3c4248" strokeWidth={1} />
      {/* The vein: black sand with flecks of gold. */}
      <circle cx={cx} cy={cy} r={vein} fill="#3c342e" />
      {specks.map(([dx, dy], i) => (
        <circle key={i} cx={cx + dx * vein} cy={cy + dy * vein} r={Math.max(0.8, vein * 0.05)} fill={C.gold} />
      ))}
      {to.map((state, k) => {
        const d = changes(k) ? reach(k) : undefined
        const caughtHere = caught?.ring === k
        return (
          <g key={k}>
            {/* Red under the rule that caught it. */}
            {(state === 'caught' || from[k] === 'caught') && (
              <circle
                cx={cx}
                cy={cy}
                r={mid(k)}
                fill="none"
                stroke={C.tint}
                strokeOpacity={0.62}
                strokeWidth={band}
                className={changes(k) ? (state === 'caught' ? 'tut-show' : 'tut-hide') : undefined}
                style={after(d)}
              />
            )}
            {/* The riffle between this ring and the next, lit in the ring's colour. */}
            {state !== 'sand' && (
              <g className={from[k] === 'sand' ? 'tut-show' : undefined} style={after(from[k] === 'sand' ? d : undefined)}>
                <circle cx={cx} cy={cy} r={mid(k) - band / 2} fill="none" stroke="#3e454b" strokeOpacity={0.85} strokeWidth={1.3} />
                <circle cx={cx} cy={cy} r={mid(k) - band / 2 - 0.9} fill="none" stroke={state === 'clear' ? C.gold : '#ff8a70'} strokeOpacity={0.9} strokeWidth={0.7} />
              </g>
            )}
            {/* The sand over a ring no answer has reached: it washes off when one does. */}
            {from[k] === 'sand' && (
              <g className={state === 'sand' ? undefined : 'tut-hide'} style={after(state === 'sand' ? undefined : d)}>
                <circle cx={cx} cy={cy} r={mid(k)} fill="none" stroke={C.sand} strokeWidth={band + 0.6} />
                <circle cx={cx} cy={cy} r={mid(k) - band / 2} fill="none" stroke={C.sandLine} strokeOpacity={0.7} strokeWidth={0.8} />
                {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                  const a = ((k * 47 + i * 51 + 20) * Math.PI) / 180
                  const pr = mid(k) + band * (i % 2 ? 0.22 : -0.18)
                  return (
                    <ellipse
                      key={i}
                      cx={cx + pr * Math.cos(a)}
                      cy={cy + pr * Math.sin(a)}
                      rx={band * 0.15}
                      ry={band * 0.11}
                      fill={PEBBLES[(i + k) % PEBBLES.length]}
                      stroke="#2a2420"
                      strokeWidth={0.5}
                    />
                  )
                })}
              </g>
            )}
            {/* Its rule, along the top. */}
            {state !== 'sand' && (
              <>
                <path id={`${id}-top${k}`} d={top(ruleArc(k))} fill="none" />
                <text
                  className={from[k] === 'sand' ? 'tut-show tut-rule' : 'tut-rule'}
                  style={after(from[k] === 'sand' ? d : undefined, { fontSize: ruleFont(k), strokeWidth: ruleFont(k) * 0.24 })}
                  fill={state === 'clear' ? C.goldText : C.cream}
                >
                  <textPath href={`#${id}-top${k}`} startOffset="50%" textAnchor="middle">
                    {RULES[k]}
                  </textPath>
                </text>
              </>
            )}
            {/* The answer it caught, along the bottom. */}
            {caughtHere && caught && (
              <>
                <path id={`${id}-bot${k}`} d={bottom(mid(k) + band * 0.2)} fill="none" />
                <text className={from[k] === 'sand' ? 'tut-show tut-stone' : 'tut-stone'} style={after(from[k] === 'sand' ? d : undefined, { fontSize: band * 0.6, strokeWidth: band * 0.18 })}>
                  <textPath href={`#${id}-bot${k}`} startOffset="50%" textAnchor="middle">
                    {caught.name}
                  </textPath>
                </text>
              </>
            )}
            {/* Its ✓ or ✗. */}
            {state !== 'sand' &&
              (from[k] === 'caught' && state === 'clear' ? (
                <>
                  <Badge x={cx + Math.sqrt(mid(k) ** 2 - badgeY ** 2)} y={cy + badgeY} r={band * 0.32} ok={false} delay={d} className="tut-hide" />
                  <Badge x={cx + Math.sqrt(mid(k) ** 2 - badgeY ** 2)} y={cy + badgeY} r={band * 0.32} ok delay={d} />
                </>
              ) : (
                <Badge x={cx + Math.sqrt(mid(k) ** 2 - badgeY ** 2)} y={cy + badgeY} r={band * 0.32} ok={state === 'clear'} delay={from[k] === 'sand' ? d : undefined} />
              ))}
          </g>
        )
      })}
      {/* The nugget: dropped on the rim, rolling in until a rule catches it (or into the vein). */}
      {roll && (
        <ellipse
          className="tut-nugget-roll"
          cx={cx}
          cy={cy - rollTo}
          rx={band * 0.42}
          ry={band * 0.34}
          fill={`url(#${id}-gold)`}
          stroke="#6b3e06"
          strokeWidth={1}
          style={{
            animationDelay: `${roll.start}s`,
            animationDuration: `${((landing - rollTo) / band) * PER_RING}s`,
            ['--from' as string]: `${-(landing - rollTo)}px`,
          }}
        />
      )}
      {/* The struck vein: gold, the answer's name and the gold it won. */}
      {struck && (
        <g className="tut-pop" style={after(reach(5))}>
          <circle cx={cx} cy={cy} r={vein} fill={`url(#${id}-gold)`} stroke="#8a5208" strokeWidth={1.2} />
          <text x={cx} y={cy - vein * 0.08} textAnchor="middle" className="tut-rye" fontSize={vein * 0.42} fill="#3a1a1e">
            {struck.name}
          </text>
          <text x={cx} y={cy + vein * 0.48} textAnchor="middle" className="tut-rye" fontSize={vein * 0.46} fill="#3a1a1e">
            {struck.gold}
          </text>
        </g>
      )}
    </g>
  )
}

/** A pan left on the dock: steel with sand and gold, or washed out and tipped over once used. */
function DockPan({ x, y, used = false, next = false }: { x: number; y: number; used?: boolean; next?: boolean }) {
  return (
    // The position stays on the outer group: the bob animates a CSS transform, which would replace a
    // transform attribute on the same element.
    <g transform={`translate(${x} ${y})${used ? ' rotate(-14)' : ''}`}>
      <g className={next ? 'tut-bob' : undefined}>
        <ellipse cy={1} rx={8} ry={4.2} fill={C.ink} />
        <ellipse rx={7.8} ry={4} fill="#c9d0d4" stroke={C.ink} strokeWidth={0.9} />
        <ellipse cy={0.3} rx={5.6} ry={2.6} fill={used ? '#7d8a90' : C.sand} />
        {!used && <circle cy={0.3} r={1.2} fill={C.gold} />}
      </g>
    </g>
  )
}

/** The fuse timer: a burning fuse with a spark, then the seconds in a small well. */
function Fuse({ x, y, w, secs, burn }: { x: number; y: number; w: number; secs: string; burn?: boolean }) {
  return (
    <g>
      <rect x={x} y={y - 2.5} width={w} height={5} fill="#1a0f0b" />
      <rect x={x} y={y - 1.5} width={w - 1} height={3} fill={C.gold} className={burn ? 'tut-burn' : undefined} />
      <g className={burn ? 'tut-spark' : undefined} style={burn ? { ['--burn' as string]: `${-w * 0.45}px` } : undefined}>
        <circle cx={x + w - 1} cy={y} r={3.4} fill="#fff3b0" opacity={0.5} />
        <circle cx={x + w - 1} cy={y} r={1.8} fill="#fffbe6" />
      </g>
      <rect x={x + w + 6} y={y - 7} width={30} height={14} fill="#1a0f0b" stroke="#8a6a3a" strokeWidth={1} />
      <text x={x + w + 21} y={y + 4} textAnchor="middle" className="tut-ui" fontSize={13} fill={C.gold} letterSpacing={0.5}>
        {secs}
      </text>
    </g>
  )
}

/** A plain plank board (the sign or the dock), drawn flat. */
const Board = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => (
  <g>
    <rect x={x} y={y + 3} width={w} height={h} fill="#1a0f0b" opacity={0.6} />
    <rect x={x} y={y} width={w} height={h} fill={C.wood} stroke="#1a0f0b" strokeWidth={2} />
    <path d={`M${x + 1} ${y + 2} H${x + w - 1}`} stroke="#8a5a32" strokeWidth={1.5} />
  </g>
)

/** The screen as you start: the sign with the prompt, the pan under sand, the dock. An answer is typed and panned. */
function TypeArt() {
  const id = useSvgId()
  return (
    <Art>
      <GoldDefs id={id} />
      <clipPath id={`${id}-peek`}>
        <rect x={0} y={0} width={W} height={100} />
      </clipPath>
      <g clipPath={`url(#${id}-peek)`}>
        <Pan id={id} cx={130} cy={150} r={100} from={['sand', 'sand', 'sand', 'sand', 'sand']} to={['sand', 'sand', 'sand', 'sand', 'sand']} />
      </g>
      <Board x={6} y={6} w={248} h={32} />
      {[1, 2, 3, 4, 5].map((n, i) => (
        <g key={n} transform={`translate(${22 + i * 19} 22)`}>
          <circle r={7.5} fill={C.woodDark} stroke={i === 0 ? C.gold : '#8a6a3a'} strokeWidth={1.6} />
          <text y={3.5} textAnchor="middle" className="tut-rye" fontSize={9} fill={i === 0 ? C.gold : '#c9a46a'}>
            {n}
          </text>
        </g>
      ))}
      <text x={180} y={27.5} textAnchor="middle" className="tut-rye" fontSize={15} fill="#fbe8c0" stroke="#2a1408" strokeWidth={2.4} paintOrder="stroke">
        Name a fruit
      </text>
      <Board x={6} y={92} w={248} h={74} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <DockPan key={i} x={85 + i * 18} y={104} next={i === 0} />
      ))}
      <Fuse x={16} y={120} w={192} secs="0:40" />
      <clipPath id={`${id}-typed`}>
        <rect className="tut-typed" x={20} y={130} width={60} height={28} />
      </clipPath>
      <rect x={16} y={130} width={170} height={28} fill="#1a0f0b" stroke="#f2b325" strokeWidth={2} />
      <text x={23} y={149} className="tut-elite" fontSize={14} fill="#fbe8c0" clipPath={`url(#${id}-typed)`}>
        Mango
      </text>
      <rect className="tut-caret" x={23} y={135} width={1.6} height={18} fill={C.gold} style={{ ['--to' as string]: '47px' }} />
      <g className="tut-press">
        <rect x={192} y={130} width={52} height={28} fill="#f2b325" stroke="#3a1a1e" strokeWidth={2} />
        <rect x={193} y={153} width={50} height={4} fill="#c97a0e" />
        <text x={218} y={149} textAnchor="middle" className="tut-ui" fontSize={16} fill="#2a1a14" letterSpacing={1.5}>
          PAN
        </text>
      </g>
      <circle className="tut-tap" cx={222} cy={145} r={10} fill="none" stroke="#fff6e0" strokeWidth={2} />
    </Art>
  )
}

// Steps 2–4 show the pan big, as it fills the real screen: its top half, where the rules are written.
const PX = 130
const PY = 122
const PR = 116

/** The pan cut off at `bottom` (the rest is below the picture or under the dock). */
function HalfPan({ id, bottom, ...pan }: Omit<PanProps, 'id' | 'cx' | 'cy' | 'r'> & { id: string; bottom: number }) {
  return (
    <>
      <clipPath id={`${id}-half`}>
        <rect x={0} y={0} width={W} height={bottom} />
      </clipPath>
      <g clipPath={`url(#${id}-half)`}>
        <Pan id={id} cx={PX} cy={PY} r={PR} {...pan} />
      </g>
    </>
  )
}

/** A small label in a corner of the picture ("PAN 1: APPLE"). */
const Corner = ({ children }: { children: ReactNode }) => (
  <text x={6} y={16} className="tut-ui" fontSize={13} fill={C.gold} letterSpacing={1} stroke="#0f1d20" strokeWidth={3} paintOrder="stroke">
    {children}
  </text>
)

/** Apple rolls in: through the first three rules, caught by the fourth. The rest stays under sand. */
function SieveArt() {
  const id = useSvgId()
  const key = (x: number, fill: string, edge: string | null, label: string, badge: boolean | null) => (
    <g transform={`translate(${x} 158)`}>
      <rect width={20} height={12} y={-9} fill={fill} stroke={C.ink} strokeWidth={1.2} />
      {edge && <path d="M1 -7.5 H19" stroke={edge} strokeWidth={1} />}
      {badge !== null && <Badge x={10} y={-3} r={4.2} ok={badge} />}
      <text x={24} y={1} className="tut-elite" fontSize={9.5} fill="#fbe8c0">
        {label}
      </text>
    </g>
  )
  return (
    <Art>
      <GoldDefs id={id} />
      <HalfPan
        id={id}
        bottom={144}
        from={['sand', 'sand', 'sand', 'sand', 'sand']}
        to={['clear', 'clear', 'clear', 'caught', 'sand']}
        caught={{ ring: 3, name: 'Apple' }}
        roll={{ ring: 3, start: 0.3 }}
      />
      <Corner>PAN 1: APPLE</Corner>
      <g className="tut-fade" style={after(1.9)}>
        {key(6, C.water[1], C.gold, 'Got through', true)}
        {key(98, '#c9604e', '#ff8a70', 'Caught it', false)}
        {key(172, C.sand, null, 'Still hidden', null)}
      </g>
    </Art>
  )
}

/** The rules pan 1 showed stay on the pan; on the dock, five pans left and the next one's fuse burning. */
function LearnArt() {
  const id = useSvgId()
  return (
    <Art>
      <GoldDefs id={id} />
      <HalfPan id={id} bottom={141} from={['clear', 'clear', 'clear', 'caught', 'sand']} to={['clear', 'clear', 'clear', 'caught', 'sand']} caught={{ ring: 3, name: 'Apple' }} />
      <Corner>PAN 2</Corner>
      <Board x={6} y={144} w={248} h={22} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <DockPan key={i} x={22 + i * 18} y={155} used={i === 0} next={i === 1} />
      ))}
      <Fuse x={130} y={155} w={80} secs="0:30" burn />
    </Art>
  )
}

/** Pan 2, aimed at the rules: Mango gets through all five and strikes the vein. */
function GoldArt() {
  const id = useSvgId()
  return (
    <Art>
      <GoldDefs id={id} />
      <HalfPan
        id={id}
        bottom={H}
        from={['clear', 'clear', 'clear', 'caught', 'sand']}
        to={['clear', 'clear', 'clear', 'clear', 'clear']}
        caught={{ ring: 3, name: 'Apple' }}
        roll={{ ring: 5, start: 0.3 }}
        struck={{ name: 'Mango', gold: '+450' }}
      />
      <Corner>PAN 2: MANGO</Corner>
    </Art>
  )
}
