import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Tier } from '../engine'
import { aroundFor, cuesFor, moodFor, type Moment } from './cues'
import { sound } from './sound'

export function useSoundSettings() {
  return useSyncExternalStore(sound.subscribe, sound.get, sound.get)
}

/** Plays the game: music and surroundings follow each screen, and every move makes its sound. */
export function useGameSound({ screen, game }: Moment, stage: number, tier: Tier | null) {
  const before = useRef<Moment>({ screen, game })
  useEffect(() => {
    const now = { screen, game }
    for (const c of cuesFor(before.current, now, tier)) sound.cue(c)
    before.current = now
    sound.follow(moodFor(now, tier), stage, aroundFor(now, tier))
  }, [screen, game, stage, tier])

  // The first tap or key starts the sound; every button knocks on wood.
  useEffect(() => {
    const wake = () => sound.wake()
    const click = (e: MouseEvent) => {
      const b = (e.target as Element | null)?.closest?.('button')
      if (b && !b.disabled) sound.cue({ cue: 'tap' })
    }
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500))
    idle(() => sound.preload())
    const opts = { capture: true, passive: true } as const
    const types = ['pointerdown', 'pointerup', 'keydown'] as const
    for (const type of types) document.addEventListener(type, wake, opts)
    document.addEventListener('click', click, opts)
    return () => {
      for (const type of types) document.removeEventListener(type, wake, opts)
      document.removeEventListener('click', click, opts)
    }
  }, [])
}
