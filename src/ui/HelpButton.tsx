import { useCallback, useState } from 'react'
import { buttonReset, inset } from './pixel'
import { Tutorial } from './Tutorial'

/** A "?" beside the sound button: opens the illustrated how-to-play guide over the round. */
export function HelpButton({ size }: { size: number }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button
        type="button"
        aria-label="How to play"
        title="How to play"
        className="sound-button help-button"
        onClick={() => setOpen(true)}
        style={{ ...buttonReset, flex: 'none', position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center', background: '#2a1a14', color: '#ffd34d', boxShadow: inset(2, '#7a4c22') }}
      >
        ?
      </button>
      {open && <Tutorial doneLabel="Got it" onClose={close} onDone={close} />}
    </>
  )
}
