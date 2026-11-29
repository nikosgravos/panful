import { useState } from 'react'
import { FILTER_COUNT, matchTyped, type GameState, type PuzzleContext } from '../engine'
import { AnswerBar } from '../ui/AnswerBar'
import { Hud } from '../ui/Hud'
import { FONT, label, walnut } from '../ui/pixel'
import { NextFilter } from '../ui/Track'
import { NOT_IN_POOL, readTyped } from '../ui/typed'

/** Seconds to commit the first answer. */
export const PAN_SECONDS = 30

export interface PanProps {
  ctx: PuzzleContext
  game: GameState
  onCommit: (answerId: string) => void
}

/** Commit one answer before any filter is revealed. */
export function Pan({ ctx, game, onCommit }: PanProps) {
  const { puzzle, pool } = ctx
  const [value, setValue] = useState('')
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)

  const submit = () => {
    const t = readTyped(ctx, value)
    if (t.kind === 'empty') return setNote({ text: 'Type an answer first.', error: true })
    if (t.kind === 'unknown') return setNote({ text: NOT_IN_POOL, error: true })
    if (t.kind === 'suggest') {
      setValue(t.answer.name)
      return setNote({ text: `Did you mean ${t.answer.name}? Drop it in to confirm.`, error: false })
    }
    onCommit(t.answer.id)
  }

  // Out of time: take whatever the typing is closest to, if anything.
  const onTimeUp = () => {
    const m = matchTyped(pool, value)
    if (m) onCommit(m.answer.id)
    else setNote({ text: "Time's up! Type an answer to start.", error: true })
  }

  return (
    <>
      <div className="layout-col layout-top">
        <Hud ctx={ctx} game={game} />
        <section aria-labelledby="prompt" style={{ ...walnut(), display: 'flex', flexDirection: 'column', gap: 6, padding: '12px 14px' }}>
          <span style={label('#2bb3a8', 11)}>Pan #{puzzle.number}</span>
          <h1 id="prompt" style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 30, lineHeight: 1.1, color: '#fbe8c0' }}>
            {puzzle.prompt}
          </h1>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35, color: '#e8d3a8' }}>
            {FILTER_COUNT} hidden filters, paying 100 to 500 gold each, then the Claim Jumper. Type one answer that can survive them all.
          </p>
        </section>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section className="dock" aria-label="Your answer" style={{ ...walnut(), display: 'flex', flexDirection: 'column', gap: 10, padding: 12 }}>
          <NextFilter filter={puzzle.filters[0]} index={0} />
          <AnswerBar
            seconds={PAN_SECONDS}
            onTimeUp={onTimeUp}
            value={value}
            onChange={(v) => {
              setValue(v)
              setNote(null)
            }}
            onSubmit={submit}
            submitLabel="Drop it in"
            placeholder="Type your answer…"
            note={note}
          />
        </section>
      </div>
    </>
  )
}
