// One animation-frame loop for everything drawn by script (the canyon scene, the water in the gold
// pan). Subscribers at the same rate draw on the same display frames, so the browser composites
// them together instead of waking up for each one in turn.

type Draw = (now: number) => void
interface Sub {
  interval: number
  draw: Draw
}

/**
 * Set by the scene once this device has shown it can't keep up at 60 frames a second: everything
 * drawn by script then drops to 30, on the same frames.
 */
export const pace = { half: false }

const subs = new Set<Sub>()
/** When each rate last drew, shared by every subscriber at that rate. */
const lastAt = new Map<number, number>()
let raf = 0

function loop(now: number) {
  raf = requestAnimationFrame(loop)
  const due = new Map<number, boolean>()
  for (const s of subs) {
    let go = due.get(s.interval)
    if (go === undefined) {
      // A couple of milliseconds' slack, so 60 a second on a 120 Hz screen is every other frame, not every third.
      go = now - (lastAt.get(s.interval) ?? -Infinity) >= s.interval - 2
      if (go) lastAt.set(s.interval, now)
      due.set(s.interval, go)
    }
    if (go) s.draw(now)
  }
}

/** Calls `draw` up to `fps` times a second, on display frames. Returns the unsubscribe. */
export function onFrame(fps: number, draw: Draw): () => void {
  const sub: Sub = { interval: 1000 / fps, draw }
  subs.add(sub)
  if (!raf) raf = requestAnimationFrame(loop)
  return () => {
    subs.delete(sub)
    if (!subs.size && raf) {
      cancelAnimationFrame(raf)
      raf = 0
      lastAt.clear()
    }
  }
}
