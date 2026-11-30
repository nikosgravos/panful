import { useEffect, useRef, useState } from 'react'
import { TIER_NAME, checkRepan, filterPay, formatGold, nextPay, poolFunnel, receiptFor, summarize, type GameState, type PuzzleContext } from '../engine'
import { AnswerBar, PayChip } from '../ui/AnswerBar'
import { useStopwatch } from '../ui/hooks'
import { Hud } from '../ui/Hud'
import { FONT, buttonReset, darkButton, goldButton, label, parchment, walnut } from '../ui/pixel'
import { TIER_COLOR } from '../ui/tiers'
import { NextFilter, RevealedSides, Track } from '../ui/Track'
import { answerNoun, notInPool, readTyped, whyNot } from '../ui/typed'

export interface ShakeProps {
  ctx: PuzzleContext
  game: GameState
  /** Moves carry `elapsedMs`, the time taken over the answer, for the pay clock. */
  onHold: (elapsedMs: number) => void
  onRepan: (answerId: string, elapsedMs: number) => void
  onSalvage: (answerId: string, elapsedMs: number) => void
  onGiveUp: () => void
  onClaim: () => void
  onFinish: () => void
}

type Note = { text: string; error: boolean } | null

/** One reveal, reused for filters 1–5. Remounted (key = reveals so far) for each one. No timers. */
export function Shake({ ctx, game, onHold, onRepan, onSalvage, onGiveUp, onClaim, onFinish }: ShakeProps) {
  const { puzzle } = ctx
  const slipRef = useRef<HTMLElement>(null)
  const [trackOpen, setTrackOpen] = useState(false)
  const n = game.revealed
  const k = n - 1
  const filter = puzzle.filters[k]
  const sum = summarize(game, ctx)
  const name = sum.answer?.name ?? ''
  const reveal = game.log.find((e) => e.type === 'reveal' && e.filterIndex === k)
  const passed = reveal?.type === 'reveal' && reveal.survived

  useEffect(() => {
    slipRef.current?.focus({ preventScroll: true })
    // A small tick on phones as the filter lands: one for stayed in, two for a miss.
    const touch = window.matchMedia?.('(pointer: coarse)').matches
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (touch && !calm && 'vibrate' in navigator) navigator.vibrate(passed ? 12 : [28, 60, 28])
    // Once per reveal (the screen remounts for each filter).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const salvageEvent = game.log.find((e) => e.type === 'salvage' && e.filterIndex === k)
  const salvaged = salvageEvent?.type === 'salvage' && salvageEvent.ok
  const missedAnswer = reveal?.type === 'reveal' ? ctx.byId.get(reveal.answerId) : undefined

  const stamp =
    passed && reveal.type === 'reveal'
      ? { text: `Passed +${formatGold(reveal.gold)}`, color: '#1f5a2a' }
      : salvaged
        ? { text: `Rescued +${formatGold(salvageEvent.gold)}`, color: '#1d7f78' }
        : { text: 'Missed', color: '#a1301f' }
  const funnel = poolFunnel(ctx)
  const detail = passed
    ? `${name} stays in · ${funnel[n].toLocaleString('en-US')} answers left`
    : salvaged && salvageEvent.to
      ? `Rescued with ${ctx.byId.get(salvageEvent.to)?.name} (half pay)`
      : missedAnswer
        ? receiptFor(filter, missedAnswer)
        : ''

  return (
    <>
      <div className="nugget">
        <span style={{ ...label('#3a1a1e', 11), padding: '4px 8px', background: '#f3dfb4', boxShadow: 'inset 0 0 0 2px #7a4c22' }}>{name}</span>
        <span style={{ width: 2, height: 22, background: '#3a1a1e' }} />
      </div>

      <div className="layout-col layout-top">
        <Hud ctx={ctx} game={game} />
        <section ref={slipRef} tabIndex={-1} aria-label={`Filter ${n}, ${filter.label}: stays in: ${filter.sides.pass}`} style={{ ...parchment, display: 'flex', flexDirection: 'column', gap: 7, padding: '9px 12px 10px', outline: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span style={label('#7a4c22', 11)}>
              Filter {n}/{puzzle.filters.length} · {filter.label}
            </span>
            <span key={stamp.text} className="stamp" style={{ ...label(stamp.color, 13), flex: 'none', fontWeight: 600, padding: '1px 7px', border: `2px solid ${stamp.color}`, transform: 'rotate(-4deg)' }}>
              {stamp.text}
            </span>
          </div>
          <RevealedSides puzzle={puzzle} index={k} />
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
            <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 13, lineHeight: 1.3, color: '#5a3a2a' }}>{detail}</p>
            {n > 1 && (
              <button type="button" className="mobile-only" onClick={() => setTrackOpen(!trackOpen)} aria-expanded={trackOpen} aria-controls="track" style={{ ...buttonReset, ...label('#7a4c22', 10), flex: 'none', background: 'none', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                {trackOpen ? 'Hide' : `All ${n} filters`}
              </button>
            )}
          </div>
        </section>
        <Track ctx={ctx} game={game} open={trackOpen} placement="top" />
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section className="dock" aria-label="Your move" style={{ ...walnut(game.status === 'salvage' ? '#d0603a' : '#f2b325'), display: 'flex', flexDirection: 'column', gap: 10, padding: 12 }}>
          {game.status === 'panning' && <NextMove key={game.log.length} ctx={ctx} game={game} name={name} onHold={onHold} onRepan={onRepan} />}
          {game.status === 'salvage' && <Salvage key={game.log.length} ctx={ctx} game={game} onSalvage={onSalvage} onGiveUp={onGiveUp} />}
          {game.status === 'claim' && (
            <>
              <span style={label('#ffd34d', 12)}>All five cleared · {formatGold(game.gold)} gold · one last step</span>
              <button type="button" onClick={onClaim} style={{ ...goldButton, height: 46 }}>
                Face the Claim Jumper
              </button>
            </>
          )}
          {game.status === 'done' && (
            <>
              <span style={label(TIER_COLOR[sum.tier ?? 'fool'], 12)}>
                The pan ends · {formatGold(game.gold)} gold · {TIER_NAME[sum.tier ?? 'fool']}
              </span>
              <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 15, lineHeight: 1.35, color: '#fbe8c0' }}>
                <BustedLine ctx={ctx} game={game} /> You keep your gold.
              </p>
              <button type="button" onClick={onFinish} style={{ ...goldButton, height: 46 }}>
                See result
              </button>
            </>
          )}
        </section>
        <Track ctx={ctx} game={game} placement="bottom" />
      </div>
    </>
  )
}

function BustedLine({ ctx, game }: { ctx: PuzzleContext; game: GameState }) {
  const e = game.log.at(-1)
  if (e?.type !== 'salvage') return null
  const to = e.to ? ctx.byId.get(e.to) : undefined
  return <>{to ? `Your rescue missed: ${whyNot(ctx, to, e.filterIndex + 1)}` : 'You left the pan.'}</>
}

/** Before a filter: its two sides are on screen; keep the answer or re-pan with another, for the same pay. */
function NextMove({ ctx, game, name, onHold, onRepan }: { ctx: PuzzleContext; game: GameState; name: string; onHold: (elapsedMs: number) => void; onRepan: (answerId: string, elapsedMs: number) => void }) {
  const [value, setValue] = useState('')
  const [note, setNote] = useState<Note>(null)
  const clock = useStopwatch()
  const n = game.revealed
  const noun = answerNoun(ctx.puzzle.prompt)

  const submit = () => {
    const t = readTyped(ctx, value, n)
    // Enter on an empty box keeps the answer: the default move needs no typing.
    if (t.kind === 'empty') return onHold(clock.read())
    if (t.kind === 'unknown') return setNote({ text: notInPool(ctx, value, n), error: true })
    if (t.kind === 'suggest') {
      setValue(t.answer.name)
      return setNote({ text: `Did you mean ${t.answer.name}? Press Re-pan to confirm.`, error: false })
    }
    const check = checkRepan(game, ctx, t.answer.id)
    if (check.ok) return onRepan(t.answer.id, clock.read())
    if (check.reason === 'same-answer') return setNote({ text: `${t.answer.name} is already your answer. Press Keep.`, error: true })
    setNote({ text: whyNot(ctx, t.answer, n), error: true })
  }

  return (
    <>
      <NextFilter puzzle={ctx.puzzle} index={n} pay={{ base: nextPay(game), elapsed: clock.elapsed }} />
      <button type="button" onClick={() => onHold(clock.read())} style={{ ...goldButton, height: 48, gap: 4 }}>
        Keep {name}
        <span className="kbd" aria-hidden>
          Enter
        </span>
      </button>
      <AnswerBar
        value={value}
        onChange={(v) => {
          setValue(v)
          setNote(null)
        }}
        onSubmit={submit}
        submitLabel="Re-pan"
        placeholder={`Another ${noun.bare}…`}
        note={note}
      />
    </>
  )
}

/** After a miss: name an answer from the side that stayed in for half pay, or leave with the gold. */
function Salvage({ ctx, game, onSalvage, onGiveUp }: { ctx: PuzzleContext; game: GameState; onSalvage: (answerId: string, elapsedMs: number) => void; onGiveUp: () => void }) {
  const [value, setValue] = useState('')
  const [note, setNote] = useState<Note>(null)
  const clock = useStopwatch()
  const n = game.revealed
  const noun = answerNoun(ctx.puzzle.prompt)
  const kept = ctx.puzzle.filters[n - 1].sides.pass

  const submit = () => {
    const t = readTyped(ctx, value, n)
    if (t.kind === 'empty') return setNote({ text: `Nothing typed. Type ${noun.a} from the side that stayed in, then press Rescue.`, error: true })
    if (t.kind === 'unknown') return setNote({ text: notInPool(ctx, value), error: true })
    if (t.kind === 'suggest') {
      setValue(t.answer.name)
      return setNote({ text: `Did you mean ${t.answer.name}? Press Rescue to confirm.`, error: false })
    }
    if (t.answer.id === game.answerId) return setNote({ text: `${t.answer.name} just missed. Try another.`, error: true })
    onSalvage(t.answer.id, clock.read())
  }

  return (
    <>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={label('#ffb3a6', 12)}>Missed · rescue it or leave</span>
        <PayChip base={filterPay(n - 1, true)} elapsed={clock.elapsed} onDark />
      </span>
      <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 15, lineHeight: 1.35, color: '#fbe8c0' }}>
        Stayed in: <b style={{ color: '#ffd34d', fontWeight: 400 }}>{kept}</b>. Name another {noun.bare} from it. A wrong one ends the pan.
      </p>
      <AnswerBar
        value={value}
        onChange={(v) => {
          setValue(v)
          setNote(null)
        }}
        onSubmit={submit}
        submitLabel="Rescue"
        placeholder={`Another ${noun.bare}…`}
        note={note}
      />
      <button type="button" onClick={onGiveUp} style={{ ...darkButton, height: 38, fontSize: 13 }}>
        {game.gold > 0 ? `Leave with ${formatGold(game.gold)} gold` : 'Leave the pan'}
      </button>
    </>
  )
}
