// Which sounds a move makes: a pure comparison of the game before and after, so every way of making
// a move (button, Enter, a stale click) sounds the same, and nothing plays twice.
import type { GameState, Tier } from '../engine'
import type { Mood } from './music'
import type { Place, Surroundings } from './nature'
import type { Thing } from './soundstage'

export type Screen = 'title' | 'archive' | 'pan' | 'shake' | 'claim' | 'result'

export type Cue =
  // Getting around
  | { cue: 'start' }
  | { cue: 'page' }
  | { cue: 'camp' }
  // Panning. `n` is the filter, 1–5; `pay` the share of full gold (1, or less when slow).
  | { cue: 'drop' }
  | { cue: 'shake' }
  | { cue: 'pass'; n: number; pay: number }
  | { cue: 'miss' }
  | { cue: 'rescue'; pay: number }
  | { cue: 'bust' }
  | { cue: 'leave' }
  // The Claim Jumper
  | { cue: 'jumper' }
  | { cue: 'dodged' }
  | { cue: 'jumped' }
  | { cue: 'walk' }
  // The result
  | { cue: 'tier'; tier: Tier }
  // Controls
  | { cue: 'tap' }
  | { cue: 'type' }
  | { cue: 'erase' }
  | { cue: 'wrong' }
  | { cue: 'swap' }
  | { cue: 'late' }
  | { cue: 'share' }
  // The scenery, tapped. `pan` is where (−1…1).
  | { cue: 'poke'; thing: Thing; pan: number }

export interface Moment {
  screen: Screen
  game: Pick<GameState, 'puzzleId' | 'log' | 'status' | 'end'>
}

/** The sounds of going from one moment to the next, in order. */
export function cuesFor(prev: Moment, next: Moment, tier: Tier | null): Cue[] {
  const out: Cue[] = []
  const a = prev.screen, b = next.screen
  if (a !== b) {
    if (a === 'title' && b === 'pan') out.push({ cue: 'start' })
    else if (a === 'archive' || b === 'archive') out.push({ cue: 'page' })
    else if (b === 'title') out.push({ cue: 'camp' })
    else if (b === 'claim') out.push({ cue: 'jumper' })
    else if (b === 'result') out.push({ cue: 'tier', tier: tier ?? 'fool' })
  }
  if (prev.game.puzzleId !== next.game.puzzleId || next.game.log.length <= prev.game.log.length) return out
  for (const e of next.game.log.slice(prev.game.log.length)) {
    switch (e.type) {
      case 'repan':
        out.push({ cue: 'drop' })
        break
      case 'reveal':
        if (e.filterIndex === 0) out.push({ cue: 'drop' })
        out.push({ cue: 'shake' }, e.survived ? { cue: 'pass', n: e.filterIndex + 1, pay: e.pace } : { cue: 'miss' })
        break
      case 'salvage':
        out.push(e.ok ? { cue: 'rescue', pay: e.pace } : { cue: e.to ? 'bust' : 'leave' })
        break
      case 'claim':
        out.push({ cue: e.jumped ? 'jumped' : 'dodged' })
        break
      case 'walk':
        out.push({ cue: 'walk' })
        break
    }
  }
  return out
}

/** The music's mood right now. */
export function moodFor({ screen, game }: Moment, tier: Tier | null): Mood {
  switch (screen) {
    case 'title':
    case 'archive':
      return 'camp'
    case 'pan':
      return 'work'
    case 'shake':
      return game.status === 'done' ? 'dusk' : 'work'
    case 'claim':
      return game.status !== 'done' ? 'jumper' : game.end === 'held' ? 'gold' : game.end === 'jumped' ? 'dusk' : 'camp'
    case 'result':
      return tier === null || tier === 'fool' || tier === 'copper' ? 'dusk' : tier === 'bronze' || tier === 'silver' ? 'camp' : 'gold'
  }
}

/** What is around, as the scene draws it. */
export function aroundFor({ screen, game }: Moment, tier: Tier | null): Surroundings {
  const place: Place = screen === 'title' || screen === 'archive' ? 'mine' : 'river'
  return { place, rain: screen === 'result' && tier === 'fool', tense: screen === 'claim' && game.status !== 'done' }
}
