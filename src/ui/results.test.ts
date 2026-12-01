import { describe, expect, it } from 'vitest'
import { PUZZLES } from '../content'
import { migrateResults } from './results'

describe('saved results', () => {
  it('belong to permanent puzzle ids, not dates', () => {
    const ids = PUZZLES.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    for (const id of ids) expect(id).not.toMatch(/^pan-\d{4}/)
  })

  it('moves scores saved under old date keys to the puzzle that had that date', () => {
    const { results, changed } = migrateResults({
      'pan-2026-11-29': { gold: 2500, tier: 'golden' }, // the solo-hits song pan, before puzzles moved
      'pan-2026-11-28': { gold: 900, tier: 'copper' }, // the video game pan
      'pan-2026-11-22': { gold: 700, tier: 'copper' }, // a pan that has since been removed
      'dogs-big-mainland-europe': { gold: 1700, tier: 'silver' }, // already a permanent id
    })
    expect(changed).toBe(true)
    expect(results).toEqual({
      'songs-solo-hits': { gold: 2500, tier: 'diamond' },
      'video-games-easy': { gold: 900, tier: 'bronze' },
      'dogs-big-mainland-europe': { gold: 1700, tier: 'silver' },
    })
    expect(migrateResults(results).changed).toBe(false)
  })

  it('keeps the best score when two old keys meet the same puzzle', () => {
    const { results } = migrateResults({ 'pan-2026-11-28': { gold: 400, tier: 'fool' }, 'pan-2026-11-30': { gold: 1800, tier: 'silver' } })
    expect(results['video-games-easy']).toEqual({ gold: 1800, tier: 'golden' })
  })

  it('re-ranks results saved under older tiers by the current ones', () => {
    const { results, changed } = migrateResults({
      'songs-solo-hits': { gold: 2500, tier: 'golden' }, // a perfect pan, from before Diamond
      'video-games-easy': { gold: 2300, tier: 'golden' }, // now Platinum
      'sport-medium': { gold: 900, tier: 'copper' }, // now Bronze
      'cheese-medium': { gold: 1500, tier: 'silver' }, // still Silver
    })
    expect(changed).toBe(true)
    expect(Object.fromEntries(Object.entries(results).map(([id, r]) => [id, r.tier]))).toEqual({ 'songs-solo-hits': 'diamond', 'video-games-easy': 'platinum', 'sport-medium': 'bronze', 'cheese-medium': 'silver' })
    expect(migrateResults(results).changed).toBe(false)
  })

  it('every old date key points at a real puzzle', async () => {
    // Taken off the schedule (2026-12-01) to be rebuilt with fair coin-flip filters; they return
    // under the same ids, so their saved scores are kept for them.
    const BEING_REBUILT = ['video-games-easy', 'songs-solo-hits']
    const ids = new Set([...PUZZLES.map((p) => p.id), ...BEING_REBUILT])
    const { results } = migrateResults(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`pan-2026-${i < 11 ? `11-${20 + i}` : '12-01'}`, { gold: 100 + i, tier: 'fool' as const }])))
    for (const id of Object.keys(results)) expect(ids.has(id), id).toBe(true)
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
})
