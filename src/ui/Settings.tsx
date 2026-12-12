import { useEffect, useRef } from 'react'
import { sound } from '../audio/sound'
import { useSoundSettings } from '../audio/useSound'
import { GearIcon } from './PixelIcon'
import { darkButton, goldButton, iconButton, iconSize } from './pixel'

// Settings, from the gear on the title: a plain dark panel (no wood), one row per setting.
// The sound row does what the speaker beside the gear does; the guide row opens the picture guide.

export function Settings({ onClose, onGuide }: { onClose: () => void; onGuide: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const { on } = useSoundSettings()

  useEffect(() => {
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const small = { ...darkButton, height: 34, minWidth: 76, padding: '0 12px', fontSize: 18, letterSpacing: 1.5 }

  return (
    <div className="tut-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} className="settings" role="dialog" aria-modal="true" aria-labelledby="settings-title" tabIndex={-1}>
        <div className="settings-head">
          <h2 id="settings-title">Settings</h2>
          <button type="button" className="settings-close" onClick={onClose} aria-label="Close settings">
            ×
          </button>
        </div>
        <ul className="settings-rows">
          <li>
            <span>
              <b id="settings-sound">Sound</b>
              <small>Music, the river and effects</small>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-labelledby="settings-sound"
              onClick={() => sound.set({ on: !on })}
              style={on ? { ...small, background: '#ffd34d', color: '#1a0f0b', boxShadow: 'none' } : small}
            >
              {on ? 'On' : 'Off'}
            </button>
          </li>
          <li>
            <span>
              <b>How to play</b>
              <small>Four pictures, under a minute</small>
            </span>
            <button type="button" onClick={onGuide} style={small}>
              Guide
            </button>
          </li>
        </ul>
        <button type="button" onClick={onClose} style={{ ...goldButton, height: 46, fontSize: 22 }}>
          Done
        </button>
      </div>
    </div>
  )
}

/** The gear in the title's corner, next to the speaker: a pixel icon with nothing behind it. */
export function SettingsButton({ size, onClick }: { size: number; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Settings"
      title="Settings"
      className="sound-button bare-icon"
      onClick={onClick}
      style={{ ...iconButton(size), color: '#ffd34d' }}
    >
      <GearIcon size={iconSize(size)} />
    </button>
  )
}
