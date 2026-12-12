import { describe, expect, it } from 'vitest'
import { DAYS, PUZZLES } from '../content'
import { migrateResults } from './results'

describe('saved results', () => {
  it('are kept per day, and rounds have permanent ids', () => {
    const ids = PUZZLES.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(new Set(DAYS.map((d) => d.id)).size).toBe(DAYS.length)
  })

  it('re-ranks results saved under older tiers by the current ones, dropping broken ones', () => {
    const { results, changed } = migrateResults({
      '2026-12-06': { gold: 2500, tier: 'golden' }, // perfect: Diamond
      '2026-12-07': { gold: 2300, tier: 'golden' }, // now Platinum
      '2026-12-08': { gold: 1500, tier: 'silver' }, // still Silver
      '2026-12-09': { tier: 'silver' } as never,
    })
    expect(changed).toBe(true)
    expect(Object.fromEntries(Object.entries(results).map(([id, r]) => [id, r.tier]))).toEqual({ '2026-12-06': 'diamond', '2026-12-07': 'platinum', '2026-12-08': 'silver' })
    expect(migrateResults(results).changed).toBe(false)
  })
})

describe('daily streak', () => {
  it('counts days in a row, from today or (while today is unplayed) yesterday', async () => {
    const { streakOn } = await import('./results')
    const days = ['2026-11-26', '2026-11-27', '2026-11-28']
    expect(streakOn('2026-11-28', days)).toBe(3)
    expect(streakOn('2026-11-29', days)).toBe(3) // today not played yet: still alive
    expect(streakOn('2026-11-30', days)).toBe(0) // a day was missed
    expect(streakOn('2026-11-28', ['2026-11-25', '2026-11-27', '2026-11-28'])).toBe(2)
    expect(streakOn('2027-01-01', ['2026-12-30', '2026-12-31', '2027-01-01'])).toBe(3)
  })
  it('ignores days played before the schedule began', async () => {
    const { streakOn } = await import('./results')
    const days = ['2026-12-10', '2026-12-11', '2026-12-12']
    expect(streakOn('2026-12-12', days, '2026-12-12')).toBe(1)
    expect(streakOn('2026-12-13', days, '2026-12-12')).toBe(1) // today not played yet
    expect(streakOn('2026-12-12', days)).toBe(3)
  })
  it('counts days ahead played early, but only while they join the chain', async () => {
    const { streakOn } = await import('./results')
    expect(streakOn('2026-12-11', ['2026-12-11', '2026-12-12'])).toBe(2) // today and tomorrow
    expect(streakOn('2026-12-11', ['2026-12-11', '2026-12-12', '2026-12-13', '2027-01-21'])).toBe(3) // day 42 stands apart
    expect(streakOn('2026-12-11', ['2026-12-11', '2027-01-21'])).toBe(1)
    expect(streakOn('2026-12-11', ['2026-12-12', '2026-12-13'])).toBe(0) // today unplayed: the days ahead don't join yet
    expect(streakOn('2026-12-12', ['2026-12-11', '2026-12-13'])).toBe(1) // yesterday still counts until today ends
  })
})

describe('re-dated schedule', () => {
  it('moves dates from the new schedule a day back and drops the old schedule', async () => {
    const { rescheduleDates } = await import('./results')
    expect(Object.fromEntries(rescheduleDates(['2026-12-05', '2026-12-11', '2026-12-12', '2026-12-13']))).toEqual({ '2026-12-12': '2026-12-11', '2026-12-13': '2026-12-12' })
  })
})
