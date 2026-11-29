import { useSyncExternalStore } from 'react'

// Small external-store hooks, so components never read the clock or window during render.

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export function useReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)')
}

/**
 * Wide screens get one column of UI on the right, PANEL_WIDTH CSS pixels including its margins,
 * and the scene shifts left to stay clear of it. Keep in sync with the wide layout in index.css.
 */
export const WIDE_QUERY = '(min-width: 1000px) and (min-height: 560px)'
export const PANEL_WIDTH = 500

export function useWide(): boolean {
  return useMediaQuery(WIDE_QUERY)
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

/** Mouse or trackpad: safe to autofocus inputs without popping up a touch keyboard. */
export const FINE_POINTER = typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
