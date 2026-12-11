import { useEffect, useRef } from 'react'
import { SLATE, buttonReset, darkButton, goldButton, inset, key, shadow } from './pixel'

// Settings, from the gear on the title: the picture guide lives here. The same slate board as the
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
        <button type="button" onClick={onGuide} style={{ ...darkButton, height: 44, fontSize: 14 }}>
          Picture guide
        </button>
        <button type="button" onClick={onClose} style={{ ...goldButton, height: 48 }}>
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
      style={{ ...buttonReset, flex: 'none', position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center', background: SLATE.face, color: '#ffd34d', boxShadow: shadow(inset(2, SLATE.line), key(SLATE.edge, 2)) }}
    >
      <svg aria-hidden width={Math.round(size * 0.62)} height={Math.round(size * 0.62)} viewBox="0 0 16 16" fill="currentColor">
        <path fillRule="evenodd" d="M6.6 1h2.8l.4 2 1.2.7 1.9-.7 1.4 2.4-1.5 1.3v1.4l1.5 1.3-1.4 2.4-1.9-.7-1.2.7-.4 2H6.6l-.4-2-1.2-.7-1.9.7-1.4-2.4 1.5-1.3V7.3L1.7 6l1.4-2.4 1.9.7 1.2-.7zM8 5.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8" />
      </svg>
    </button>
  )
}
