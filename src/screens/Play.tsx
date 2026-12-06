import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { SIEVE_MS, sieveAt } from '../audio/cues'
import { FILTER_COUNT, PAN_COUNT, bestPassed, checkPan, formatGold, pickShare, sievesShown, type Day, type GameState, type PuzzleContext } from '../engine'
import { AnswerBar } from '../ui/AnswerBar'
import { FINE_POINTER, useAutocorrect, useReducedMotion, useWide } from '../ui/hooks'
import { goldButton } from '../ui/pixel'
import { SoundButton } from '../ui/SoundButton'
import { PAN_FLOOR, PAN_VEIN, panArt } from './panArt'
import { answerNoun, readTyped } from '../ui/typed'

export interface PlayProps {
  day: Day
  /** The round being played (0-based). */
  round: number
  games: readonly GameState[]
  ctx: PuzzleContext
  game: GameState
  /** The next round's pool has loaded. */
  nextReady: boolean
  onPan: (answerId: string) => void
  onNext: () => void
}

/** How long after the vein lights up (or the last sieve catches) the rest of the sluice is shown. */
const STRIKE_PAUSE_MS = 1500
const DRY_PAUSE_MS = 700

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

/**
 * A round: the prompt on a sign, the sluice box (five muddy riffles and the vein), and the answer
 * box with the pans left. Nothing to read first: type, pan, watch.
 */
