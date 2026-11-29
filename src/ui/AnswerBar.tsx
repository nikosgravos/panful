import { useEffect, useEffectEvent, useState, type FormEvent } from 'react'
import { FINE_POINTER } from './hooks'
import { FONT, buttonReset, inset, key, ring, srOnly } from './pixel'

export interface AnswerBarProps {
  /** Countdown length, or `null` for no timer. Remount (key) the bar for each new move. */
  seconds: number | null
  onTimeUp?: () => void
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  submitLabel: string
  placeholder: string
  /** A correction or error shown above the bar. */
  note: { text: string; error: boolean } | null
}

/** Timer + text input + submit: the one control for typing an answer. */
export function AnswerBar({ seconds, onTimeUp, value, onChange, onSubmit, submitLabel, placeholder, note }: AnswerBarProps) {
  const [left, setLeft] = useState(seconds ?? 0)
  const timeUp = useEffectEvent(() => onTimeUp?.())

  useEffect(() => {
    if (seconds === null) return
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
  const urgent = seconds !== null && left <= 5

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {note && (
        <p role={note.error ? 'alert' : 'status'} style={{ margin: 0, alignSelf: 'flex-start', padding: '4px 8px', background: '#1a0f0b', fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.3, color: note.error ? '#ffb3a6' : '#bff5ea', boxShadow: inset(2, note.error ? '#a1301f' : '#2bb3a8') }}>
          {note.text}
        </p>
      )}
      <form onSubmit={submit} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 6, background: '#1a0f0b', boxShadow: ring(2, '#5e3a1a') }}>
        {seconds !== null && (
          <div
            role="timer"
            aria-label={`${left} seconds left`}
            className={urgent ? 'timer urgent' : 'timer'}
            style={{ flex: 'none', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', background: urgent ? '#a1301f' : '#2a1a14', color: urgent ? '#fbe8c0' : '#ffd34d', fontFamily: FONT.ui, fontSize: 18, fontWeight: 600, boxShadow: inset(2, urgent ? '#ffb3a6' : '#f2b325'), transition: 'background 200ms' }}
          >
            {left}
          </div>
        )}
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
