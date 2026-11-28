import { useEffect, useRef, useState } from 'react'
import { TIER_NAME, checkRepan, fillReceipt, firstMiss, fitsFirst, knockedOutShare, matchTyped, percent, summarize, type GameState, type PuzzleContext } from '../engine'
import { AnswerBar } from '../ui/AnswerBar'
import { Hud } from '../ui/Hud'
import { FONT, goldButton, label, parchment, walnut } from '../ui/pixel'
import { TIER_COLOR, repanStakes } from '../ui/tiers'
import { NextFilter, Track } from '../ui/Track'

/** Seconds to decide before each shake. Running out means holding. */
export const SHAKE_SECONDS = 20

export interface ShakeProps {
  ctx: PuzzleContext
  game: GameState
  onHold: () => void
  onRepan: (answerId: string) => void
  onFinish: () => void
}

/** One reveal, reused for filters 1–6. Remounted (key = reveals so far) for each one. */
export function Shake({ ctx, game, onHold, onRepan, onFinish }: ShakeProps) {
  const { puzzle } = ctx
  const slipRef = useRef<HTMLElement>(null)
  useEffect(() => {
    slipRef.current?.focus({ preventScroll: true })
  }, [])

  const n = game.revealed
  const total = puzzle.filters.length
  const filter = puzzle.filters[n - 1]
  const sum = summarize(game, ctx)
  const answer = sum.answer
  const name = answer?.name ?? ''
  const reveal = game.log.findLast((e) => e.type === 'reveal')
  const survived = reveal?.type === 'reveal' && reveal.survived
  const stamp = survived ? { text: 'Survived', color: '#1f5a2a' } : { text: 'Knocked out', color: '#a1301f' }

  return (
    <>
      <div className="nugget">
        <span style={{ ...label('#3a1a1e'), padding: '6px 10px', background: '#f3dfb4', boxShadow: 'inset 0 0 0 2px #7a4c22' }}>Your nugget · {name}</span>
        <span style={{ width: 2, height: 28, background: '#3a1a1e' }} />
      </div>

      <div className="layout-col layout-top">
        <Hud total={total} revealed={n} knockedOut={!survived} repans={game.repans} />
        <section ref={slipRef} tabIndex={-1} aria-label={`Filter ${n}: ${filter.text}`} style={{ ...parchment, display: 'flex', flexDirection: 'column', gap: 10, padding: '16px 18px', outline: 'none' }}>
          <span style={label('#7a4c22')}>
            Filter {n} of {total} · {filter.label}
          </span>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 28, lineHeight: 1.15 }}>{filter.text}</p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <p style={{ flex: 1, margin: 0, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35, color: '#5a3a2a' }}>Knocked out {percent(knockedOutShare(ctx, n - 1))}% of panners.</p>
            <span className="stamp" style={{ ...label(stamp.color, 17), flex: 'none', fontWeight: 600, padding: '3px 10px', border: `3px solid ${stamp.color}`, transform: 'rotate(-6deg)' }}>
              {stamp.text}
            </span>
          </div>
        </section>
        <Track ctx={ctx} game={game} />
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section aria-label={game.status === 'panning' ? 'Next move' : 'Pan result'} style={{ ...walnut(), display: 'flex', flexDirection: 'column', gap: 12, padding: 16 }}>
          {game.status === 'panning' ? (
            <NextMove ctx={ctx} game={game} name={name} onHold={onHold} onRepan={onRepan} />
          ) : (
            <>
              <span style={label(TIER_COLOR[sum.tier ?? 'fool'], 14)}>{TIER_NAME[sum.tier ?? 'fool']}</span>
              <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 17, lineHeight: 1.4, color: '#fbe8c0' }}>
                {survived ? `${name} survived all ${total} shakes${game.repans ? ` with ${game.repans} re-pan${game.repans === 1 ? '' : 's'}` : ''}.` : answer ? fillReceipt(filter.receipt, answer) : ''}
              </p>
              <button type="button" onClick={onFinish} style={goldButton}>
                See result
              </button>
            </>
          )}
        </section>
      </div>
    </>
  )
}

function NextMove({ ctx, game, name, onHold, onRepan }: { ctx: PuzzleContext; game: GameState; name: string; onHold: () => void; onRepan: (answerId: string) => void }) {
  const [value, setValue] = useState('')
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)
  const n = game.revealed

  const submit = () => {
    if (!value.trim()) return onHold() // Enter on an empty box holds
    const m = matchTyped(ctx.pool, value, (a) => fitsFirst(ctx, a.id, n))
    if (!m) return setNote({ text: "Not in today's pool. Try another.", error: true })
    if (!m.exact) {
      setValue(m.answer.name)
      return setNote({ text: `Did you mean ${m.answer.name}? Re-pan to confirm.`, error: false })
    }
    const check = checkRepan(game, ctx, m.answer.id)
    if (check.ok) return onRepan(m.answer.id)
    if (check.reason === 'same-answer') return setNote({ text: `${m.answer.name} is already in your pan.`, error: true })
    const miss = firstMiss(ctx, m.answer.id, n)
    setNote({ text: miss >= 0 ? fillReceipt(ctx.puzzle.filters[miss].receipt, m.answer) : "That answer can't go in the pan.", error: true })
  }

  return (
    <>
      <NextFilter filter={ctx.puzzle.filters[n]} index={n} total={ctx.puzzle.filters.length} />
      <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 16, lineHeight: 1.4, color: '#fbe8c0' }}>
        Hold {name}, or type a new answer that fits {n === 1 ? 'the first filter' : n === 2 ? 'both filters so far' : `all ${n} filters so far`}.{' '}
        <span style={{ color: '#e8d3a8' }}>{repanStakes(game.repans)}</span>
      </p>
      <button type="button" onClick={onHold} style={goldButton}>
        Hold {name}
      </button>
      <AnswerBar
        seconds={SHAKE_SECONDS}
        onTimeUp={onHold}
        value={value}
        onChange={(v) => {
          setValue(v)
          setNote(null)
        }}
        onSubmit={submit}
        submitLabel="Re-pan"
        placeholder="Or a new answer…"
        note={note}
      />
    </>
  )
}