export function Play({ day, round, games, ctx, game, nextReady, onPan, onNext }: PlayProps) {
  const { puzzle } = ctx
  const [value, setValue] = useState('')
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)
  const noun = answerNoun(puzzle.prompt)
  const correction = useAutocorrect(ctx, value, game)
  const reduced = useReducedMotion()
  const inputRef = useRef<HTMLInputElement>(null)
  const last = round + 1 >= day.rounds.length

  // While an answer washes down, the next one waits; once the round is done, the whole sluice is
  // rinsed and the way on appears.
  const n = game.pans.length
  const latest = game.pans.at(-1)
  const [settled, setSettled] = useState(n)
  const busy = settled !== n
  const [over, setOver] = useState(game.status === 'done')
  useEffect(() => {
    if (!latest) return
    const strike = latest.passed >= FILTER_COUNT
    const washed = reduced ? 0 : sieveAt(Math.min(latest.passed, FILTER_COUNT - 1)) + 260
    const timers = [window.setTimeout(() => setSettled(n), washed)]
    if (game.status === 'done') timers.push(window.setTimeout(() => setOver(true), reduced ? 200 : strike ? sieveAt(FILTER_COUNT) + STRIKE_PAUSE_MS : washed + DRY_PAUSE_MS))
    return () => timers.forEach((t) => window.clearTimeout(t))
    // Once per pan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n])

  const submit = () => {
    const t = readTyped(ctx, value, game)
    if (t.kind === 'empty') return setNote({ text: `Type ${noun.a}`, error: true })
    if (t.kind === 'unknown') return setNote({ text: 'Not on the list', error: true })
    const check = checkPan(game, ctx, t.answer.id)
    if (!check.ok) return setNote({ text: check.reason === 'repeat' ? `${t.answer.name}: already panned` : 'No pans left', error: true })
    setValue('')
    setNote(null)
    onPan(t.answer.id)
    if (FINE_POINTER) inputRef.current?.focus()
  }

  return (
    <>
      <div className="layout-col layout-top">
        <header className="sign">
          <Rounds day={day} round={round} games={games} />
          <h1 id="prompt" className="sign-prompt">
            {puzzle.prompt}
          </h1>
          <SoundButton size={28} />
        </header>
        <GoldPan ctx={ctx} game={game} revealed={over} />
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section className="dock" aria-label="Your answer">
          <Pips used={n} done={game.status === 'done'} />
          {game.status === 'panning' ? (
            <AnswerBar
              value={value}
              onChange={(v) => {
                setValue(v)
                setNote(null)
              }}
              onSubmit={submit}
              submitLabel="Pan"
              placeholder={`${puzzle.prompt}…`}
              note={note}
              correction={correction}
              busy={busy}
              inputRef={inputRef}
            />
          ) : (
            <div className={`dock-next${over ? ' appear' : ''}`} style={{ opacity: over ? 1 : 0, pointerEvents: over ? 'auto' : 'none' }}>
              <span className="round-gold" aria-label={`${formatGold(game.gold)} gold this round`}>
                +{formatGold(game.gold)}
              </span>
              <button type="button" onClick={onNext} disabled={!over || !nextReady} style={{ ...goldButton, height: 50, flex: 1 }}>
                {last ? 'See result' : 'Next round'}
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

/** The day's five rounds: done, being played, still to come. */
function Rounds({ day, round, games }: { day: Day; round: number; games: readonly GameState[] }) {
  return (
    <ol className="rounds" aria-label={`Round ${round + 1} of ${day.rounds.length}`}>
      {day.rounds.map((r, i) => {
        const g = games[i]
        const state = i < round ? (g?.end === 'struck' ? 'struck' : 'dry') : i === round ? 'now' : 'later'
        return (
          <li key={r.id} className={state}>
            {i + 1}
          </li>
        )
      })}
    </ol>
  )
}

/** The pans left: one gold pan each, dimmed once used. */
function Pips({ used, done }: { used: number; done: boolean }) {
  return (
    <ol className="pips" aria-label={`${PAN_COUNT - used} of ${PAN_COUNT} pans left`}>
      {Array.from({ length: PAN_COUNT }, (_, i) => (
        <li key={i} className={i < used ? 'used' : i === used && !done ? 'next' : undefined} />
      ))}
    </ol>
  )
}

// The pan, seen from above, in viewBox units: the same light steel pan as the one in the river, with
// turquoise water in it. Five rings of sand and gravel (sieve 1 on the outside, sieve 5 inside it)
// round the vein of black sand and gold in the middle, where gold settles in a real pan.
const C = 200
const FLOOR = PAN_FLOOR
const VEIN = PAN_VEIN
const BAND = (FLOOR - VEIN) / FILTER_COUNT
const ringMid = (k: number) => FLOOR - BAND * k - BAND / 2
/** Rules run along the top of their ring, the answers it caught along the bottom, its badge at 3 o'clock. */
const RULE_SPAN = 186
const STONE_SPAN = 128
const BADGE_AT = 12
const RULE_FONT = 15
const STONE_FONT = 12.5

const at = (r: number, deg: number) => `${(C + r * Math.cos((deg * Math.PI) / 180)).toFixed(2)} ${(C + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`
const xy = (r: number, deg: number) => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)] as const
/** An arc over the top, ending just above 3 o'clock, left to right (text on it reads upright, its top outwards). */
const topArc = (r: number) => `M ${at(r, -RULE_SPAN - 4)} A ${r} ${r} 0 1 1 ${at(r, -4)}`
/** An arc under the bottom, left to right (text on it reads upright, its top inwards). */
const bottomArc = (r: number) => `M ${at(r, 90 + STONE_SPAN / 2)} A ${r} ${r} 0 0 0 ${at(r, 90 - STONE_SPAN / 2)}`
const arcLength = (r: number, span: number) => (Math.PI * r * span) / 180

/** A rule's font size: as big as fits along its ring. */
const ruleFont = (k: number, rule: string) => Math.min(RULE_FONT, arcLength(ringMid(k), RULE_SPAN) / (rule.length * 0.6))

/** The answers a ring caught, newest first, as many as fit along its bottom ("+2 · …" for the rest). */
function stoneText(k: number, names: string[]): string {
  const room = Math.floor(arcLength(ringMid(k), STONE_SPAN) / (STONE_FONT * 0.5))
  const out: string[] = []
  for (let i = names.length - 1; i >= 0; i--) {
    const next = [names[i], ...out].join(' · ')
    if (next.length + (i > 0 ? 5 : 0) > room && out.length) return `+${i + 1} · ${out.join(' · ')}`
    out.unshift(names[i].length > room ? names[i].slice(0, room - 1) + '…' : names[i])
  }
  return out.join(' · ')
}

/**
 * A ring's state, and its colour: sand (no answer has reached it: its rule is hidden), red (an
 * answer reached it and was caught: this is the rule in your way), or clean steel with gold edges
 * (an answer got through it).
 */
type RingState = 'silted' | 'blocking' | 'cleared'
const stateOf = (k: number, pans: GameState['pans']): RingState => (k >= sievesShown({ pans }) ? 'silted' : k >= bestPassed({ pans }) ? 'blocking' : 'cleared')

/** Nuggets round the edge of the vein once it's struck (clear of its label): [dx, dy, size]. */
const NUGGETS: readonly [number, number, number][] = [0, 47, 95, 140, 188, 232, 280, 322].map((deg, i) => [Math.cos((deg * Math.PI) / 180) * 39, Math.sin((deg * Math.PI) / 180) * 39, i % 3 ? 5.5 : 7.5])

/**
 * The gold pan, from above. Each ring is a sieve under sand until an answer reaches it. Then its
 * rule shows: red while it's catching your answers, clean steel with a gold ✓ once one gets through.
 * Each new pan drops in as a gold nugget and rolls in ring by ring: every ring it passes flashes
 * gold, the one that catches it flashes red and keeps it (its name lies in the ring). Through all
 * five, it reaches the vein in the middle. Once the round is over, the rest of the sand washes away.
 */
/** The low sun glittering on the far side of the water, as on the river: short strokes in a column, narrowing toward you. [x, y, half-length] */
const GLITTER: readonly [number, number, number][] = Array.from({ length: 9 }, (_, row) => {
  const y = 24 + row * 5, w = 17 - row * 1.3
  return [0, 1, 2].map((s) => [196 + (s - 1) * w * 1.15 + Math.sin(row * 1.7) * 3, y, w * 0.3] as [number, number, number])
}).flat()
/** Where the sun sparkles on the ripples now and then. */
/** How far the pan's outer wall shows below its rim (the river pan is seen from a little above, so is this one). */
const BODY = 6
const SPARKLES: readonly [number, number][] = [[118, 150], [272, 118], [146, 292], [292, 262], [228, 214], [92, 238]]

/** A ring's outline, a little uneven (as sand lies), as a closed path round radius `r`. */
function wobbleRing(r: number, seed: number): string {
  const pts: string[] = []
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2
    const rr = r + 1.4 * Math.sin(5 * a + seed) + 0.9 * Math.sin(11 * a + seed * 2.3) + 0.5 * Math.sin(19 * a + seed * 0.7)
    pts.push(`${(C + rr * Math.cos(a)).toFixed(1)} ${(C + rr * Math.sin(a)).toFixed(1)}`)
  }
  return `M ${pts[0]} L ${pts.slice(1).join(' ')} Z`
}

/**
 * On phones the canyon scene shows below the pan, with Nugs sitting in the river pan: the pan here
 * shrinks to end above Nugs' hat (but never below 250 px). On wide screens the CSS sizes it.
 */
function usePanFit(ref: React.RefObject<HTMLElement | null>): number | undefined {
  const wide = useWide()
  const [size, setSize] = useState<number>()
  useLayoutEffect(() => {
    if (wide) return
    const fit = () => {
      const el = ref.current
      if (!el?.parentElement) return
      const W = window.innerWidth, H = window.innerHeight
      // The scene's scale and the top of Nugs' hat (drawScene.ts: 130 × 281 units, bottom-aligned; the hat reaches y ≈ 144).
      const u = Math.min(W / 130, H / 281)
      const hat = H - (281 - 144) * u
      const room = (hat - el.getBoundingClientRect().top - 6) * (400 / 408)
      setSize(Math.floor(Math.max(250, Math.min(el.parentElement.clientWidth, room))))
    }
    // The observer reports once straight away (before the first paint), then on every change.
    const ro = new ResizeObserver(fit)
    if (ref.current?.parentElement) ro.observe(ref.current.parentElement)
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [wide, ref])
  return wide ? undefined : size
}

export function GoldPan({ ctx, game, revealed = false }: { ctx: PuzzleContext; game: GameState; revealed?: boolean }) {
  const { filters } = ctx.puzzle
  const art = panArt()
  const reduced = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const size = usePanFit(ref)
  const n = game.pans.length
  const latest = game.pans.at(-1)
  const before = game.pans.slice(0, -1)
  const shown = sievesShown(game)
  const name = (id: string) => ctx.byId.get(id)?.name ?? id
  const struck = !!latest && latest.passed >= FILTER_COUNT
  // A dry round shows what would have struck: the vein's best-known answer.
  const example = !struck && revealed ? [...ctx.vein].sort((a, b) => pickShare(ctx, b) - pickShare(ctx, a))[0] : undefined
  const veinName = struck ? name(latest.answerId) : example ? name(example) : ''
  // The nugget starts on the outer ring, at nine o'clock, and rolls in one ring per sieve.
  const roll = latest ? (struck ? ringMid(0) : BAND * latest.passed) : 0
  const box = { x: C - FLOOR - 1, y: C - FLOOR - 1, width: (FLOOR + 1) * 2, height: (FLOOR + 1) * 2 }
  /** A ring of the sand bed: the painted bed seen through the ring's uneven mask, with a dark crest at its edges like the heap under Nugs. */
  const sand = (k: number, cls: string, style?: CSSProperties) =>
    art ? (
      <g className={`sand ${cls}`} style={style}>
        <path d={wobbleRing(ringMid(k), k * 1.7 + 0.4)} fill="none" stroke="#5a3c1e" strokeOpacity={0.6} strokeWidth={BAND + 6} />
        <image href={art.bed} {...box} mask={`url(#gp-ring-${k})`} />
      </g>
    ) : (
      <circle className={`sand flat ${cls}`} cx={C} cy={C} r={ringMid(k)} strokeWidth={BAND + 0.6} style={style} />
    )
  const rings = filters.map((f, k) => {
    const now = stateOf(k, game.pans)
    return { f, k, now, was: latest ? stateOf(k, before) : now, late: k >= shown }
  })

  return (
    <section ref={ref} className="goldpan" aria-label="The pan" style={size ? { width: size } : undefined}>
      <svg viewBox="0 0 400 408" aria-hidden>
        <defs>
          {/* Steel in the river pan's colours (drawScene.ts), lit from the far side where the sun sets. */}
          <linearGradient id="gp-rim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e4e9ec" />
            <stop offset="0.3" stopColor="#b8c0c6" />
            <stop offset="0.7" stopColor="#8a9298" />
            <stop offset="1" stopColor="#5a6268" />
          </linearGradient>
          {/* Bare floor under the water: the river pan's steel seen through its turquoise. */}
          <linearGradient id="gp-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b1dedb" />
            <stop offset="0.35" stopColor="#8ec4c2" />
            <stop offset="0.7" stopColor="#76b1b1" />
            <stop offset="1" stopColor="#578e90" />
          </linearGradient>
          {/* The pan's water, the river pan's turquoise, thin enough to see the bed through. */}
          <linearGradient id="gp-water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8ce6dc" stopOpacity="0.1" />
            <stop offset="0.55" stopColor="#46beb6" stopOpacity="0.16" />
            <stop offset="1" stopColor="#289694" stopOpacity="0.3" />
          </linearGradient>
          {/* The sunset's glow reflected on the far side of the water. */}
          <linearGradient id="gp-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff9e78" stopOpacity="0.5" />
            <stop offset="0.3" stopColor="#ffc890" stopOpacity="0.14" />
            <stop offset="0.5" stopColor="#ffc890" stopOpacity="0" />
          </linearGradient>
          {/* The steep wall shading the floor's edge, more on the near side. */}
          <radialGradient id="gp-wall" cx="0.5" cy="0.5" r="0.5" fy="0.46">
            <stop offset="0.86" stopColor="#123c44" stopOpacity="0" />
            <stop offset="1" stopColor="#123c44" stopOpacity="0.36" />
          </radialGradient>
          {/* The pan's shadow in the river around it, as the scene draws under Nugs' pan. */}
          {/* The pan's outer wall, seen just below the rim as on the river pan: dark steel. */}
          <linearGradient id="gp-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.5" stopColor="#5a6268" />
            <stop offset="0.8" stopColor="#3e454b" />
            <stop offset="1" stopColor="#2a3036" />
          </linearGradient>
          <radialGradient id="gp-shadow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.8" stopColor="#05262e" stopOpacity="0.55" />
            <stop offset="0.9" stopColor="#05262e" stopOpacity="0.3" />
            <stop offset="1" stopColor="#05262e" stopOpacity="0" />
          </radialGradient>
          <pattern id="gp-sand" patternUnits="userSpaceOnUse" width="40" height="40">
            <rect width="40" height="40" fill="#c99a5c" />
            <ellipse cx="12" cy="10" rx="12" ry="5" fill="#e2bc78" />
            <circle cx="28" cy="26" r="3" fill="#9a8e78" stroke="#2a2420" />
          </pattern>
          {filters.map((_, k) => (
            <mask key={`m${k}`} id={`gp-ring-${k}`} maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="408">
              <path d={wobbleRing(ringMid(k), k * 1.7 + 0.4)} fill="none" stroke="#fff" strokeWidth={BAND + 3} />
            </mask>
          ))}
          <mask id="gp-vein-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="408">
            <path d={wobbleRing(VEIN - 1, 2.2)} fill="#fff" />
          </mask>
          <clipPath id="gp-floor-clip">
            <circle cx={C} cy={C} r={FLOOR + 1} />
          </clipPath>
          <radialGradient id="gp-gold" cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" stopColor="#fff3b0" />
            <stop offset="0.45" stopColor="#ffd34d" />
            <stop offset="1" stopColor="#c97a0e" />
          </radialGradient>
          <radialGradient id="gp-glint" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fff3c4" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
          </radialGradient>
          {filters.map((f, k) => (
            <path key={`t${k}`} id={`gp-top-${k}`} d={topArc(ringMid(k) - ruleFont(k, f.rule) * 0.34)} />
          ))}
          {filters.map((_, k) => (
            <path key={`b${k}`} id={`gp-bottom-${k}`} d={bottomArc(ringMid(k) + STONE_FONT * 0.34)} />
          ))}
        </defs>

        {/* In the river: the pan's shadow in the water, ripples spreading from it, foam where the water meets the rim. */}
        <circle cx={C} cy={C + 14} r={224} fill="url(#gp-shadow)" />
        {!reduced && [0, 1, 2].map((k) => <circle key={`rip${k}`} className="ripple" cx={C} cy={C + 8} r={202} style={{ animationDelay: `${-k * 2.2}s` }} />)}
        <circle cx={C} cy={C + BODY} r={197.5} fill="url(#gp-body)" stroke="#141018" strokeWidth={3} />
        <circle className="foam" cx={C} cy={C + BODY + 1} r={199.2} />

        {/* Under the water: the steel floor, then the bed of sand on it, ring by ring. */}
        <circle cx={C} cy={C} r={FLOOR + 1} fill="url(#gp-floor)" />
        {rings.map(({ k, now, was }) => (
          <g key={`sand-${k}-${n}`}>
            {/* Sand washes off (swirling round the pan) as the nugget first reaches the ring. */}
            {was === 'silted' && now !== 'silted' && sand(k, 'rinse', delay(sieveAt(k) - 150))}
            {now === 'silted' && !revealed && sand(k, '')}
            {now === 'silted' && revealed && sand(k, 'rinse', delay(260 + (k - shown) * 180))}
          </g>
        ))}
        {/* The vein: the black sand in the middle of the same bed, and a pile of gold once struck. */}
        <path d={wobbleRing(VEIN - 1, 2.2)} fill="none" stroke="#2a2420" strokeOpacity={0.55} strokeWidth={2.4} />
        {art ? <image href={art.bed} {...box} mask="url(#gp-vein-mask)" /> : <circle cx={C} cy={C} r={VEIN} fill="#3c342e" />}
        <g key={`vein-${n}`} className={`vein${struck ? ' struck' : ''}${example ? ' shown' : ''}`} style={delay(sieveAt(FILTER_COUNT))}>
          <g className="flecks">
            <circle cx={C - 22} cy={C - 14} r={1.3} />
            <circle cx={C + 17} cy={C - 26} r={1.1} />
            <circle cx={C + 26} cy={C + 12} r={1.3} />
            <circle cx={C - 8} cy={C + 27} r={1.1} />
          </g>
          {(struck || example) &&
            (art ? (
              <g className="vein-gold">
                <image href={art.gold} x={C - VEIN} y={C - VEIN} width={VEIN * 2} height={VEIN * 2} mask="url(#gp-vein-mask)" />
              </g>
            ) : (
              <g className="vein-gold">
                <circle cx={C} cy={C} r={VEIN - 1.5} fill="url(#gp-gold)" opacity={0.9} />
                {NUGGETS.map(([dx, dy, s], i) => (
                  <ellipse key={i} cx={C + dx} cy={C + dy} rx={s} ry={s * 0.78} fill="url(#gp-gold)" stroke="#6b3e06" strokeWidth={1.4} />
                ))}
              </g>
            ))}
        </g>

        {/* The water: turquoise over the bed, the sunset glowing on its far side, the wall's shade at its edge. */}
        <circle cx={C} cy={C} r={FLOOR + 1} fill="url(#gp-water)" />
        <circle cx={C} cy={C} r={FLOOR + 1} fill="url(#gp-sky)" />
        <circle cx={C} cy={C} r={FLOOR + 1} fill="url(#gp-wall)" />
        <circle cx={C} cy={C} r={VEIN + 0.5} fill="none" stroke="#ffd34d" strokeOpacity={0.35} strokeWidth={1} strokeDasharray="2 5" />
        {/* Its surface: the sun glittering in a column on the far side, sparkles coming and going, and the water's edge sloshing against the wall. */}
        <g clipPath="url(#gp-floor-clip)" className="surface">
          <g className="glitter">
            {GLITTER.map(([x, y, w], i) => (
              <line key={i} x1={x - w} y1={y} x2={x + w} y2={y} style={{ animationDelay: `${-((i * 0.37) % 2.4)}s` }} />
            ))}
          </g>
          <g className="sparkles">
            {SPARKLES.map(([x, y], i) => (
              <line key={i} x1={x - 6} y1={y} x2={x + 6} y2={y} style={{ animationDelay: `${-i * 0.9}s` }} />
            ))}
          </g>
          <g className="slosh">
            <path d={`M ${at(FLOOR - 6, 198)} A ${FLOOR - 6} ${FLOOR - 6} 0 0 1 ${at(FLOOR - 6, 342)}`} fill="none" stroke="#dffff6" strokeOpacity={0.85} strokeWidth={1.8} strokeLinecap="round" />
            <path d={`M ${at(FLOOR - 13, 214)} A ${FLOOR - 13} ${FLOOR - 13} 0 0 1 ${at(FLOOR - 13, 296)}`} fill="none" stroke="#dffff6" strokeOpacity={0.4} strokeWidth={1.2} strokeLinecap="round" />
            <path d={`M ${at(FLOOR - 5, 30)} A ${FLOOR - 5} ${FLOOR - 5} 0 0 1 ${at(FLOOR - 5, 150)}`} fill="none" stroke="#dffff6" strokeOpacity={0.3} strokeWidth={1.2} strokeLinecap="round" strokeDasharray="10 7" />
          </g>
        </g>

        {/* Over the water: each ring's colour, its rule, the answers it caught, its riffle and badge. */}
        {rings.map(({ f, k, now, was, late }) => {
          const open = k < shown || revealed
          const flash = !latest || late ? null : k < latest.passed ? 'pass' : k === latest.passed ? 'caught' : null
          const caught = game.pans.filter((p) => p.passed === k).map((p) => name(p.answerId))
          const [bx, by] = xy(ringMid(k), BADGE_AT)
          return (
            <g key={`${k}-${n}`} className={`ring ${late && revealed ? 'late' : now}${flash === 'caught' ? ' caught' : ''}`} style={delay(sieveAt(k))}>
              {/* Red under the rule that's catching your answers; it fades once one gets through. */}
              {now === 'blocking' && <circle className={`tint${was !== 'blocking' ? ' in' : ''}`} cx={C} cy={C} r={ringMid(k)} strokeWidth={BAND} />}
              {was === 'blocking' && now === 'cleared' && <circle className="tint out" cx={C} cy={C} r={ringMid(k)} strokeWidth={BAND} />}
              {flash && <circle className={`flash ${flash}`} cx={C} cy={C} r={ringMid(k)} strokeWidth={BAND} />}
              {open && (
                <text className="rule" fontSize={ruleFont(k, f.rule)}>
                  <textPath href={`#gp-top-${k}`} startOffset="50%" textAnchor="middle">
                    {f.rule}
                  </textPath>
                </text>
              )}
              {caught.length > 0 && (
                <text className={`stones${latest?.passed === k ? ' new' : ''}`} fontSize={STONE_FONT}>
                  <textPath href={`#gp-bottom-${k}`} startOffset="50%" textAnchor="middle">
                    {stoneText(k, caught)}
                  </textPath>
                </text>
              )}
              {/* The riffle: a ridge pressed into the pan between this ring and the next, lit in the ring's colour. */}
              <circle className="ridge" cx={C} cy={C} r={ringMid(k) - BAND / 2} />
              <circle className="ridge-lit" cx={C} cy={C} r={ringMid(k) - BAND / 2 - 1.5} />
              {(now === 'cleared' || now === 'blocking') && !(late && revealed) && (
                <g className={`badge ${now}${was !== now ? ' in' : ''}`} transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)})`}>
                  <circle r={8.6} />
                  <path d={now === 'cleared' ? 'M -3.8 0.2 L -1.2 2.9 L 4 -2.8' : 'M -3 -3 L 3 3 M 3 -3 L -3 3'} />
                </g>
              )}
            </g>
          )
        })}

        {/* The rolled steel rim, drawn as the river pan's is: outlined, lit along the far side, its inner lip shaded on the near side. */}
        <circle cx={C} cy={C} r={192} fill="none" stroke="url(#gp-rim)" strokeWidth={11} />
        <path d={`M ${at(194.5, 196)} A 194.5 194.5 0 0 1 ${at(194.5, 344)}`} fill="none" stroke="#f0f6fa" strokeOpacity={0.75} strokeWidth={1.6} strokeLinecap="round" />
        <path d={`M ${at(188, 14)} A 188 188 0 0 1 ${at(188, 166)}`} fill="none" stroke="#3c4248" strokeOpacity={0.8} strokeWidth={1.4} strokeLinecap="round" />
        <circle cx={C} cy={C} r={186.2} fill="none" stroke="#1e1418" strokeOpacity={0.7} strokeWidth={1.6} />
        <circle cx={C} cy={C} r={197.5} fill="none" stroke="#1e1418" strokeWidth={3} />
        <circle cx={128} cy={30} r={26} fill="url(#gp-glint)" />

        {/* The latest pan: a nugget dropped on the outer ring, rolling in. */}
        {latest && (
          <g key={`nugget-${n}`} transform={`translate(${C - ringMid(0)} ${C})`}>
            <g className="nugget-drop">
              <g className="nugget-roll" style={{ '--to': `${roll}px`, '--t': `${Math.max(1, latest.passed) * SIEVE_MS}ms` } as CSSProperties}>
                {art ? (
                  <image className="nugget" href={art.nugget} x={-11} y={-11} width={22} height={22} style={delay(sieveAt(Math.min(latest.passed, FILTER_COUNT)) + 80)} />
                ) : (
                  <ellipse className="nugget" rx={7.5} ry={6.2} style={delay(sieveAt(Math.min(latest.passed, FILTER_COUNT)) + 80)} />
                )}
              </g>
            </g>
          </g>
        )}
      </svg>
      {veinName && (
        <div className={`vein-label${struck ? ' struck' : ' shown'}`} style={delay(struck ? sieveAt(FILTER_COUNT) : 300)}>
          <span className="vein-name">{veinName}</span>
          {struck && <span className="vein-plus">+{formatGold(game.gold)}</span>}
        </div>
      )}
      <ol className="sr-only">
        {filters.map((f, k) => {
          const caught = game.pans.filter((p) => p.passed === k).map((p) => name(p.answerId))
          const st = stateOf(k, game.pans)
          return <li key={k}>{k < shown || revealed ? `Ring ${k + 1}: ${f.rule}${st === 'cleared' ? ', passed' : st === 'blocking' ? ', not passed yet' : ''}${caught.length ? `. Caught: ${caught.join(', ')}` : ''}` : `Ring ${k + 1}: hidden`}</li>
        })}
        <li>{veinName ? `The vein: ${veinName}` : 'The vein'}</li>
      </ol>
    </section>
  )
}
