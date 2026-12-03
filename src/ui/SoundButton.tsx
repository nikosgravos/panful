import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { sound } from '../audio/sound'
import { useSoundSettings } from '../audio/useSound'
import type { SoundSettings } from '../audio/settings'
import { FONT, buttonReset, darkButton, goldButton, inset, label, parchment } from './pixel'

/** The speaker: opens the sound panel (on/off and three volumes). */
export function SoundButton({ size }: { size: number }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const { on } = useSoundSettings()
  const close = () => {
    setOpen(false)
    ref.current?.focus({ preventScroll: true })
  }
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="sound-button"
        aria-label={on ? 'Sound settings (sound is on)' : 'Sound settings (sound is off)'}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Sound"
        onClick={() => setOpen(true)}
        style={{ ...buttonReset, flex: 'none', position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center', background: '#2a1a14', color: on ? '#ffd34d' : '#a8916c', boxShadow: inset(2, '#7a4c22') }}
      >
        <Speaker on={on} size={Math.round(size * 0.62)} />
      </button>
      {open && createPortal(<SoundPanel onClose={close} />, document.body)}
    </>
  )
}

function Speaker({ on, size }: { on: boolean; size: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M1.5 6v4h2.6L8 13V3L4.1 6z" fill="currentColor" strokeLinejoin="round" />
      {on ? <path d="M10.4 5.8a3.2 3.2 0 0 1 0 4.4M12.4 3.8a6 6 0 0 1 0 8.4" /> : <path d="m10.6 6 4 4m0-4-4 4" />}
    </svg>
  )
}

const FADERS: { key: 'music' | 'nature' | 'sfx'; name: string }[] = [
  { key: 'music', name: 'Music' },
  { key: 'nature', name: 'Nature' },
  { key: 'sfx', name: 'Effects' },
]

function SoundPanel({ onClose }: { onClose: () => void }) {
  const s = useSoundSettings()
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    ref.current?.querySelector('button')?.focus({ preventScroll: true })
    // Escape closes; Tab stays inside while it's open.
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return closeRef.current()
      if (e.key !== 'Tab') return
      const items = [...(ref.current?.querySelectorAll<HTMLElement>('button, input:not(:disabled)') ?? [])]
      const i = items.indexOf(document.activeElement as HTMLElement)
      const to = e.shiftKey ? (i <= 0 ? items.length - 1 : -1) : i === items.length - 1 ? 0 : -1
      if (to < 0) return
      e.preventDefault()
      items[to]?.focus()
    }
    document.addEventListener('keydown', keys)
    return () => document.removeEventListener('keydown', keys)
  }, [])

  return (
    <div className="sound-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="sound-title" style={{ ...parchment, width: 'min(320px, calc(100vw - 40px))', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, padding: '14px 16px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <h2 id="sound-title" style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 24 }}>
            Sound
          </h2>
          <button type="button" role="switch" aria-checked={s.on} aria-label="Sound" onClick={() => sound.set({ on: !s.on })} style={{ ...buttonReset, padding: '7px 14px', fontSize: 14, fontWeight: 600, letterSpacing: 1, background: s.on ? '#2f7d3b' : '#5e3a1a', color: '#fbe8c0', boxShadow: inset(2, '#3a1a1e') }}>
            {s.on ? 'On' : 'Off'}
          </button>
        </div>
        {FADERS.map(({ key, name }) => (
          <Fader key={key} name={name} value={s[key]} disabled={!s.on} onChange={(v) => sound.set({ [key]: v } as Partial<SoundSettings>)} onDone={() => key === 'sfx' && sound.cue({ cue: 'poke', thing: 'cart', pan: 0 })} />
        ))}
        <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 13, lineHeight: 1.35, color: '#5a3a2a' }}>Tap the river, the fire or the birds: the canyon answers.</p>
        <button type="button" onClick={onClose} style={s.on ? { ...goldButton, height: 44, fontSize: 15 } : { ...darkButton, height: 44 }}>
          Done
        </button>
      </div>
    </div>
  )
}

function Fader({ name, value, disabled, onChange, onDone }: { name: string; value: number; disabled: boolean; onChange: (v: number) => void; onDone: () => void }) {
  const percent = Math.round(value * 100)
  return (
    <label style={{ display: 'grid', gridTemplateColumns: '70px 1fr 40px', alignItems: 'center', gap: 10, opacity: disabled ? 0.45 : 1 }}>
      <span style={label('#7a4c22', 12)}>{name}</span>
      <input className="fader" type="range" min={0} max={100} step={5} value={percent} disabled={disabled} onChange={(e) => onChange(Number(e.target.value) / 100)} onPointerUp={onDone} aria-valuetext={`${percent}%`} />
      <span style={{ ...label('#3a1a1e', 12), letterSpacing: 0, textAlign: 'right' }}>{percent}%</span>
    </label>
  )
}
