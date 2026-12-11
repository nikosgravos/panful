import { sound } from '../audio/sound'
import { useSoundSettings } from '../audio/useSound'
import { SLATE, buttonReset, inset, key, shadow } from './pixel'

/** The speaker: one tap turns the sound on or off. */
export function SoundButton({ size }: { size: number }) {
  const { on } = useSoundSettings()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Sound"
      title={on ? 'Sound on' : 'Sound off'}
      className="sound-button"
      onClick={() => sound.set({ on: !on })}
      style={{ ...buttonReset, flex: 'none', position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center', background: SLATE.face, color: on ? '#ffd34d' : '#8fa6aa', boxShadow: shadow(inset(2, SLATE.line), key(SLATE.edge, 2)) }}
    >
      <Speaker on={on} size={Math.round(size * 0.62)} />
    </button>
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
