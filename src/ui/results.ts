import type { Tier } from '../engine'

// Finished pans, kept in this browser so the archive can show how each one went. Keyed by each
// puzzle's permanent id (in its file), never by its date, so moving a puzzle keeps its score.

export interface SavedResult {
  gold: number
  tier: Tier
}

const KEY = 'sieve:results'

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

/** Moves results saved under old date keys to permanent ids (keeping the best for each). */
export function migrateResults(all: Record<string, SavedResult>): { results: Record<string, SavedResult>; changed: boolean } {
  const results: Record<string, SavedResult> = {}
  let changed = false
  for (const [key, result] of Object.entries(all)) {
    const id = key.startsWith('pan-') ? LEGACY[key] : key
    if (id !== key) changed = true
    if (!id) continue
    if (!results[id] || results[id].gold < result.gold) results[id] = result
  }
  return { results, changed }
}

export function loadResults(): Record<string, SavedResult> {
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
