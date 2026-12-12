import { useEffect, useLayoutEffect, useRef, type FormEvent, type RefObject } from 'react'
import { sound } from '../audio/sound'
import { FINE_POINTER } from './hooks'
import { FONT, buttonReset, inset, key, ring, shadow, srOnly } from './pixel'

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
  const own = useRef<HTMLInputElement>(null)
  const field = inputRef ?? own
  usePlaceholderFit(field, placeholder)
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
      <form onSubmit={submit} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 2px' }}>
        <label htmlFor="answer" style={srOnly}>
          {placeholder}
        </label>
        <input
          ref={field}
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
          style={{ flex: 1, minWidth: 0, height: 42, padding: '0 10px', border: 'none', background: '#2a1a14', color: '#fff6e0', fontFamily: FONT.elite, fontSize: 18, boxShadow: shadow(ring(2, '#1a0f0b'), inset(2, '#7a4c22')), outlineColor: '#ffd34d' }}
        />
        <button type="submit" disabled={busy} style={{ ...buttonReset, opacity: busy ? 0.55 : 1, flex: 'none', height: 42, padding: '0 14px', background: '#f2b325', color: '#2a1a14', fontSize: 21, fontWeight: 400, letterSpacing: 2, boxShadow: shadow(ring(2, '#1a0f0b'), key('#c97a0e', 4)), whiteSpace: 'nowrap' }}>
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

/** The answer box's text size (the placeholder never gets bigger), and the smallest it shrinks to. */
const FIELD_PX = 18
const PLACEHOLDER_MIN_PX = 11
let measure: CanvasRenderingContext2D | null | undefined

/**
 * Shrinks the placeholder ("Type a coffee or tea…") until it fits the box in full, dots and all,
 * through the --ph variable (index.css: #answer::placeholder). Again once the font has loaded and
 * whenever the box's width changes.
 */
function usePlaceholderFit(ref: RefObject<HTMLInputElement | null>, text: string) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof document === 'undefined') return
    const fit = () => {
      measure ??= document.createElement('canvas').getContext('2d')
      if (!measure) return
      const cs = getComputedStyle(el)
      const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2
      measure.font = `${FIELD_PX}px ${cs.fontFamily}`
      const need = measure.measureText(text).width
      const px = need > room && room > 0 ? Math.max(PLACEHOLDER_MIN_PX, Math.floor(((FIELD_PX * room) / need) * 2) / 2) : FIELD_PX
      el.style.setProperty('--ph', `${px}px`)
    }
    fit()
    let width = el.clientWidth
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth
        fit()
      }
    })
    ro.observe(el)
    let live = true
    void document.fonts?.ready.then(() => live && fit())
    return () => {
      live = false
      ro.disconnect()
    }
  }, [ref, text])
}
