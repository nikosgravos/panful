import { tierForGold, type Tier } from '../engine'

// Finished pans, kept in this browser so the archive can show how each one went. Keyed by each
// puzzle's permanent id (in its file), never by its date, so moving a puzzle keeps its score.

export interface SavedResult {
  gold: number
  tier: Tier
}

const KEY = 'panful:results'

/**
 * Results used to be keyed by date ("pan-2026-11-29"), so moving puzzles moved scores between
 * them. Each old date key goes to the puzzle that had that date when it was last used: the
 * schedule from before the move to permanent ids (2026-11-22 to 11-29), plus the dates only an
 * earlier or a later schedule used.
 */
const LEGACY: Record<string, string> = {
  'pan-2026-11-20': 'film-classics',
  'pan-2026-11-21': 'city-high-altitude',
  'pan-2026-11-22': 'film-classics',
  'pan-2026-11-23': 'city-high-altitude',
  'pan-2026-11-24': 'painter-french',
  'pan-2026-11-25': 'tv-short-runs',
  'pan-2026-11-26': 'scientist-women',
  'pan-2026-11-27': 'war-19th-century',
  'pan-2026-11-28': 'video-games-easy',
  'pan-2026-11-29': 'songs-solo-hits',
  'pan-2026-11-30': 'video-games-easy',
  'pan-2026-12-01': 'war-19th-century',
}

/**
 * Brings saved results up to date: moves those saved under old date keys to permanent ids (keeping
 * the best for each), and re-ranks every one by the current tiers. A tier depends only on the gold,
 * so a 2,500 saved as a Golden Pan before Diamond existed becomes a Diamond Pan, a 2,300 a Platinum
 * Pan, and so on.
 */
export function migrateResults(all: Record<string, SavedResult>): { results: Record<string, SavedResult>; changed: boolean } {
  const results: Record<string, SavedResult> = {}
  let changed = false
  for (const [key, saved] of Object.entries(all)) {
    const id = key.startsWith('pan-') ? LEGACY[key] : key
    if (id !== key) changed = true
    if (!id || typeof saved?.gold !== 'number') continue
    const tier = tierForGold(saved.gold)
    if (tier !== saved.tier) changed = true
    const result = { gold: saved.gold, tier }
    if (!results[id] || results[id].gold < result.gold) results[id] = result
  }
  return { results, changed }
}

/** Scores saved before the game became Panful (under sieve:…) were reset; clear the leftovers. */
function dropOldKeys(): void {
  try {
    localStorage.removeItem('sieve:results')
    localStorage.removeItem('sieve:days')
  } catch {
    // Storage unavailable: nothing to clear.
  }
}

export function loadResults(): Record<string, SavedResult> {
  dropOldKeys()
  try {
    const { results, changed } = migrateResults(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, SavedResult>)
    if (changed) localStorage.setItem(KEY, JSON.stringify(results))
    return results
  } catch {
    return {}
  }
}

/** Keeps the best result for each puzzle (by its permanent id). */
export function saveResult(puzzleId: string, result: SavedResult): void {
  try {
    const all = loadResults()
    if (!all[puzzleId] || all[puzzleId].gold < result.gold) all[puzzleId] = result
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    // Private mode or storage full: results just aren't remembered.
  }
}

// The daily streak: the pan dates on which the player finished that day's pan (replays from the
// archive don't count).
const DAYS_KEY = 'panful:days'

export function loadDays(): string[] {
  try {
    const days = JSON.parse(localStorage.getItem(DAYS_KEY) ?? '[]') as unknown
    return Array.isArray(days) ? days.filter((d): d is string => typeof d === 'string') : []
  } catch {
    return []
  }
}

/** Marks today's pan (its date, YYYY-MM-DD) as played. */
export function recordDay(date: string): void {
  try {
    const days = new Set(loadDays())
    days.add(date)
    localStorage.setItem(DAYS_KEY, JSON.stringify([...days].sort().slice(-400)))
  } catch {
    // Not remembered.
  }
}

const dayBefore = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)
}

/**
 * Days in a row with today's pan played, counting back from `today` (or from yesterday while
 * today's pan is still unplayed, so the streak only breaks once a day is actually missed).
 */
export function streakOn(today: string, days: readonly string[] = loadDays()): number {
  const played = new Set(days)
  let day = played.has(today) ? today : dayBefore(today)
  let n = 0
  while (played.has(day)) {
    n++
    day = dayBefore(day)
  }
  return n
}
