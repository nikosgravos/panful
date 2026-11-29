import { describe, expect, it } from 'vitest'
import { createPuzzleContext, fitsFilter, fitsFirst, mostPicked, pickShare, sideOrder, validatePuzzle } from './puzzle'
import { claimJumpedShare, knockedOutShare, percent, poolFunnel, struckGoldShare } from './stats'
import { ZOO, ZOO_PUZZLE, zooContext } from './testFixture'
import type { Filter, Puzzle } from './types'

const ctx = zooContext()

describe('Claim Jumper target', () => {
  it('is the most-picked answer that fits all five filters, not the most-picked overall', () => {
    expect(mostPicked((id) => ZOO_PUZZLE.picks![id] ?? 0, ZOO.map((a) => a.id))).toBe('lion')
    expect(ctx.survivors[5]).toEqual(['giraffe', 'elephant', 'hippopotamus'])
    expect(ctx.claimTarget).toBe('elephant')
    expect(ctx.finalists).toEqual(['giraffe', 'hippopotamus'])
  })

  it('breaks ties by pool order', () => {
    const tied: Puzzle = { ...ZOO_PUZZLE, picks: { giraffe: 0.2, elephant: 0.2, hippopotamus: 0.2 } }
    expect(createPuzzleContext(tied, ZOO).claimTarget).toBe('giraffe')
  })

  it('takes an answer nobody picked when no finalist has picks', () => {
    const none: Puzzle = { ...ZOO_PUZZLE, picks: { lion: 1 } }
    expect(createPuzzleContext(none, ZOO).claimTarget).toBe('giraffe')
  })

  it('has no target when nothing fits all five filters', () => {
    const empty: Puzzle = {
      ...ZOO_PUZZLE,
      filters: ZOO_PUZZLE.filters.map((f, k): Filter => (k === 4 ? { ...f, test: { tag: 'massKg', op: '>', value: 1e9 } } : f)),
    }
    const c = createPuzzleContext(empty, ZOO)
    expect(c.claimTarget).toBeNull()
    expect(c.finalists).toEqual([])
  })
})

describe('puzzle context', () => {
  it('checks single filters and runs of filters', () => {
    expect(fitsFilter(ctx, 'okapi', 3)).toBe(false)
    expect(fitsFilter(ctx, 'okapi', 9)).toBe(false)
    expect(fitsFirst(ctx, 'okapi', 3)).toBe(true)
    expect(fitsFirst(ctx, 'okapi', 4)).toBe(false)
    expect(fitsFirst(ctx, 'unicorn', 0)).toBe(false)
  })

  it('derives picks from familiarity when the puzzle lists none', () => {
    const pool = ZOO.map((a, i) => ({ ...a, pop: i === 3 ? 4 : 2 })) // elephant twice as familiar
    const c = createPuzzleContext({ ...ZOO_PUZZLE, picks: undefined }, pool)
    // weight = pop ^ 3: elephant 64, the other eight 8 each → 64 / 128.
    expect(pickShare(c, 'elephant')).toBeCloseTo(0.5)
    expect(c.claimTarget).toBe('elephant')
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
    expect(validatePuzzle(six, ZOO)).toContain('expected 5 filters, got 6')
    const noSide: Puzzle = { ...ZOO_PUZZLE, filters: ZOO_PUZZLE.filters.map((f, k) => (k === 1 ? { ...f, sides: { ...f.sides, fail: ' ' } } : f)) }
    expect(validatePuzzle(noSide, ZOO)).toContain('filter 2: missing sides.fail')
    const badOp = { ...ZOO_PUZZLE, filters: ZOO_PUZZLE.filters.map((f, k) => (k === 0 ? { ...f, test: { op: 'notMostPicked' } } : f)) } as unknown as Puzzle
    expect(validatePuzzle(badOp, ZOO)).toContain('filter 1: the test needs a tag')
    const ghost: Puzzle = { ...ZOO_PUZZLE, picks: { ...ZOO_PUZZLE.picks, unicorn: 0.1 } }
    expect(validatePuzzle(ghost, ZOO)).toContain('picks: "unicorn" is not in the pool')
  })
})

describe('stats', () => {
  it('builds the pool funnel, ending after the Claim Jumper', () => {
    expect(poolFunnel(ctx)).toEqual([9, 8, 7, 6, 4, 3, 2])
  })

  it('computes the share knocked out by each shake, among panners still in', () => {
    // Before "no meat": lion .30 + zebra .10 + giraffe .10 + elephant .25 + hippo .05 = .80; lion is out.
    expect(knockedOutShare(ctx, 2)).toBeCloseTo(0.3 / 0.8)
    // At the Claim Jumper: giraffe .10 + elephant .25 + hippo .05 = .40; elephant is taken.
    expect(claimJumpedShare(ctx)).toBeCloseTo(0.25 / 0.4)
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

describe('sideOrder', () => {
  it('is stable, and mixes which side comes first', () => {
    expect(sideOrder({ id: 'pan-2026-11-29' }, 2)).toEqual(sideOrder({ id: 'pan-2026-11-29' }, 2))
    const orders = Array.from({ length: 40 }, (_, k) => sideOrder({ id: `pan-${k}` }, k % 5)[0])
    expect(orders).toContain('pass')
    expect(orders).toContain('fail')
  })
})
