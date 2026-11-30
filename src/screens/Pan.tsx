import { useState } from 'react'
import { FILTER_GOLD, pacedPay, type GameState, type PuzzleContext } from '../engine'
import { AnswerBar, PayClock } from '../ui/AnswerBar'
import { useStopwatch } from '../ui/hooks'
import { DifficultyTag } from '../ui/Difficulty'
import { Hud } from '../ui/Hud'
import { FONT, label, walnut } from '../ui/pixel'
import { NextFilter } from '../ui/Track'
import { answerNoun, notInPool, readTyped } from '../ui/typed'
import { dateMs, formatPanDate } from '../ui/format'

export interface PanProps {
  ctx: PuzzleContext
  game: GameState
  /** `elapsedMs`: time taken to answer, for the pay clock. */
  onCommit: (answerId: string, elapsedMs: number) => void
}

/**
 * Commit one answer before any filter is revealed. No timer. The first filter's two sides sit with
 * the prompt, apart from the answer box, so they aren't mistaken for the question to answer.
 */
export function Pan({ ctx, game, onCommit }: PanProps) {
  const { puzzle } = ctx
  const [value, setValue] = useState('')
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)
  const noun = answerNoun(puzzle.prompt)
  const clock = useStopwatch()

  const submit = () => {
    const t = readTyped(ctx, value)
    if (t.kind === 'empty') return setNote({ text: `Type ${noun.a} first.`, error: true })
    if (t.kind === 'unknown') return setNote({ text: notInPool(ctx, value, 0), error: true })
    if (t.kind === 'suggest') {
      setValue(t.answer.name)
      return setNote({ text: `Did you mean ${t.answer.name}? Drop it in to confirm.`, error: false })
    }
    onCommit(t.answer.id, clock.read())
  }

  return (
    <>
      <div className="layout-col layout-top">
        <Hud ctx={ctx} game={game} />
        <section aria-labelledby="prompt" style={{ ...walnut(), display: 'flex', flexDirection: 'column', gap: 6, padding: '12px 14px' }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span style={label('#2bb3a8', 11)}>
              Pan #{puzzle.number} · {formatPanDate(dateMs(puzzle.date!))}
            </span>
            <DifficultyTag level={puzzle.difficulty} />
          </span>
          <h1 id="prompt" style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 30, lineHeight: 1.1, color: '#fbe8c0' }}>
            {puzzle.prompt}
          </h1>
        </section>
        <NextFilter puzzle={puzzle} index={0} pay={pacedPay(FILTER_GOLD[0], clock.elapsed)} caption />
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section className="dock" aria-label="Your answer" style={{ ...walnut(), display: 'flex', flexDirection: 'column', gap: 8, padding: 12 }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <label htmlFor="answer" style={label('#ffd34d', 12)}>
              Your answer
            </label>
            <span style={label('#a8916c', 10)}>You can switch later</span>
          </span>
          <AnswerBar
            value={value}
            onChange={(v) => {
              setValue(v)
              setNote(null)
            }}
            onSubmit={submit}
            submitLabel="Drop it in"
            placeholder={`Type ${noun.a}…`}
            note={note}
          />
          <PayClock elapsed={clock.elapsed} />
        </section>
      </div>
    </>
  )
}
