import { sound } from '../audio/sound'
import { useSoundSettings } from '../audio/useSound'
import { SpeakerIcon } from './PixelIcon'
import { iconButton, iconSize } from './pixel'

/** The speaker, a pixel icon with nothing behind it: one tap turns the sound on or off. */
export function SoundButton({ size }: { size: number }) {
  const { on } = useSoundSettings()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Sound"
      title={on ? 'Sound on' : 'Sound off'}
      className="sound-button bare-icon"
      onClick={() => sound.set({ on: !on })}
      style={{ ...iconButton(size), color: on ? '#ffd34d' : '#e8d3a8' }}
    >
      <SpeakerIcon on={on} size={iconSize(size)} />
    </button>
  )
}
