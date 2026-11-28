import { useEffect, useEffectEvent, useState, type FormEvent } from 'react'
import { FINE_POINTER } from './hooks'
import { FONT, buttonReset, inset, key, ring, srOnly } from './pixel'

export interface AnswerBarProps {
  /** Countdown length; the bar should be remounted (keyed) for each new move. */
  seconds: number
  onTimeUp: () => void
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  submitLabel: string
  placeholder: string
  /** A correction or error shown above the bar. */
  note: { text: string; error: boolean } | null
}

/** Timer + text input + submit: the one control for every move. */
export function AnswerBar({ seconds, onTimeUp, value, onChange, onSubmit, submitLabel, placeholder, note }: AnswerBarProps) {
  const [left, setLeft] = useState(seconds)
  const timeUp = useEffectEvent(onTimeUp)

  useEffect(() => {
    let n = seconds
    const id = window.setInterval(() => {
      n -= 1
      setLeft(n)
      if (n <= 0) {
        window.clearInterval(id)
        timeUp()
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [seconds])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }
  const urgent = left <= 5

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {note && (
        <p role={note.error ? 'alert' : 'status'} style={{ margin: 0, alignSelf: 'flex-start', padding: '5px 9px', background: '#2a1a14', fontFamily: FONT.elite, fontSize: 15, color: note.error ? '#ffb3a6' : '#bff5ea', boxShadow: inset(2, note.error ? '#a1301f' : '#2bb3a8') }}>
          {note.text}
        </p>
      )}
      <form onSubmit={submit} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 8, background: '#1a0f0b', boxShadow: ring(3, '#5e3a1a') }}>
        <div
          role="timer"
          aria-label={`${left} seconds left`}
          style={{ flex: 'none', width: 46, height: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', background: urgent ? '#a1301f' : '#2a1a14', color: urgent ? '#fbe8c0' : '#ffd34d', fontFamily: FONT.ui, fontSize: 20, fontWeight: 600, boxShadow: inset(2, urgent ? '#ffb3a6' : '#f2b325'), transition: 'background 200ms' }}
        >
          {left}
        </div>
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
          style={{ flex: 1, minWidth: 0, height: 46, padding: '0 12px', border: 'none', background: '#2a1a14', color: '#fbe8c0', fontFamily: FONT.elite, fontSize: 18, boxShadow: inset(2, '#7a4c22'), outlineColor: '#ffd34d' }}
        />
        <button type="submit" style={{ ...buttonReset, flex: 'none', height: 46, padding: '0 14px', background: '#f2b325', color: '#2a1a14', fontSize: 15, fontWeight: 600, letterSpacing: 1, boxShadow: key('#c97a0e', 4) }}>
          {submitLabel}
        </button>
      </form>
    </div>
  )
}
