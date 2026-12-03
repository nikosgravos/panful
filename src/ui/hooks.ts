import { useDeferredValue, useMemo, useState, useSyncExternalStore } from 'react'
import { todaysPuzzle } from '../content'
import type { Puzzle, PuzzleContext } from '../engine'
import { readTyped } from './typed'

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
 * Wide screens show the pan and one 440px column of UI side by side, centred together. The scene
 * draws the pan `shift` CSS pixels left of the window's centre, and keeps its design narrow enough
 * to leave `reserve` pixels for the column. Keep in sync with the wide layout in index.css.
 */
export const WIDE_QUERY = '(min-width: 1000px) and (min-height: 560px)'
export const WIDE_LAYOUT = { shift: 232, reserve: 524 }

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

/** Today's puzzle. Re-renders only when the day turns, not every second. */
export function useToday(): Puzzle {
  return useSyncExternalStore(subscribeClock, () => todaysPuzzle(now), () => todaysPuzzle(now))
}

/**
 * A stopwatch started when the component mounts (each answer step remounts its controls), for
 * the pay clock: `elapsed` for display, updated once a second, and `read()` for the exact time
 * when the player submits.
 */
export function useStopwatch(): { elapsed: number; read: () => number } {
  const [start] = useState(() => Date.now())
  const current = useNow()
  return { elapsed: Math.max(0, current - start), read: () => Date.now() - start }
}

/**
 * What the text being typed will count as, when autocorrect changes it ("ricota" → "Ricotta"), so
 * the player sees the correction before submitting; `null` while it reads as typed or matches
 * nothing. Matched in the background (deferred), so typing never waits on a big list.
 */
export function useAutocorrect(ctx: PuzzleContext, value: string, fits = 0, hintFilter = fits): string | null {
  const typed = useDeferredValue(value)
  return useMemo(() => {
    const t = readTyped(ctx, typed, fits, hintFilter)
    return t.kind === 'match' && t.corrected ? t.answer.name : null
  }, [ctx, typed, fits, hintFilter])
}

/** Mouse or trackpad: safe to autofocus inputs without popping up a touch keyboard. */
export const FINE_POINTER = typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
