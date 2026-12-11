import { useEffect, useRef } from 'react'
import { GearIcon } from './PixelIcon'
import { darkButton, goldButton, iconButton, iconSize } from './pixel'

// Settings, from the gear on the title: the picture guide lives here. The same wooden board as the
// guide itself. (The sound has its own button, the speaker beside the gear.)

export function Settings({ onClose, onGuide }: { onClose: () => void; onGuide: () => void }) {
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
        <p className="tut-text">How to play, in four pictures.</p>
        <button type="button" onClick={onGuide} style={{ ...darkButton, height: 44, fontSize: 20 }}>
          Picture guide
        </button>
        <button type="button" onClick={onClose} style={{ ...goldButton, height: 48 }}>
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
