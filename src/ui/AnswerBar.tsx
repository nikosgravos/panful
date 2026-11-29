import { type FormEvent } from 'react'
import { PACE, paceFactor } from '../engine'
import { FINE_POINTER } from './hooks'
import { FONT, buttonReset, inset, key, label, ring, srOnly } from './pixel'

export interface AnswerBarProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  submitLabel: string
  placeholder: string
  /** A correction or error shown above the bar. */
  note: { text: string; error: boolean } | null
}

/** Text input + submit: the one control for typing an answer. */
export function AnswerBar({ value, onChange, onSubmit, submitLabel, placeholder, note }: AnswerBarProps) {
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {note && (
        <p role={note.error ? 'alert' : 'status'} style={{ margin: 0, alignSelf: 'flex-start', padding: '4px 8px', background: '#1a0f0b', fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.3, color: note.error ? '#ffb3a6' : '#bff5ea', boxShadow: inset(2, note.error ? '#a1301f' : '#2bb3a8') }}>
          {note.text}
        </p>
      )}
      <form onSubmit={submit} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 6, background: '#1a0f0b', boxShadow: ring(2, '#5e3a1a') }}>
        <label htmlFor="answer" style={srOnly}>
          {placeholder}
        </label>
        <input
          id="answer"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          autoFocus={FINE_POINTER}
          style={{ flex: 1, minWidth: 0, height: 40, padding: '0 10px', border: 'none', background: '#2a1a14', color: '#fbe8c0', fontFamily: FONT.elite, fontSize: 17, boxShadow: inset(2, '#7a4c22'), outlineColor: '#ffd34d' }}
        />
        <button type="submit" style={{ ...buttonReset, flex: 'none', height: 40, padding: '0 12px', background: '#f2b325', color: '#2a1a14', fontSize: 14, fontWeight: 600, letterSpacing: 1, boxShadow: key('#c97a0e', 4), whiteSpace: 'nowrap' }}>
          {submitLabel}
        </button>
      </form>
    </div>
  )
}

/**
 * The pay clock for the answer being made: full pay for the first seconds, then a bar sliding to
 * half pay at one minute (see PACE). It never ends the pan; it only lowers what the answer earns.
 */
export function PayClock({ elapsed }: { elapsed: number }) {
  const factor = paceFactor(elapsed)
  const pct = Math.round(factor * 100)
  const graceLeft = Math.ceil((PACE.graceMs - elapsed) / 1000)
  const text = graceLeft > 0 ? `Full pay · ${graceLeft}s` : factor > PACE.floor ? `Pay dropping · ${pct}%` : 'Half pay (the minimum)'
  // The bar shows the pay still above the floor: full at 100%, empty at the floor.
  const fill = (factor - PACE.floor) / (1 - PACE.floor)
  const color = graceLeft > 0 ? '#ffd34d' : factor > 0.75 ? '#f2b325' : factor > PACE.floor ? '#e0803a' : '#a8916c'
  return (
    <div role="timer" aria-label={`${text}. Pay slides to half over a minute.`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ ...label(color, 10), flex: 'none', minWidth: 118, letterSpacing: 1 }}>{text}</span>
      <span aria-hidden style={{ flex: 1, height: 6, background: '#1a0f0b', boxShadow: inset(1, '#5e3a1a'), overflow: 'hidden' }}>
        <span style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(1, fill)) * 100}%`, background: color, transition: 'width 900ms linear, background 300ms' }} />
      </span>
    </div>
  )
}
