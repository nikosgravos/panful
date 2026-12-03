import { useEffect, useRef, type FormEvent } from 'react'
import { sound } from '../audio/sound'
import { PACE, formatGold, paceFactor } from '../engine'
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
}

/** Text input + submit: the one control for typing an answer. */
export function AnswerBar({ value, onChange, onSubmit, submitLabel, placeholder, note, correction }: AnswerBarProps) {
  // Each new error knocks, even the same one twice (every try makes a new note).
  useEffect(() => {
    if (note?.error) sound.cue({ cue: 'wrong' })
  }, [note])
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
          style={{ flex: 1, minWidth: 0, height: 40, padding: '0 10px', border: 'none', background: '#2a1a14', color: '#fbe8c0', fontFamily: FONT.elite, fontSize: 17, boxShadow: inset(2, '#7a4c22'), outlineColor: '#ffd34d' }}
        />
        <button type="submit" style={{ ...buttonReset, flex: 'none', height: 40, padding: '0 12px', background: '#f2b325', color: '#2a1a14', fontSize: 14, fontWeight: 600, letterSpacing: 1, boxShadow: key('#c97a0e', 4), whiteSpace: 'nowrap' }}>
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

/**
 * What the answer being made pays, on the pay clock (see PACE): a calm chip, not a countdown. A
 * soft gold fill behind the amount drains slowly while full pay lasts; after that the chip quietly
 * shows the half pay beside the full amount, struck through. No seconds, no warning colours, no
 * pulsing: it's a bonus for being quick, never a way to lose.
 */
export function PayChip({ base, elapsed, onDark = false }: { base: number; elapsed: number; /** On a dark panel (the rescue dock) rather than parchment. */ onDark?: boolean }) {
  const full = paceFactor(elapsed) === 1
  const left = Math.max(0, 1 - elapsed / PACE.fullMs)
  const wasFull = useRef(full)
  useEffect(() => {
    if (wasFull.current && !full) sound.cue({ cue: 'late' })
    wasFull.current = full
  }, [full])
  const pay = Math.round((base * paceFactor(elapsed)) / 5) * 5
  return (
    <span className={`pay-chip${full ? '' : ' late'}${onDark ? ' on-dark' : ''}`} title={`Answer within ${PACE.fullMs / 1000} seconds for full pay; slower answers earn half.`}>
      <span className="pay-fill" aria-hidden style={{ transform: `scaleX(${full ? left : 0})` }} />
      {!full && (
        <s className="pay-was" aria-hidden>
          +{formatGold(base)}
        </s>
      )}
      <span className="pay-amt" aria-label={full ? `Pays ${formatGold(pay)} gold` : `Pays ${formatGold(pay)} gold, half pay for a slow answer`}>
        +{formatGold(pay)}
      </span>
    </span>
  )
}
