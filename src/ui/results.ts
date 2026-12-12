import { tierForGold, type Tier } from '../engine'

// Finished days, kept in this browser so the archive can show how each went. Keyed by the day (its
// date). Scores from the old one-puzzle-a-day format lived under other keys and are cleared.

export interface SavedResult {
  gold: number
  tier: Tier
}

const KEY = 'panful:scores'
const OLD_KEYS = ['panful:results', 'sieve:results', 'sieve:days']

/** Re-ranks saved results by the current tiers (a tier depends only on the gold) and drops broken entries. */
export function migrateResults(all: Record<string, SavedResult>): { results: Record<string, SavedResult>; changed: boolean } {
  const results: Record<string, SavedResult> = {}
  let changed = false
  for (const [id, saved] of Object.entries(all)) {
    if (typeof saved?.gold !== 'number') {
      changed = true
      continue
    }
    const tier = tierForGold(saved.gold)
    if (tier !== saved.tier) changed = true
    results[id] = { gold: saved.gold, tier }
  }
  return { results, changed }
}

export function loadResults(): Record<string, SavedResult> {
  try {
    for (const k of OLD_KEYS) localStorage.removeItem(k)
    const { results, changed } = migrateResults(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, SavedResult>)
    if (changed) localStorage.setItem(KEY, JSON.stringify(results))
    return results
  } catch {
    return {}
  }
}

/** Keeps the best result for each day. */
export function saveResult(dayId: string, result: SavedResult): void {
  try {
    const all = loadResults()
    if (!all[dayId] || all[dayId].gold < result.gold) all[dayId] = result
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
 * today's pan is still unplayed, so the streak only breaks once a day is actually missed). Days
 * before `since` (the schedule's first day) don't count: they were played on an older schedule.
 */
export function streakOn(today: string, days: readonly string[] = loadDays(), since = ''): number {
  const played = new Set(days)
  let day = played.has(today) ? today : dayBefore(today)
  let n = 0
  while (day >= since && played.has(day)) {
    n++
    day = dayBefore(day)
  }
  return n
}
