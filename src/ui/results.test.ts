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
      'pan-2026-11-22': { gold: 900, tier: 'copper' }, // the film pan
      'songs-women': { gold: 1700, tier: 'silver' }, // already a permanent id
    })
    expect(changed).toBe(true)
    expect(results).toEqual({
      'songs-solo-hits': { gold: 2500, tier: 'golden' },
      'film-classics': { gold: 900, tier: 'copper' },
      'songs-women': { gold: 1700, tier: 'silver' },
    })
    expect(migrateResults(results).changed).toBe(false)
  })

  it('keeps the best score when two old keys meet the same puzzle', () => {
    const { results } = migrateResults({ 'pan-2026-11-20': { gold: 400, tier: 'fool' }, 'pan-2026-11-22': { gold: 1800, tier: 'silver' } })
    expect(results['film-classics']).toEqual({ gold: 1800, tier: 'silver' })
  })

  it('every old date key points at a real puzzle', async () => {
    const ids = new Set(PUZZLES.map((p) => p.id))
    const { results } = migrateResults(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`pan-2026-${i < 11 ? `11-${20 + i}` : '12-01'}`, { gold: 100 + i, tier: 'fool' as const }])))
    for (const id of Object.keys(results)) expect(ids.has(id), id).toBe(true)
  })
})
