import { useEffect, useRef } from 'react'
import { sound } from '../audio/sound'
import { useSoundSettings } from '../audio/useSound'
import type { SoundSettings } from '../audio/settings'
import { buttonReset, darkButton, goldButton, inset } from './pixel'

// Settings, from the gear on the title: the sound, and the picture guide. The same wooden board as
// the guide itself.

const VOLUMES: readonly [keyof Omit<SoundSettings, 'on'>, string][] = [
  ['music', 'Music'],
  ['nature', 'River and birds'],
  ['sfx', 'Effects'],
]

export function Settings({ onClose, onGuide }: { onClose: () => void; onGuide: () => void }) {
  const settings = useSoundSettings()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="tut-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} className="tut settings" role="dialog" aria-modal="true" aria-labelledby="settings-title" tabIndex={-1}>
        <button type="button" className="tut-close" onClick={onClose} aria-label="Close settings">
          ×
        </button>
        <h2 id="settings-title" className="tut-title">
          Settings
        </h2>
        <label className="settings-row">
          <span>Sound</span>
          <input type="checkbox" role="switch" className="settings-switch" checked={settings.on} onChange={(e) => sound.set({ on: e.target.checked })} />
        </label>
        {VOLUMES.map(([key, name]) => (
          <label key={key} className="settings-row" data-off={!settings.on || undefined}>
            <span>{name}</span>
            <input type="range" min={0} max={1} step={0.05} value={settings[key]} disabled={!settings.on} onChange={(e) => sound.set({ [key]: Number(e.target.value) })} />
          </label>
        ))}
        <button type="button" onClick={onGuide} style={{ ...darkButton, height: 44, fontSize: 14, marginTop: 4 }}>
          Picture guide
        </button>
        <button type="button" onClick={onClose} style={{ ...goldButton, height: 48, fontSize: 17, letterSpacing: 3 }}>
          Done
        </button>
      </div>
    </div>
  )
}

/** The gear in the title's corner, next to the speaker. */
export function SettingsButton({ size, onClick }: { size: number; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Settings"
      title="Settings"
      className="sound-button"
      onClick={onClick}
      style={{ ...buttonReset, flex: 'none', position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center', background: '#2a1a14', color: '#ffd34d', boxShadow: inset(2, '#7a4c22') }}
    >
      <svg aria-hidden width={Math.round(size * 0.62)} height={Math.round(size * 0.62)} viewBox="0 0 16 16" fill="currentColor">
        <path fillRule="evenodd" d="M6.6 1h2.8l.4 2 1.2.7 1.9-.7 1.4 2.4-1.5 1.3v1.4l1.5 1.3-1.4 2.4-1.9-.7-1.2.7-.4 2H6.6l-.4-2-1.2-.7-1.9.7-1.4-2.4 1.5-1.3V7.3L1.7 6l1.4-2.4 1.9.7 1.2-.7zM8 5.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8" />
      </svg>
    </button>
  )
}
