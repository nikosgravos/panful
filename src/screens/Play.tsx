import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { SIEVE_MS, sieveAt } from '../audio/cues'
import { FILTER_COUNT, PAN_COUNT, bestPassed, panTimeMs, checkPan, formatGold, pickShare, sievesShown, type Day, type GameState, type PuzzleContext } from '../engine'
import { AnswerBar } from '../ui/AnswerBar'
import { FINE_POINTER, useAutocorrect, useReducedMotion, useWide } from '../ui/hooks'
import { goldButton } from '../ui/pixel'
import { MiniPan } from '../ui/MiniPan'
import { SoundButton } from '../ui/SoundButton'
import { ANCHOR_FOOT, ANCHOR_HAT, sceneAnchor } from '../scene/anchor'
import { GOLD_SPREAD, PAN_BAND, PAN_C, PAN_FLOOR, PAN_VEIN, RING_BOX, VEIN_BOX, VEIN_SEED, panArt, panRingMid, wobbleRingPath } from './panArt'
import { RIPPLE_BOTTOM, RIPPLE_BOX, SURFACE_BOX, boxStyle, usePanWater, type Flecks } from './panWater'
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
  /** The pan's time ran out with nothing fair typed: the round is over. */
  onTimeout: () => void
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
export function Play({ day, round, games, ctx, game, nextReady, onPan, onTimeout, onNext }: PlayProps) {
  const { puzzle } = ctx
  const [value, setValue] = useState('')
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)
  const noun = answerNoun(puzzle.prompt)
  const correction = useAutocorrect(ctx, value, game)
  const reduced = useReducedMotion()
  const inputRef = useRef<HTMLInputElement>(null)
  const promptRef = useRef<HTMLHeadingElement>(null)
  usePromptFit(promptRef, puzzle.prompt)
  const last = round + 1 >= day.rounds.length

  // While an answer washes down, the next one waits; once the round is done, the whole sluice is
  // rinsed and the way on appears.
  const n = game.pans.length
  const latest = game.pans.at(-1)
  const [settled, setSettled] = useState(n)
  const busy = settled !== n
  const [over, setOver] = useState(game.status === 'done')
  // A new round resets just this: the screen stays mounted, so the pan keeps its layers, pictures
  // and canvases instead of being rebuilt (a stutter as each round came in).
  const [shownRound, setShownRound] = useState(round)
  if (shownRound !== round) {
    setShownRound(round)
    setValue('')
    setNote(null)
    setSettled(n)
    setOver(game.status === 'done')
  }
  const panning = game.status === 'panning'
  useEffect(() => {
    if (!latest) return
    const strike = latest.passed >= FILTER_COUNT
    const washed = reduced || latest.timedOut ? 0 : sieveAt(Math.min(latest.passed, FILTER_COUNT - 1)) + 260
    const timers = [
      window.setTimeout(() => setSettled(n), washed),
    ]
    if (game.status === 'done') timers.push(window.setTimeout(() => setOver(true), reduced ? 200 : strike ? sieveAt(FILTER_COUNT) + STRIKE_PAUSE_MS : washed + DRY_PAUSE_MS))
    return () => timers.forEach((t) => window.clearTimeout(t))
    // Once per pan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n])

  // Time's up: a fair answer already typed still counts; otherwise the round ends.
  const expire = useRef(() => {})
  useEffect(() => {
    expire.current = () => {
      const t = readTyped(ctx, value, game)
      setValue('')
      if (t.kind === 'match' && checkPan(game, ctx, t.answer.id).ok) {
        setNote(null)
        onPan(t.answer.id)
      } else {
        setNote({ text: "Time's up: the round is over", error: true })
        onTimeout()
      }
    }
  })
  const onExpire = useCallback(() => expire.current(), [])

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
          <h1 id="prompt" ref={promptRef} className="sign-prompt">
            {puzzle.prompt}
          </h1>
          <SoundButton size={24} />
        </header>
        <GoldPan ctx={ctx} game={game} revealed={over} />
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section className="dock" aria-label="Your answer">
          <Pips used={n} done={game.status === 'done'} />
          {/* Between pans the timer's row stays, empty: the dock keeps its height, so the river pan
              (stood on the dock) doesn't drop and the scene doesn't redraw its whole background. */}
          {panning ? <PanTimer key={n} ms={panTimeMs(n)} running={!busy} onExpire={onExpire} /> : <div className="pan-timer" aria-hidden style={{ visibility: 'hidden' }}><span className="pan-timer-secs">0:00</span></div>}
          {panning ? (
            <AnswerBar
              value={value}
              onChange={(v) => {
                setValue(v)
                setNote(null)
              }}
              onSubmit={submit}
              submitLabel="Pan"
              placeholder={`Type ${noun.a}…`}
              note={note}
              correction={correction}
              busy={busy}
              inputRef={inputRef}
            />
          ) : (
            <div className={`dock-next${over ? ' appear' : ''}`}>
              {over ? (
                <>
                  <span className="round-gold" aria-label={`${formatGold(game.gold)} gold this round`}>
                    +{formatGold(game.gold)} <small>gold</small>
                  </span>
                  <button type="button" onClick={onNext} disabled={!nextReady} style={{ ...goldButton, height: 42, flex: 1 }}>
                    {last ? 'See result' : 'Next round'}
                  </button>
                </>
              ) : (
                // While the round's last answer washes down, the answer box's place says so.
                <p className="dock-wash">
                  {latest && !latest.timedOut ? (
                    <>
                      <span>Panning</span>
                      <WashName name={ctx.byId.get(latest.answerId)?.name ?? ''} />
                    </>
                  ) : (
                    <b>Out of time</b>
                  )}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  )
}

/** Sizes for the answer being panned, in CSS px: one line from the biggest down to the wrap size, then two lines down to the smallest. */
const WASH_MAX = 22
const WASH_WRAP = 15
const WASH_MIN = 10
/** Its line height (index.css: .dock-wash b), and the 4 px of padding above and below. */
const WASH_LINE = 1.3
const WASH_PAD = 4

/**
 * The answer being panned, in big letters with its trailing dots, always whole: shrunk to fit one
 * line, and a long title ("Joseph and the Amazing Technicolor Dreamcoat") on two smaller lines.
 * Both fit the dock's fixed height.
 */
function WashName({ name }: { name: string }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const set = (size: number, wrap: boolean) => {
      el.style.fontSize = `${size}px`
      el.style.whiteSpace = wrap ? 'normal' : ''
    }
    let size = WASH_MAX
    set(size, false)
    while (size > WASH_WRAP && el.scrollWidth > el.clientWidth) set(--size, false)
    if (el.scrollWidth <= el.clientWidth) return
    // Still too long for one line: two lines, as big as they fit.
    size = WASH_WRAP
    set(size, true)
    const fits = () => el.scrollWidth <= el.clientWidth && el.scrollHeight <= size * WASH_LINE * 2 + WASH_PAD + 1
    while (size > WASH_MIN && !fits()) set(--size, true)
  }, [name])
  return (
    <b ref={ref}>
      {name}
      <i aria-hidden />
    </b>
  )
}

/** The fuse turns red for the last this-many seconds. */
const LOW_SECS = 10

/**
 * The pan's time (`ms` long): a fuse burning down, red for the last few seconds. One per pan (keyed by it).
 * It counts while `running` (not while an answer washes down), and keeps counting when you switch tab
 * or app, so the answers can't be looked up meanwhile: the time is read off the clock, not summed
 * from ticks (a hidden page's timers are slowed down), and caught up the moment the page shows again.
 * The clock lives here, not in the round, so its ticks re-render only this, once a second (the
 * seconds). The fuse and its spark burn down in one smooth animation per stretch of time, run by
 * the GPU: no layout or repaint on any frame, so it stays smooth while the scene is drawing.
 */
function PanTimer({ ms, running, onExpire }: { ms: number; running: boolean; onExpire: () => void }) {
  const [secs, setSecs] = useState(ms / 1000)
  const fuse = useRef<HTMLElement>(null)
  const run = useRef<HTMLElement>(null)
  // Kept across a pause, so the time carries on rather than starting again.
  const left = useRef(ms)
  useEffect(() => {
    if (!running) return
    let remaining = left.current
    let last = performance.now()
    let id = 0
    let burning: Animation[] = []
    // The fuse (scaled from its left end) and the spark (riding a full-width strip) at a share r of the time.
    const at = (r: number) => [{ transform: `scaleX(${r})` }, { transform: `translateX(${(r - 1) * 100}%)` }] as const
    const show = (r: number) => {
      const [f, s] = at(r)
      if (fuse.current) fuse.current.style.transform = f.transform
      if (run.current) run.current.style.transform = s.transform
    }
    const count = () => {
      const now = performance.now()
      remaining = Math.max(0, remaining - (now - last))
      last = now
      left.current = remaining
    }
    // From the time left now, burn smoothly to the end.
    const burn = () => {
      burning.forEach((a) => a.cancel())
      burning = []
      show(remaining / ms)
      if (remaining <= 0) return
      const [f0, s0] = at(remaining / ms), [f1, s1] = at(0)
      const timing: KeyframeAnimationOptions = { duration: remaining, easing: 'linear', fill: 'forwards' }
      for (const [el, frames] of [[fuse.current, [f0, f1]], [run.current, [s0, s1]]] as const) if (el?.animate) burning.push(el.animate([...frames], timing))
    }
    const tick = () => {
      count()
      if (!burning.length) show(remaining / ms)
      setSecs(Math.ceil(remaining / 1000))
      if (remaining === 0) {
        window.clearInterval(id)
        document.removeEventListener('visibilitychange', back)
        onExpire()
      }
    }
    // Back on the page (or leaving it): catch the clock up and burn on from there.
    const back = () => {
      tick()
      burn()
    }
    burn()
    id = window.setInterval(tick, 250)
    document.addEventListener('visibilitychange', back)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', back)
      // Paused (or gone): hold the fuse exactly where the time stands.
      count()
      burning.forEach((a) => a.cancel())
      show(remaining / ms)
    }
  }, [ms, running, onExpire])
  const low = secs <= LOW_SECS && running
  return (
    <div className={`pan-timer${low ? ' low' : ''}${running ? '' : ' paused'}`} role="timer" aria-label={`${secs} seconds left for this pan`}>
      <span className="pan-timer-track" aria-hidden>
        <i ref={fuse} />
        <span ref={run} className="pan-timer-run">
          <b className="pan-timer-spark" />
        </span>
      </span>
      <span className="pan-timer-secs" aria-hidden>
        0:{String(secs).padStart(2, '0')}
      </span>
    </div>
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

/** The pans left: little steel pans of sand and gold resting on the dock; a used one is washed out and tipped over. */
function Pips({ used, done }: { used: number; done: boolean }) {
  return (
    <ol className="pips" aria-label={`${PAN_COUNT - used} of ${PAN_COUNT} pans left`}>
      {Array.from({ length: PAN_COUNT }, (_, i) => (
        <li key={i} className={i < used ? 'used' : i === used && !done ? 'next' : undefined}>
          <MiniPan empty={i < used} />
        </li>
      ))}
    </ol>
  )
}


// The pan, seen from above, in viewBox units: the same light steel pan as the one in the river, with
// turquoise water in it. Five rings of sand and gravel (sieve 1 on the outside, sieve 5 inside it)
// round the vein of black sand and gold in the middle, where gold settles in a real pan.
const C = PAN_C
const FLOOR = PAN_FLOOR
const VEIN = PAN_VEIN
const BAND = PAN_BAND
const ringMid = panRingMid
/** An SVG element's position over a box of the pan's art. */
const svgBox = ([x, y, width, height]: readonly number[]) => ({ x, y, width, height })
/**
 * Rules run along the top half of their ring, centred over the top; the answers it caught along the
 * bottom, centred under it; the badges in a level row just below 3 o'clock, clear of the rules' ends.
 */
const RULE_SPAN = 180
const STONE_SPAN = 128
const BADGE_Y = 18
const RULE_FONT = 18
const STONE_FONT = 14
/** Before the rules' typewriter font (Special Elite) has loaded: a safe guess at its width per letter, in ems. */
const RULE_EM = 0.64
/** A rule's baseline sits this many ems inside its ring's middle (so the letters straddle it). */
const RULE_SINK = 0.34
/** A rule fills at most this share of its arc: room for its dark outline and a little air at each end. */
const RULE_FILL = 0.92

const at = (r: number, deg: number) => `${(C + r * Math.cos((deg * Math.PI) / 180)).toFixed(2)} ${(C + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`
/** An arc over the top, 9 o'clock to 3 o'clock, left to right (text on it reads upright, its top outwards). */
const topArc = (r: number) => `M ${at(r, -90 - RULE_SPAN / 2)} A ${r} ${r} 0 0 1 ${at(r, -90 + RULE_SPAN / 2)}`
/** An arc under the bottom, left to right (text on it reads upright, its top inwards). */
const bottomArc = (r: number) => `M ${at(r, 90 + STONE_SPAN / 2)} A ${r} ${r} 0 0 0 ${at(r, 90 - STONE_SPAN / 2)}`
const arcLength = (r: number, span: number) => (Math.PI * r * span) / 180

/** Each rule's width in ems, measured in the loaded font (so a wide W or M counts as wide). */
const ruleEms = new Map<string, number>()
let measure: CanvasRenderingContext2D | null | undefined
function ruleWidthEm(rule: string): number {
  const known = ruleEms.get(rule)
  if (known !== undefined) return known
  const guess = rule.length * RULE_EM
  if (typeof document === 'undefined' || !document.fonts?.check("16px 'Special Elite'")) return guess
  measure ??= document.createElement('canvas').getContext('2d')
  if (!measure) return guess
  measure.font = "100px 'Special Elite'"
  const em = measure.measureText(rule).width / 100
  ruleEms.set(rule, em)
  return em
}

/**
 * A rule's font size: as big as fits along the arc it's written on. That arc is a little inside
 * the ring's middle, by RULE_SINK ems, so a bigger font has less room: solving
 * size × width ≤ fill × span × (middle − sink × size) for the size.
 */
const ruleFont = (k: number, rule: string) => {
  const c = (Math.PI * RULE_SPAN * RULE_FILL) / 180
  return Math.min(RULE_FONT, (c * ringMid(k)) / (ruleWidthEm(rule) + RULE_SINK * c))
}
/** The radius of the arc a rule is written on. */
const ruleArc = (k: number, rule: string) => ringMid(k) - ruleFont(k, rule) * RULE_SINK

/** Re-renders once the web fonts have loaded, so the rules are measured in their real font. */
function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || document.fonts?.status === 'loaded')
  useEffect(() => {
    if (ready) return
    let live = true
    void document.fonts?.ready.then(() => live && setReady(true))
    return () => {
      live = false
    }
  }, [ready])
  return ready
}

/** The answers a ring caught, newest first, as many as fit along its bottom ("+2 · …" for the rest). */
function stoneText(k: number, names: string[]): string {
  const room = Math.floor(arcLength(ringMid(k), STONE_SPAN) / (STONE_FONT * 0.46))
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
/** How far the pan's outer wall shows below its rim (the river pan is seen from a little above, so is this one). */
const BODY = 6

/** The black sand's uneven edge. */
const VEIN_EDGE = wobbleRingPath(VEIN - 1, VEIN_SEED)

/** The smallest the prompt shrinks to stay on one line; past that it wraps, a little smaller still. */
const PROMPT_MIN_PX = 15
const PROMPT_WRAP_PX = 17
const PROMPT_TWO_MIN_PX = 13

/**
 * Keeps the sign one line tall where it can, so a longer prompt doesn't push the pan down onto Nugs:
 * a prompt that would wrap shrinks to fit (down to PROMPT_MIN_PX); one too long even then wraps onto
 * two tighter lines, at most PROMPT_WRAP_PX.
 */
function usePromptFit(ref: React.RefObject<HTMLElement | null>, text: string) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      const s = el.style
      s.fontSize = ''; s.lineHeight = ''; s.whiteSpace = 'nowrap'
      const base = parseFloat(getComputedStyle(el).fontSize)
      const room = el.clientWidth, need = el.scrollWidth
      s.whiteSpace = ''
      if (need <= room || !room) return
      const one = Math.floor(base * (room / need) * 0.98 * 2) / 2
      if (one >= PROMPT_MIN_PX) { s.fontSize = `${one}px`; s.whiteSpace = 'nowrap'; return }
      // Two lines, as big as fit (down to PROMPT_TWO_MIN_PX).
      s.lineHeight = '1.05'
      for (let f = Math.min(base, PROMPT_WRAP_PX); ; f -= 0.5) {
        s.fontSize = `${f}px`
        if (f <= PROMPT_TWO_MIN_PX || el.getBoundingClientRect().height <= f * 1.05 * 2 + 1) break
      }
    }
    fit()
    // Again once the sign's font has loaded, and whenever its width changes.
    let width = el.clientWidth
    const ro = new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; fit() } })
    ro.observe(el)
    let live = true
    void document.fonts?.ready.then(() => { if (live) fit() })
    return () => { live = false; ro.disconnect() }
  }, [ref, text])
}

