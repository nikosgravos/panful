import { useEffect, useRef, useState } from 'react'
import { CLAIM_GOLD, FILTER_COUNT, checkClaim, formatGold, percent, pickShare, type GameState, type PuzzleContext } from '../engine'
import { AnswerBar } from '../ui/AnswerBar'
import { Hud } from '../ui/Hud'
import { FONT, drop, goldButton, label, ring, shadow } from '../ui/pixel'
import { Track } from '../ui/Track'
import { answerNoun, notInPool, readTyped, whyNot } from '../ui/typed'

export interface ClaimProps {
  ctx: PuzzleContext
  game: GameState
  onStake: (answerId: string) => void
  onFinish: () => void
}

const card = { background: '#2e1410', boxShadow: shadow(ring(3, '#d0603a'), drop()) }

/**
 * The Claim Jumper: not a sixth filter but the last phase on its own. Keep the claim or
 * switch for free to any answer that fits all five, then he takes the most-picked one.
 */
export function Claim({ ctx, game, onStake, onFinish }: ClaimProps) {
  const cardRef = useRef<HTMLElement>(null)
  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true })
  }, [])
  const [pick, setPick] = useState(game.answerId ?? '')
  const [value, setValue] = useState('')
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)
  const name = (id: string | null) => (id ? (ctx.byId.get(id)?.name ?? id) : '')
  const done = game.status === 'done'
  const strike = game.log.at(-1)
  const jumped = strike?.type === 'claim' && strike.jumped

  const submit = () => {
    const t = readTyped(ctx, value, FILTER_COUNT)
    if (t.kind === 'empty') return setNote({ text: `Nothing typed. Type an answer to switch to, or press Keep to stay with ${name(pick)}.`, error: true })
    if (t.kind === 'unknown') return setNote({ text: notInPool(ctx, value), error: true })
    if (t.kind === 'suggest') {
      setValue(t.answer.name)
      return setNote({ text: `Did you mean ${t.answer.name}? Switch to confirm.`, error: false })
    }
    if (!checkClaim(game, ctx, t.answer.id).ok) return setNote({ text: whyNot(ctx, t.answer, FILTER_COUNT), error: true })
    setPick(t.answer.id)
    setValue('')
    setNote({ text: t.answer.id === game.answerId ? `Back to ${t.answer.name}.` : `Switched to ${t.answer.name}. Press Keep to lock it in.`, error: false })
  }

  return (
    <>
      <div className="nugget">
        <span style={{ ...label('#3a1a1e', 11), padding: '4px 8px', background: '#f3dfb4', boxShadow: 'inset 0 0 0 2px #7a4c22' }}>{name(done && strike?.type === 'claim' ? strike.answerId : pick)}</span>
        <span style={{ width: 2, height: 22, background: '#3a1a1e' }} />
      </div>

      <div className="layout-col layout-top">
        <Hud ctx={ctx} game={game} pop={done} />
        <section ref={cardRef} tabIndex={-1} aria-label="The Claim Jumper" style={{ ...card, display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 14px 12px', outline: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <h1 style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 28, lineHeight: 1.05, color: '#ffd34d' }}>The Claim Jumper</h1>
            {done && strike?.type === 'claim' && (
              <span className="stamp" style={{ ...label(jumped ? '#ff8a73' : '#9be3a0', 13), flex: 'none', fontWeight: 600, padding: '1px 7px', border: `2px solid ${jumped ? '#ff8a73' : '#9be3a0'}`, transform: 'rotate(-4deg)' }}>
                {jumped ? `Jumped −${formatGold(-strike.gold)}` : `Dodged +${formatGold(strike.gold)}`}
              </span>
            )}
          </div>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35, color: '#f3dfb4' }}>
            {done && strike?.type === 'claim'
              ? `He took ${name(strike.target)}, the pick of ${percent(pickShare(ctx, strike.target ?? ''))}% of panners. ${jumped ? `That was your claim: he stole half your gold.` : `Your ${name(strike.answerId)} is safe: +${formatGold(CLAIM_GOLD)} gold.`}`
              : `He grabs the most popular answer that fits all five filters. If that's yours, he steals half your gold. If not, +${formatGold(CLAIM_GOLD)}.`}
          </p>
        </section>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section className="dock" aria-label="Keep or switch" style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10, padding: 12 }}>
          {done ? (
            <button type="button" onClick={onFinish} style={{ ...goldButton, height: 46 }}>
              See result
            </button>
          ) : (
            <>
              <span style={label('#ffb08a', 12)}>Keep your answer, or switch for free</span>
              <button type="button" onClick={() => onStake(pick)} style={{ ...goldButton, height: 46 }}>
                Keep {name(pick)}
              </button>
              <AnswerBar
                seconds={null}
                value={value}
                onChange={(v) => {
                  setValue(v)
                  setNote(null)
                }}
                onSubmit={submit}
                submitLabel="Switch"
                placeholder={`Another ${answerNoun(ctx.puzzle.prompt).bare}…`}
                note={note}
              />
            </>
          )}
        </section>
        <Track ctx={ctx} game={game} placement="bottom" />
      </div>
    </>
  )
}
