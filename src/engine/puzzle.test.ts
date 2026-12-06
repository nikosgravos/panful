import { describe, expect, it } from 'vitest'
import { createPuzzleContext, fitsFilter, fitsFirst, mostPicked, pickShare, sievesPassed, validatePuzzle } from './puzzle'
import { firstPanVeinShare, keptShare, percent, poolFunnel } from './stats'
import { ZOO, ZOO_PUZZLE, zooContext } from './testFixture'
import type { Filter, Puzzle } from './types'

const ctx = zooContext()

describe('the vein', () => {
  it('is every answer that passes all five sieves', () => {
    expect(mostPicked((id) => ZOO_PUZZLE.picks![id] ?? 0, ZOO.map((a) => a.id))).toBe('lion')
    expect(ctx.survivors[5]).toEqual(['giraffe', 'elephant', 'hippopotamus'])
    expect(ctx.vein).toEqual(['giraffe', 'elephant', 'hippopotamus'])
  })

  it('is empty when nothing passes all five', () => {
    const empty: Puzzle = {
      ...ZOO_PUZZLE,
      filters: ZOO_PUZZLE.filters.map((f, k): Filter => (k === 4 ? { ...f, test: { tag: 'massKg', op: '>', value: 1e9 } } : f)),
    }
    expect(createPuzzleContext(empty, ZOO).vein).toEqual([])
  })
})

describe('puzzle context', () => {
  it('checks single filters and runs of filters', () => {
    expect(fitsFilter(ctx, 'okapi', 3)).toBe(false)
    expect(fitsFilter(ctx, 'okapi', 9)).toBe(false)
    expect(fitsFirst(ctx, 'okapi', 3)).toBe(true)
    expect(fitsFirst(ctx, 'okapi', 4)).toBe(false)
    expect([sievesPassed(ctx, 'ostrich'), sievesPassed(ctx, 'okapi'), sievesPassed(ctx, 'giraffe')]).toEqual([0, 3, 5])
    expect(fitsFirst(ctx, 'unicorn', 0)).toBe(false)
  })

  it('derives picks from familiarity when the puzzle lists none', () => {
    const pool = ZOO.map((a, i) => ({ ...a, pop: i === 3 ? 4 : 2 })) // elephant twice as familiar
    const c = createPuzzleContext({ ...ZOO_PUZZLE, picks: undefined }, pool)
    // weight = pop ^ 3: elephant 64, the other eight 8 each → 64 / 128.
    expect(pickShare(c, 'elephant')).toBeCloseTo(0.5)
    expect(createPuzzleContext({ ...ZOO_PUZZLE, picks: undefined, popPower: 1 }, pool).shares.get('elephant')).toBeCloseTo(4 / 20)
    expect(validatePuzzle({ ...ZOO_PUZZLE, picks: undefined }, ZOO)).toContain('picks: distribution is empty (list picks, or give answers a pop)')
  })

  it('normalizes pick shares', () => {
    const doubled = createPuzzleContext({ ...ZOO_PUZZLE, picks: { lion: 3, zebra: 1 } }, ZOO)
    expect(pickShare(doubled, 'lion')).toBe(0.75)
    expect(pickShare(doubled, 'okapi')).toBe(0)
  })

  it('accepts a valid puzzle', () => {
    expect(validatePuzzle(ZOO_PUZZLE, ZOO)).toEqual([])
  })

  it('rejects puzzles that break the rules', () => {
    const six: Puzzle = { ...ZOO_PUZZLE, filters: [...ZOO_PUZZLE.filters, ZOO_PUZZLE.filters[0]] }
    expect(validatePuzzle(six, ZOO)).toContain('expected 5 sieves, got 6')
    const noRule: Puzzle = { ...ZOO_PUZZLE, filters: ZOO_PUZZLE.filters.map((f, k) => (k === 1 ? { ...f, rule: ' ' } : f)) }
    expect(validatePuzzle(noRule, ZOO)).toContain('sieve 2: missing rule')
    const badOp = { ...ZOO_PUZZLE, filters: ZOO_PUZZLE.filters.map((f, k) => (k === 0 ? { ...f, test: { op: 'notMostPicked' } } : f)) } as unknown as Puzzle
    expect(validatePuzzle(badOp, ZOO)).toContain('sieve 1: the test needs a tag')
    const ghost: Puzzle = { ...ZOO_PUZZLE, picks: { ...ZOO_PUZZLE.picks, unicorn: 0.1 } }
    expect(validatePuzzle(ghost, ZOO)).toContain('picks: "unicorn" is not in the pool')
  })
})

describe('stats', () => {
  it('builds the pool funnel, ending with the vein', () => {
    expect(poolFunnel(ctx)).toEqual([9, 8, 7, 6, 4, 3])
    expect(ctx.vein).toEqual(['giraffe', 'elephant', 'hippopotamus'])
  })

  it('computes the share each sieve lets through, of first answers that reach it', () => {
    // Before "no meat": lion .30 + zebra .10 + giraffe .10 + elephant .25 + hippo .05 = .80; lion is caught.
    expect(keptShare(ctx, 2)).toBeCloseTo(0.5 / 0.8)
  })

  it('computes the share of first answers in the vein, and of rare strikes', () => {
    expect(firstPanVeinShare(ctx)).toBeCloseTo(0.4)
  })

  it('formats percentages', () => {
    expect(percent(0.07)).toBe('7')
    expect(percent(0.4149)).toBe('41')
    expect(percent(0.001)).toBe('<1')
    expect(percent(0)).toBe('0')
  })
})
