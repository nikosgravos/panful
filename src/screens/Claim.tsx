import { useEffect, useRef, useState } from 'react'
import { CLAIM_GOLD, FILTER_COUNT, checkClaim, formatGold, jumpLoss, percent, pickShare, type GameState, type PuzzleContext } from '../engine'
import { sound } from '../audio/sound'
import { AnswerBar } from '../ui/AnswerBar'
import { useAutocorrect } from '../ui/hooks'
import { Hud } from '../ui/Hud'
import { FONT, darkButton, drop, goldButton, label, ring, shadow } from '../ui/pixel'
import { Track } from '../ui/Track'
import { answerNoun, notInPool, readTyped, whyNot } from '../ui/typed'

export interface ClaimProps {
  ctx: PuzzleContext
  game: GameState
  onStake: (answerId: string) => void
  onWalk: () => void
  onFinish: () => void
}

const card = { background: '#2e1410', boxShadow: shadow(ring(3, '#d0603a'), drop()) }

/**
 * The Claim Jumper: not a sixth filter but the last phase on its own. Challenge him (keep the
 * claim, or re-pan for free to any answer that fits all five; he then takes the most-picked one),
 * or walk away with the gold so far.
 */
export function Claim({ ctx, game, onStake, onWalk, onFinish }: ClaimProps) {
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
  const walked = strike?.type === 'walk'
  const noun = answerNoun(ctx.puzzle.prompt)
  const correction = useAutocorrect(ctx, value, FILTER_COUNT)

  const submit = () => {
    const t = readTyped(ctx, value, FILTER_COUNT)
    if (t.kind === 'empty') return setNote({ text: `Nothing typed. Type another ${noun.bare} to re-pan with, or challenge with ${name(pick)}.`, error: true })
    if (t.kind === 'unknown') return setNote({ text: notInPool(ctx, value), error: true })
    if (!checkClaim(game, ctx, t.answer.id).ok) return setNote({ text: whyNot(ctx, t.answer, FILTER_COUNT), error: true })
    sound.cue({ cue: 'swap' })
    setPick(t.answer.id)
    setValue('')
    setNote({ text: t.answer.id === game.answerId ? `Back to ${t.answer.name}.` : `Re-panned with ${t.answer.name}. Challenge with it when you're ready.`, error: false })
  }

  return (
    <>
      <div className="nugget">
        <span style={{ ...label('#3a1a1e', 11), padding: '4px 8px', background: '#f3dfb4', boxShadow: 'inset 0 0 0 2px #7a4c22' }}>{name(done && (strike?.type === 'claim' || strike?.type === 'walk') ? strike.answerId : pick)}</span>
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
            {done && walked && (
              <span className="stamp" style={{ ...label('#f3dfb4', 13), flex: 'none', fontWeight: 600, padding: '1px 7px', border: '2px solid #f3dfb4', transform: 'rotate(-4deg)' }}>
                Walked away
              </span>
            )}
          </div>
          {done ? (
            <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35, color: '#f3dfb4' }}>
              {strike?.type === 'claim'
                ? `He took ${name(strike.target)}, the pick of ${percent(pickShare(ctx, strike.target ?? ''))}% of panners. ${jumped ? `That was your claim: he stole half your gold.` : `Your ${name(strike.answerId)} is safe: +${formatGold(CLAIM_GOLD)} gold.`}`
                : walked
                  ? `You kept your ${formatGold(game.gold)} gold. He'd have taken ${name(strike.target)}, the pick of ${percent(pickShare(ctx, strike.target ?? ''))}% of panners.`
                  : ''}
            </p>
          ) : (
            <>
              <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35, color: '#f3dfb4' }}>He grabs the most popular {noun.bare} still in.</p>
              <div className="stakes" aria-label={`If he takes yours, you lose ${formatGold(jumpLoss(game.gold))}. If not, you win ${formatGold(CLAIM_GOLD)}.`}>
                <span className="stake bad">
                  <small>He takes yours</small>−{formatGold(jumpLoss(game.gold))}
                </span>
                <span className="stake good">
                  <small>He takes another</small>+{formatGold(CLAIM_GOLD)}
                </span>
              </div>
            </>
          )}
        </section>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section className="dock" aria-label="Challenge or walk away" style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10, padding: 12 }}>
          {done ? (
            <button type="button" onClick={onFinish} style={{ ...goldButton, height: 46 }}>
              See result
            </button>
          ) : (
            <>
              <button type="button" onClick={() => onStake(pick)} style={{ ...goldButton, height: 46 }}>
                Challenge with {name(pick)}
              </button>
              <AnswerBar
                value={value}
                onChange={(v) => {
                  setValue(v)
                  setNote(null)
                }}
                onSubmit={submit}
                submitLabel="Re-pan"
                placeholder={`Or re-pan first (free)…`}
                note={note}
                correction={correction}
              />
              <button type="button" onClick={onWalk} style={{ ...darkButton, height: 40, fontSize: 13 }}>
                Walk away with {formatGold(game.gold)} gold
              </button>
            </>
          )}
        </section>
        <Track ctx={ctx} game={game} placement="bottom" />
      </div>
    </>
  )
}
