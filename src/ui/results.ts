import type { Tier } from '../engine'

// Finished pans, kept in this browser so the archive can show how each one went.

export interface SavedResult {
  gold: number
  tier: Tier
}

const KEY = 'sieve:results'

export function loadResults(): Record<string, SavedResult> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, SavedResult>
  } catch {
    return {}
  }
}

/** Keeps the best result for each puzzle. */
export function saveResult(puzzleId: string, result: SavedResult): void {
  try {
    const all = loadResults()
    if (!all[puzzleId] || all[puzzleId].gold < result.gold) all[puzzleId] = result
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    // Private mode or storage full: results just aren't remembered.
  }
}
