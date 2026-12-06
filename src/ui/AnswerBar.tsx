import { useEffect, type FormEvent, type RefObject } from 'react'
import { sound } from '../audio/sound'
import { FINE_POINTER } from './hooks'
import { FONT, buttonReset, inset, key, ring, srOnly } from './pixel'

export interface AnswerBarProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  submitLabel: string
  placeholder: string
  /** A correction or error shown above the bar. */
  note: { text: string; error: boolean } | null
  /** The answer autocorrect will submit, when it differs from what's typed (see useAutocorrect). */
  correction?: string | null
  /** Submitting waits (the last answer is still washing down). */
  busy?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
}

/** Text input + submit: the one control for typing an answer. */
export function AnswerBar({ value, onChange, onSubmit, submitLabel, placeholder, note, correction, busy = false, inputRef }: AnswerBarProps) {
  // Each new error knocks, even the same one twice (every try makes a new note).
  useEffect(() => {
    if (note?.error) sound.cue({ cue: 'wrong' })
  }, [note])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!busy) onSubmit()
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
          ref={inputRef}
          id="answer"
          value={value}
          onChange={(e) => {
            sound.cue({ cue: e.target.value.length < value.length ? 'erase' : 'type' })
            onChange(e.target.value)
          }}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          autoFocus={FINE_POINTER}
          style={{ flex: 1, minWidth: 0, height: 40, padding: '0 10px', border: 'none', background: '#2a1a14', color: '#fff6e0', fontFamily: FONT.ui, fontWeight: 500, fontSize: 19, letterSpacing: 0.5, boxShadow: inset(2, '#7a4c22'), outlineColor: '#ffd34d' }}
        />
        <button type="submit" disabled={busy} style={{ ...buttonReset, opacity: busy ? 0.55 : 1, flex: 'none', height: 40, padding: '0 12px', background: '#f2b325', color: '#2a1a14', fontSize: 14, fontWeight: 600, letterSpacing: 1, boxShadow: key('#c97a0e', 4), whiteSpace: 'nowrap' }}>
          {submitLabel}
        </button>
      </form>
      {/* Always rendered (empty when there's nothing to say) so screen readers announce changes. */}
      <p aria-live="polite" style={{ margin: correction && value.trim() ? 0 : '-8px 0 0', fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.3, color: '#bff5ea' }}>
        {correction && value.trim() && (
          <>
            Counts as <b style={{ color: '#ffd34d', fontWeight: 400 }}>{correction}</b>
          </>
        )}
      </p>
    </div>
  )
}
