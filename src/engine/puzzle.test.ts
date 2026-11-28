import { describe, expect, it } from 'vitest'
import { createPuzzleContext, fitsFilter, fitsFirst, mostPicked, pickShare, validatePuzzle } from './puzzle'
import { knockedOutShare, percent, poolFunnel, struckGoldShare } from './stats'
import { ZOO, ZOO_PUZZLE, zooContext } from './testFixture'
import type { Filter, Puzzle } from './types'

const ctx = zooContext()

describe('Claim Jumper target', () => {
  it('is the most-picked answer that survived filters 1–5, not the most-picked overall', () => {
    expect(mostPicked(ZOO_PUZZLE, ZOO.map((a) => a.id))).toBe('lion')
    expect(ctx.survivors[5]).toEqual(['giraffe', 'elephant', 'hippopotamus'])
    expect(ctx.claimTargets.get(5)).toBe('elephant')
  })

  it('knocks out only its target', () => {
    expect(fitsFilter(ctx, 'elephant', 5)).toBe(false)
    expect(fitsFilter(ctx, 'giraffe', 5)).toBe(true)
    expect(fitsFilter(ctx, 'hippopotamus', 5)).toBe(true)
    expect(ctx.survivors[6]).toEqual(['giraffe', 'hippopotamus'])
  })

  it('breaks ties by pool order', () => {
    const tied: Puzzle = { ...ZOO_PUZZLE, picks: { giraffe: 0.2, elephant: 0.2, hippopotamus: 0.2 } }
    expect(createPuzzleContext(tied, ZOO).claimTargets.get(5)).toBe('giraffe')
  })

  it('takes a survivor nobody picked when no survivor has picks', () => {
    const none: Puzzle = { ...ZOO_PUZZLE, picks: { lion: 1 } }
    expect(createPuzzleContext(none, ZOO).claimTargets.get(5)).toBe('giraffe')
  })

  it('has no target when nothing survived filters 1–5', () => {
    const empty: Puzzle = {
      ...ZOO_PUZZLE,
      filters: ZOO_PUZZLE.filters.map((f, k): Filter => (k === 4 ? { ...f, test: { tag: 'massKg', op: '>', value: 1e9 } } : f)),
    }
    const c = createPuzzleContext(empty, ZOO)
    expect(c.claimTargets.get(5)).toBeNull()
    expect(c.survivors[6]).toEqual([])
  })
})

describe('puzzle context', () => {
  it('checks a run of filters', () => {
    expect(fitsFirst(ctx, 'okapi', 3)).toBe(true)
    expect(fitsFirst(ctx, 'okapi', 4)).toBe(false)
    expect(fitsFirst(ctx, 'unicorn', 0)).toBe(false)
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
    const noClaim: Puzzle = { ...ZOO_PUZZLE, filters: [...ZOO_PUZZLE.filters.slice(0, 5), ZOO_PUZZLE.filters[0]] }
    expect(validatePuzzle(noClaim, ZOO)).toContain('the last filter must be the Claim Jumper')
    const short: Puzzle = { ...ZOO_PUZZLE, filters: ZOO_PUZZLE.filters.slice(1) }
    expect(validatePuzzle(short, ZOO)).toContain('expected 6 filters, got 5')
    const ghost: Puzzle = { ...ZOO_PUZZLE, picks: { ...ZOO_PUZZLE.picks, unicorn: 0.1 } }
    expect(validatePuzzle(ghost, ZOO)).toContain('picks: "unicorn" is not in the pool')
  })
})

describe('stats', () => {
  it('builds the pool funnel', () => {
    expect(poolFunnel(ctx)).toEqual([9, 8, 7, 6, 4, 3, 2])
  })

  it('computes the share knocked out by each shake, among panners still in', () => {
    // Before "no meat": lion .30 + zebra .10 + giraffe .10 + elephant .25 + hippo .05 = .80; lion is out.
    expect(knockedOutShare(ctx, 2)).toBeCloseTo(0.3 / 0.8)
    // Before the Claim Jumper: giraffe .10 + elephant .25 + hippo .05 = .40; elephant is out.
    expect(knockedOutShare(ctx, 5)).toBeCloseTo(0.25 / 0.4)
  })

  it('computes the share that struck gold', () => {
    expect(struckGoldShare(ctx)).toBeCloseTo(0.15)
  })

  it('formats percentages', () => {
    expect(percent(0.07)).toBe('7')
    expect(percent(0.4149)).toBe('41')
    expect(percent(0.001)).toBe('<1')
    expect(percent(0)).toBe('0')
  })
})
