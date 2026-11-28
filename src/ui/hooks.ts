import { useSyncExternalStore } from 'react'

// Small external-store hooks, so components never read the clock or window during render.

const REDUCED = '(prefers-reduced-motion: reduce)'

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(REDUCED)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  )
}

// A shared one-second clock.
let now = Date.now()
const clockListeners = new Set<() => void>()
let clockTimer: number | undefined

function subscribeClock(onTick: () => void) {
  now = Date.now()
  clockListeners.add(onTick)
  if (clockTimer === undefined) {
    clockTimer = window.setInterval(() => {
      now = Date.now()
      clockListeners.forEach((l) => l())
    }, 1000)
  }
  return () => {
    clockListeners.delete(onTick)
    if (clockListeners.size === 0) {
      window.clearInterval(clockTimer)
      clockTimer = undefined
    }
  }
}

/** Current time in ms, updated once a second while any component is listening. */
export function useNow(): number {
  return useSyncExternalStore(subscribeClock, () => now, () => now)
}

// The design is a 390×844 phone artboard.
export const ARTBOARD_W = 390
export const ARTBOARD_H = 844

/**
 * Scale for the phone column: the largest whole number that fits the window,
 * or a fractional fit when even 1× doesn't (small phones, short windows).
 */
function computeScale(): number {
  const fit = Math.min(window.innerWidth / ARTBOARD_W, window.innerHeight / ARTBOARD_H)
  return fit >= 1 ? Math.floor(fit) : fit
}

export function useArtboardScale(): number {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener('resize', onChange)
      return () => window.removeEventListener('resize', onChange)
    },
    computeScale,
    () => 1,
  )
}
