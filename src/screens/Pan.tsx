import { useState } from 'react'
import { matchTyped, type PuzzleContext } from '../engine'
import { AnswerBar } from '../ui/AnswerBar'
import { Hud } from '../ui/Hud'
import { FONT, label, walnut } from '../ui/pixel'
import { NextFilter } from '../ui/Track'

/** Seconds to commit the first answer. */
export const PAN_SECONDS = 30

export interface PanProps {
  ctx: PuzzleContext
  onCommit: (answerId: string) => void
}

/** Commit one answer before any filter is revealed. */
export function Pan({ ctx, onCommit }: PanProps) {
  const { puzzle, pool } = ctx
  const [value, setValue] = useState('')
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)

  const submit = () => {
    if (!value.trim()) return setNote({ text: 'Type an answer first', error: true })
    const m = matchTyped(pool, value)
    if (!m) return setNote({ text: "Not in today's pool. Try another.", error: true })
    if (!m.exact) {
      setValue(m.answer.name)
      return setNote({ text: `Did you mean ${m.answer.name}? Drop it in to confirm.`, error: false })
    }
    onCommit(m.answer.id)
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
        <Hud total={puzzle.filters.length} revealed={0} knockedOut={false} repans={0} />
        <section aria-labelledby="prompt" style={{ ...walnut(), display: 'flex', flexDirection: 'column', gap: 12, padding: 18 }}>
          <span style={label('#2bb3a8')}>Pan #{puzzle.number}</span>
          <h1 id="prompt" style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 36, lineHeight: 1.1, color: '#fbe8c0' }}>
            {puzzle.prompt}
          </h1>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 16, lineHeight: 1.4, color: '#e8d3a8' }}>
            {puzzle.filters.length} hidden filters. Type one answer that can survive them all.
          </p>
          <NextFilter filter={puzzle.filters[0]} index={0} total={puzzle.filters.length} />
        </section>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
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
      </div>
    </>
  )
}
