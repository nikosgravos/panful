// Which sounds a move makes: a pure comparison of the game before and after, so every way of making
// a move (button, Enter, a stale click) sounds the same, and nothing plays twice.
import { PAN_COUNT, type GameState, type Tier } from '../engine'
import type { Mood } from './music'
import type { Place, Surroundings } from './nature'
import type { Thing } from './soundstage'

export type Screen = 'title' | 'archive' | 'play' | 'result'

/**
 * The wash, timed to match the sluice on screen (Play.tsx): the first sieve shows its verdict
 * VERDICT_MS after the answer drops in, and each sieve below it SIEVE_MS later.
 */
export const VERDICT_MS = 420
export const SIEVE_MS = 300

/** When the verdict of sieve `k` (0-based) lands, in ms after the drop. */
export const sieveAt = (k: number) => VERDICT_MS + k * SIEVE_MS

export type Cue =
  // Getting around
  | { cue: 'start' }
  | { cue: 'page' }
  | { cue: 'camp' }
  // A pan: dropped in, shaken, then washed down the sieves. `passed` is how many it got through
  // (each one chimes, a step higher), `caught` whether one caught it.
  | { cue: 'drop' }
  | { cue: 'shake' }
  | { cue: 'wash'; passed: number; caught: boolean }
  // The vein struck: a fanfare.
  | { cue: 'strike' }
  // Six pans, no vein.
  | { cue: 'dry'; after: number }
  // The result
  | { cue: 'tier'; tier: Tier }
  // Controls
  | { cue: 'tap' }
  | { cue: 'type' }
  | { cue: 'erase' }
  | { cue: 'wrong' }
  | { cue: 'share' }
  // The scenery, tapped. `pan` is where (−1…1).
  | { cue: 'poke'; thing: Thing; pan: number }

export interface Moment {
  screen: Screen
  game: Pick<GameState, 'puzzleId' | 'pans' | 'status' | 'end'>
}

/** The sounds of going from one moment to the next, in order. */
export function cuesFor(prev: Moment, next: Moment, tier: Tier | null): Cue[] {
  const out: Cue[] = []
  const a = prev.screen, b = next.screen
  if (a !== b) {
    if (a === 'title' && b === 'play') out.push({ cue: 'start' })
    else if (a === 'archive' || b === 'archive') out.push({ cue: 'page' })
    else if (b === 'title') out.push({ cue: 'camp' })
    else if (b === 'result') out.push({ cue: 'tier', tier: tier ?? 'fool' })
  }
  // The next round of the day.
  if (a === 'play' && b === 'play' && prev.game.puzzleId && prev.game.puzzleId !== next.game.puzzleId) out.push({ cue: 'start' })
  if (prev.game.puzzleId !== next.game.puzzleId || next.game.pans.length <= prev.game.pans.length) return out
  for (const p of next.game.pans.slice(prev.game.pans.length)) {
    // A pan lost to the clock washes nothing down (the answer box knocks for it).
    if (p.timedOut) continue
    const vein = p.passed >= 5
    out.push({ cue: 'drop' }, { cue: 'shake' }, { cue: 'wash', passed: p.passed, caught: !vein })
    if (vein) out.push({ cue: 'strike' })
  }
  if (next.game.end === 'dry' && prev.game.end !== 'dry') out.push({ cue: 'dry', after: next.game.pans.at(-1)!.passed })
  return out
}

/** The music's mood right now. */
export function moodFor({ screen, game }: Moment, tier: Tier | null): Mood {
  switch (screen) {
    case 'title':
    case 'archive':
      return 'camp'
    case 'play':
      if (game.status === 'done') return game.end === 'struck' ? 'gold' : 'dusk'
      return game.pans.length === PAN_COUNT - 1 ? 'tense' : 'work'
    case 'result':
      return tier === null || tier === 'fool' || tier === 'copper' ? 'dusk' : tier === 'bronze' || tier === 'silver' ? 'camp' : 'gold'
  }
}

/** What is around, as the scene draws it. The last pan is tense. */
export function aroundFor({ screen, game }: Moment, tier: Tier | null): Surroundings {
  const place: Place = screen === 'title' || screen === 'archive' ? 'mine' : 'river'
  return { place, rain: screen === 'result' && tier === 'fool', tense: screen === 'play' && game.status !== 'done' && game.pans.length === PAN_COUNT - 1 }
}