/** The smallest the pan gets on a phone. */
const PAN_MIN_PX = 200

/**
 * On phones Nugs stands in the river pan right on top of the dock (the scene is told where it is),
 * and the gold pan fills the room between the sign and Nugs' hat. Everything is measured in the
 * game's own box, never the window: a phone's keyboard and toolbars change the window's height,
 * and the pan mustn't jump while you type. While the answer box has focus nothing moves at all,
 * unless the phone turns. On wide screens the CSS sizes the pan.
 */
function usePanFit(ref: React.RefObject<HTMLElement | null>): number | undefined {
  const wide = useWide()
  const [size, setSize] = useState<number>()
  useLayoutEffect(() => {
    const el = ref.current
    const ui = el?.closest('.layout-ui')
    const stage = el?.closest('.layout')
    if (wide) sceneAnchor.floor = null
    if (wide || !el || !ui || !stage) return
    let width = -1
    const fit = () => {
      const dock = ui.querySelector('.dock')
      if (!dock || !el.parentElement) return
      if (document.activeElement instanceof HTMLInputElement && stage.clientWidth === width) return
      width = stage.clientWidth
      const top = stage.getBoundingClientRect().top
      // The scene's scale (drawScene.ts: 130 × 281 units filling the game's box).
      const u = Math.min(stage.clientWidth / 130, stage.clientHeight / 281)
      const floor = dock.getBoundingClientRect().top - top
      sceneAnchor.floor = floor
      const hat = floor - (ANCHOR_FOOT - ANCHOR_HAT) * u
      // Down to the lowest ripple, which stays clear of Nugs' hat (and the river's own ripples below it).
      const room = (hat - (el.getBoundingClientRect().top - top) - 4) * (400 / RIPPLE_BOTTOM)
      setSize(Math.floor(Math.max(PAN_MIN_PX, Math.min(el.parentElement.clientWidth, room))))
    }
    // Now, before the scene draws its next frame (or it would draw the river once without the
    // floor and again with it); then the observer reports on every change.
    fit()
    const ro = new ResizeObserver(fit)
    for (const box of [stage, ui, el.parentElement, ui.querySelector('.dock')]) if (box) ro.observe(box)
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [wide, ref])
  return wide ? undefined : size
}

/** Only re-renders when the round changes (a pan, the reveal), not as you type. */
export const GoldPan = memo(function GoldPan({ ctx, game, revealed = false }: { ctx: PuzzleContext; game: GameState; revealed?: boolean }) {
  const { filters } = ctx.puzzle
  const art = panArt()
  const reduced = useReducedMotion()
  // The rules are fitted to their rings in their real font, once it has loaded.
  const fontsReady = useFontsReady()
  const ref = useRef<HTMLElement>(null)
  const size = usePanFit(ref)
  const n = game.pans.length
  const latest = game.pans.at(-1)
  const before = game.pans.slice(0, -1)
  const shown = sievesShown(game)
  const name = (id: string) => ctx.byId.get(id)?.name ?? id
  const struck = !!latest && latest.passed >= FILTER_COUNT
  // A dry round shows what would have struck, the vein's best-known answer, written on bare water.
  const example = !struck && revealed ? [...ctx.vein].sort((a, b) => pickShare(ctx, b) - pickShare(ctx, a))[0] : undefined
  const veinName = struck ? name(latest.answerId) : example ? name(example) : ''
  // The nugget starts on the outer ring, at nine o'clock, and rolls in one ring per sieve.
  const roll = latest && !latest.timedOut ? (struck ? ringMid(0) : BAND * latest.passed) : 0
  /** A ring of the sand bed: the painted bed cut to the ring's uneven outline (panArt.ts), with a dark crest at its edges like the heap under Nugs. */
  const sand = (k: number) =>
    art ? (
      <image className="sand" href={art.rings[k]} {...svgBox(RING_BOX)} />
    ) : (
      <circle className="sand flat" cx={C} cy={C} r={ringMid(k)} strokeWidth={BAND + 0.6} />
    )
  const rings = filters.map((f, k) => {
    const now = stateOf(k, game.pans)
    return { f, k, now, was: latest ? stateOf(k, before) : now, late: k >= shown }
  })
  // Sand washes off a ring (swirling round the pan) as the nugget first reaches it, and off every
  // ring left once the round is over. A ring washing off is on a layer of its own, so its swirl
  // moves the layer instead of repainting the pan. Washing rings are always outside the ones still
  // under sand, so they sit below them, as in one picture.
  const rinsing = rings.flatMap(({ k, now, was }) =>
    was === 'silted' && now !== 'silted' ? [{ k, d: sieveAt(k) - 150 }] : now === 'silted' && revealed ? [{ k, d: 260 + (k - shown) * 180 }] : [],
  )
  const silted = rings.filter(({ now }) => now === 'silted' && !revealed).map(({ k }) => k)

  // The moving water, on two canvases between the pan's still layers (panWater.ts).
  const ripplesRef = useRef<HTMLCanvasElement>(null)
  const surfaceRef = useRef<HTMLCanvasElement>(null)
  const flecks = useRef<Flecks>({ since: null, goldAt: null })
  // The flecks twinkle from each new pan (the vein was redrawn for it), hide once it strikes, and
  // fade under the gold shown at the end of a dry round.
  useLayoutEffect(() => {
    flecks.current = { since: struck ? null : performance.now() / 1000, goldAt: null }
  }, [n, struck])
  useLayoutEffect(() => {
    flecks.current = { ...flecks.current, goldAt: example ? performance.now() / 1000 : null }
  }, [example])
  usePanWater(ref, ripplesRef, surfaceRef, flecks, reduced)

  return (
    <section ref={ref} className="goldpan" aria-label="The pan" style={size ? { width: size } : undefined}>
      <svg className="gp-layer" viewBox="0 0 400 408" aria-hidden>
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
            <path key={`t${k}-${fontsReady}`} id={`gp-top-${k}`} d={topArc(ruleArc(k, f.rule))} />
          ))}
          {filters.map((_, k) => (
            <path key={`b${k}`} id={`gp-bottom-${k}`} d={bottomArc(ringMid(k) + STONE_FONT * 0.34)} />
          ))}
        </defs>

        {/* In the river: the pan's shadow in the water, ripples spreading from it, foam where the water meets the rim. */}
        <circle cx={C} cy={C + 14} r={224} fill="url(#gp-shadow)" />
      </svg>
      {/* In the river: ripples spreading from the pan (panWater.ts). */}
      {!reduced && <canvas ref={ripplesRef} className="gp-water" style={boxStyle(RIPPLE_BOX)} aria-hidden />}
      <svg className="gp-layer" viewBox="0 0 400 408" aria-hidden>
        <circle cx={C} cy={C + BODY} r={197.5} fill="url(#gp-body)" stroke="#141018" strokeWidth={3} />
        {/* Under the water: the steel floor, then the bed of sand on it, ring by ring. */}
        <circle cx={C} cy={C} r={FLOOR + 1} fill="url(#gp-floor)" />
      </svg>
      {/* A plain picture, so its swirl only moves it: nothing is repainted. */}
      {!reduced && art && rinsing.map(({ k, d }) => <img key={`rinse-${k}-${n}`} className="gp-rinse" src={art.rings[k]} alt="" style={{ ...boxStyle(RING_BOX), ...delay(d) }} aria-hidden />)}
      <svg className="gp-layer" viewBox="0 0 400 408" aria-hidden>
        {silted.map((k) => (
          <g key={k}>{sand(k)}</g>
        ))}
        {/* The vein: the black sand in the middle of the same bed, and a pile of gold once struck. */}
        {/* Struck, the black sand washes away under the gold, leaving only the gold in the pan. At the end
            of a dry round it washes away too, leaving just water: no gold, only the name of what would
            have struck. */}
        <g className={`vein-sand${struck || example ? ' gone' : ''}`} style={delay(struck ? sieveAt(FILTER_COUNT) : 300)}>
          <path d={VEIN_EDGE} fill="none" stroke="#2a2420" strokeOpacity={0.55} strokeWidth={2.4} />
          {art ? <image href={art.vein} {...svgBox(VEIN_BOX)} /> : <circle cx={C} cy={C} r={VEIN} fill="#3c342e" />}
        </g>
        {/* (Its gold flecks are drawn with the water's surface, tinted by the water.) */}
        <g key={`vein-${n}`} className={`vein${struck ? ' struck' : ''}`} style={delay(sieveAt(FILTER_COUNT))}>
          {struck &&
            (art ? (
              <g className="vein-gold">
                <image href={art.gold} x={C - VEIN * GOLD_SPREAD} y={C - VEIN * GOLD_SPREAD} width={VEIN * GOLD_SPREAD * 2} height={VEIN * GOLD_SPREAD * 2} />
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
        {/* The vein's faint edge, until gold covers it. */}
        {!struck && !example && <circle cx={C} cy={C} r={VEIN + 0.5} fill="none" stroke="#ffd34d" strokeOpacity={0.35} strokeWidth={1} strokeDasharray="2 5" />}
      </svg>
      {/* Its surface: the sun glittering in a column on the far side, sparkles coming and going, the water's edge sloshing against the wall, and foam outside on the waterline (panWater.ts). */}
      <canvas ref={surfaceRef} className="gp-water" style={boxStyle(SURFACE_BOX)} aria-hidden />
      <svg className="gp-layer" viewBox="0 0 400 408" aria-hidden>
        {/* Over the water: each ring's colour, its rule, the answers it caught, its riffle and badge. */}
        {rings.map(({ f, k, now, was, late }) => {
          const open = k < shown || revealed
          const flash = !latest || late || latest.timedOut ? null : k < latest.passed ? 'pass' : k === latest.passed ? 'caught' : null
          const caught = game.pans.filter((p) => p.passed === k && !p.timedOut).map((p) => name(p.answerId))
          const bx = C + Math.sqrt(ringMid(k) ** 2 - BADGE_Y ** 2), by = C + BADGE_Y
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
                // The position stays on an outer group: the pop-in animates a CSS transform, which would
                // replace a transform attribute on the same element and draw the badge at the pan's corner.
                <g transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)})`}>
                  <g className={`badge ${now}${was !== now ? ' in' : ''}`}>
                    <circle r={8.6} />
                    <path d={now === 'cleared' ? 'M -3.8 0.2 L -1.2 2.9 L 4 -2.8' : 'M -3 -3 L 3 3 M 3 -3 L -3 3'} />
                  </g>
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
        {latest && !latest.timedOut && (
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
          const caught = game.pans.filter((p) => p.passed === k && !p.timedOut).map((p) => name(p.answerId))
          const st = stateOf(k, game.pans)
          return <li key={k}>{k < shown || revealed ? `Ring ${k + 1}: ${f.rule}${st === 'cleared' ? ', passed' : st === 'blocking' ? ', not passed yet' : ''}${caught.length ? `. Caught: ${caught.join(', ')}` : ''}` : `Ring ${k + 1}: hidden`}</li>
        })}
        <li>{veinName ? `The vein: ${veinName}` : 'The vein'}</li>
      </ol>
    </section>
  )
})
