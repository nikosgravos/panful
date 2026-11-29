import { describe, expect, it } from 'vitest'
import { commitAnswer, mostPicked, normalize, revealNext, stakeClaim, startGame, validatePuzzle } from '../engine'
import { ANIMAL_POOL } from './animals'
import { PUZZLES, TODAY } from './index'

const ctx = TODAY
const playHolding = (id: string) => {
  let s = commitAnswer(startGame(ctx), ctx, id)
  while (s.status === 'panning') s = revealNext(s, ctx)
  return s.status === 'claim' ? stakeClaim(s, ctx, id) : s
}

describe('animal pool', () => {
  it('has about 60 animals with unique ids', () => {
    expect(ANIMAL_POOL.length).toBeGreaterThanOrEqual(55)
    expect(ANIMAL_POOL.length).toBeLessThanOrEqual(70)
    expect(new Set(ANIMAL_POOL.map((a) => a.id)).size).toBe(ANIMAL_POOL.length)
  })

  it('never lets a name or alias point at two animals', () => {
    const keys = ANIMAL_POOL.flatMap((a) => [a.name, ...a.aliases].map(normalize))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('tags every animal with legs, regions, diet, mass and letters', () => {
    for (const a of ANIMAL_POOL) {
      expect(typeof a.tags.legs, a.id).toBe('number')
      expect(Array.isArray(a.tags.regions), a.id).toBe(true)
      expect(['herbivore', 'carnivore', 'omnivore'], a.id).toContain(a.tags.diet)
      expect(a.tags.massKg, a.id).toBeGreaterThan(0)
      expect(a.tags.letters, a.id).toBe(a.name.replace(/[^a-z]/gi, '').length)
    }
  })
})

describe('demo puzzle: Name an animal', () => {
  it('is valid', () => {
    expect(PUZZLES[0].prompt).toBe('Name an animal')
    expect(PUZZLES[0].number).toBe(1)
    expect(validatePuzzle(ctx.puzzle, ctx.pool)).toEqual([])
  })

  it('has a mock distribution that sums to 1', () => {
    const total = Object.values(ctx.puzzle.picks).reduce((s, v) => s + v, 0)
    expect(total).toBeCloseTo(1, 9)
  })

  it('reveals the filters in the order of the brief', () => {
    expect(ctx.puzzle.filters.map((f) => f.label)).toEqual(['Body', 'Habitat', 'Diet', 'Name', 'Size'])
  })

  it('makes elephant the most-picked answer, overall and among answers that fit all five', () => {
    expect(mostPicked(ctx.puzzle, ctx.pool.map((a) => a.id))).toBe('elephant')
    expect(ctx.survivors[5]).toContain('elephant')
    expect(ctx.claimTarget).toBe('elephant')
  })

  it('leaves giraffe, rhinoceros and hippopotamus as the perfect answers', () => {
    expect([...ctx.finalists].sort()).toEqual(['giraffe', 'hippopotamus', 'rhinoceros'])
    for (const id of ['giraffe', 'rhinoceros', 'hippopotamus']) expect(playHolding(id)).toMatchObject({ end: 'held', gold: 2500 })
  })

  it('claim-jumps elephant after it passes all five filters', () => {
    expect(playHolding('elephant')).toMatchObject({ end: 'jumped', gold: 750, revealed: 5 })
  })
})
