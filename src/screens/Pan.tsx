import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { resolveAnswer, suggestAnswers, type PuzzleContext } from '../engine'
import { Chip } from '../ui/Chip'
import { NextCutoff } from '../ui/FilterTrack'
import { Hud } from '../ui/Hud'
import { Icon } from '../ui/Icon'
import { CATEGORY_GRID_LABEL } from '../ui/labels'
import { FONT, drop, inset, key, ring, shadow, srOnly } from '../ui/pixel'

// Ported from design/Pan.dc.html: commit one answer before any filter is revealed.

/** Seconds on the answer timer (the design's starting value). */
export const PAN_SECONDS = 25

export interface PanProps {
  ctx: PuzzleContext
  onCommit: (answerId: string) => void
}

export function Pan({ ctx, onCommit }: PanProps) {
  const { puzzle, pool } = ctx
  const [value, setValue] = useState('')
  const [err, setErr] = useState('')
  const [left, setLeft] = useState(PAN_SECONDS)
  const inputRef = useRef<HTMLInputElement>(null)
  const chips = suggestAnswers(pool, value)

  const dropIn = () => {
    if (!value.trim()) return setErr('Type an answer first')
    const hit = resolveAnswer(pool, value)
    if (!hit) return setErr("Not in today's pool")
    onCommit(hit.id)
  }

  // When time runs out, drop in a valid answer; otherwise nudge (the player can still drop one in).
  const onTimeUp = useEffectEvent(() => {
    const hit = resolveAnswer(pool, value)
    if (hit) onCommit(hit.id)
    else setErr("Time's up! Drop one in")
  })

  useEffect(() => {
    let n = PAN_SECONDS
    const id = window.setInterval(() => {
      n -= 1
      setLeft(n)
      if (n <= 0) {
        window.clearInterval(id)
        onTimeUp()
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    dropIn()
  }

  return (
    <>
      <div className="layout-col layout-top">
        <Hud gold={0} total={puzzle.filters.length} pips={puzzle.filters.map((f, i) => ({ kind: f.category, state: i === 0 ? 'next' : 'ahead' }))} label={`${puzzle.filters.length} SHAKES AHEAD`} repans={0} />

        <section aria-labelledby="prompt" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '18px 18px 16px', background: '#2a1a14', boxShadow: shadow(ring(3, '#f2b325'), drop()) }}>
          <span style={{ fontSize: 11, letterSpacing: 3, color: '#2bb3a8' }}>PAN #{puzzle.number} · PROSPECT</span>
          <h1 id="prompt" style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 34, lineHeight: 1.1, color: '#fbe8c0' }}>
            {puzzle.prompt}
          </h1>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 15, lineHeight: 1.4, color: '#e8d3a8' }}>Six filters are hidden. Pick one answer that can survive them all.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 4, paddingTop: 12, borderTop: '2px dashed #5e3a1a' }}>
            {puzzle.filters.map((f, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, color: '#ffd34d' }}>
                <Icon kind={f.category} size={18} />
                <span style={{ fontSize: 11, color: '#e8d3a8' }}>{CATEGORY_GRID_LABEL[f.category]}</span>
              </div>
            ))}
          </div>
          <span style={{ marginTop: 4, fontSize: 11, letterSpacing: 3, color: '#2bb3a8' }}>FIRST SHAKE</span>
          <NextCutoff filter={puzzle.filters[0]} index={0} total={puzzle.filters.length} />
        </section>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom" style={{ gap: 12 }}>
        <p className="desktop-only" style={{ margin: 0, fontFamily: FONT.elite, fontSize: 16, lineHeight: 1.4, color: '#e8d3a8' }}>
          Type one answer and drop it into the pan. Before every shake you'll see a hint of the next filter and can re-pan, but each re-pan lowers your final tier.
        </p>
        {chips.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '0 3px' }}>
            {chips.map((c) => (
              <Chip
                key={c.id}
                onClick={() => {
                  setValue(c.name)
                  setErr('')
                  inputRef.current?.focus()
                }}
              >
                {c.name}
              </Chip>
            ))}
          </div>
        )}
        {err && (
          <p role="alert" style={{ margin: 0, alignSelf: 'flex-start', padding: '4px 8px', background: '#2a1a14', fontSize: 13, color: '#ffb3a6' }}>
            {err}
          </p>
        )}
        <form onSubmit={onSubmit} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, background: '#1a0f0b', boxShadow: ring(3, '#5e3a1a') }}>
          <div role="timer" aria-label={`${left} seconds left`} style={{ flex: 'none', width: 48, height: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#2a1a14', boxShadow: inset(2, '#f2b325') }}>
            <span style={{ fontSize: 18, fontWeight: 700, lineHeight: 1, color: '#ffd34d' }}>{left}</span>
            <span style={{ fontSize: 11, lineHeight: 1, color: '#e8d3a8' }}>SEC</span>
          </div>
          <label htmlFor="answer" style={srOnly}>
            Your answer
          </label>
          <input
            ref={inputRef}
            id="answer"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setErr('')
            }}
            placeholder="type one answer…"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            autoFocus
            style={{ flex: 1, minWidth: 0, height: 48, padding: '0 12px', border: 'none', background: '#2a1a14', color: '#fbe8c0', fontFamily: FONT.elite, fontSize: 18, boxShadow: inset(2, '#7a4c22'), outlineColor: '#ffd34d' }}
          />
          <button
            type="submit"
            style={{ flex: 'none', height: 48, padding: '0 12px', border: 'none', background: '#f2b325', color: '#2a1a14', fontFamily: FONT.silk, fontSize: 13, fontWeight: 700, letterSpacing: 1, boxShadow: key('#c97a0e', 4) }}
          >
            DROP IT IN
          </button>
        </form>
      </div>
    </>
  )
}
