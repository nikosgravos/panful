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

// On 2026-12-12 the days were re-dated one day earlier, so day #1 falls on 2026-12-11, the pan date
// (New York's) when it went live. What was saved for 2026-12-12 on moves to the day before with its
// day; anything older came from the previous schedule, whose dates now belong to other pans.
const SCHEDULE_KEY = 'panful:schedule'
const SCHEDULE = '2'
const MOVED_FROM = '2026-12-12'

/** Saved dates under the current schedule: old-schedule ones dropped, re-dated ones moved a day back. */
export function rescheduleDates(dates: readonly string[]): Map<string, string> {
  const moved = new Map<string, string>()
  for (const d of dates) if (d >= MOVED_FROM) moved.set(d, dayBefore(d))
  return moved
}

function reschedule(): void {
  if (localStorage.getItem(SCHEDULE_KEY) === SCHEDULE) return
  const scores = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, SavedResult>
  const moved = rescheduleDates(Object.keys(scores))
  localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...moved].map(([from, to]) => [to, scores[from]]))))
  const days = JSON.parse(localStorage.getItem(DAYS_KEY) ?? '[]') as unknown
  const dates = Array.isArray(days) ? days.filter((d): d is string => typeof d === 'string') : []
  localStorage.setItem(DAYS_KEY, JSON.stringify([...rescheduleDates(dates).values()].sort()))
  localStorage.setItem(SCHEDULE_KEY, SCHEDULE)
}

export function loadResults(): Record<string, SavedResult> {
  try {
    reschedule()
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

// The daily streak: the dates of every pan the player has finished (today's, or any other from All pans).
const DAYS_KEY = 'panful:days'

export function loadDays(): string[] {
  try {
    reschedule()
    const days = JSON.parse(localStorage.getItem(DAYS_KEY) ?? '[]') as unknown
    return Array.isArray(days) ? days.filter((d): d is string => typeof d === 'string') : []
  } catch {
    return []
  }
}

/** Marks a pan (its date, YYYY-MM-DD) as played. */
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

const dayAfter = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
}

/**
 * The unbroken chain of played pans that runs through `today`: back from today (or from yesterday
 * while today's pan is still unplayed, so the streak only breaks once a day is actually missed), and
 * on into the days ahead played early, as long as each joins the last. A day further on with a gap
 * before it doesn't count. Days before `since` (the schedule's first day) don't either.
 */
export function streakOn(today: string, days: readonly string[] = loadDays(), since = ''): number {
  const played = new Set(days)
  let n = 0
  for (let day = played.has(today) ? today : dayBefore(today); day >= since && played.has(day); day = dayBefore(day)) n++
  if (played.has(today)) for (let day = dayAfter(today); played.has(day); day = dayAfter(day)) n++
  return n
}
