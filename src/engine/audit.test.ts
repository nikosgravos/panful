import { describe, expect, it } from 'vitest'
import { countWords } from './answers'
import { auditPuzzle, formatAudit, sideWording } from './audit'
import { createPuzzleContext } from './puzzle'
import { ZOO, ZOO_PUZZLE, zooContext } from './testFixture'
import type { Filter, Puzzle } from './types'

describe('auditPuzzle', () => {
  const ctx = zooContext()
  const a = auditPuzzle(ctx)

  it('measures the funnel, panners still in, and decoys per filter', () => {
    expect(a.filters.map((f) => [f.before, f.after])).toEqual([[9, 8], [8, 7], [7, 6], [6, 4], [4, 3]])
    // "No meat" knocks out lion (.30 of the .80 still in).
    expect(a.filters[2].cut).toBeCloseTo(0.3 / 0.8)
    expect(a.filters[2].decoys[0]).toEqual({ id: 'lion', share: 0.3 })
    expect(a.claimTarget).toEqual({ id: 'elephant', share: 0.25 })
    expect(a.finalists).toEqual(['giraffe', 'hippopotamus'])
    expect(a.struckGold).toBeCloseTo(0.15)
  })

  it('has no fairness problems beyond its toy-sized coin flips, and warns that a 9-answer pool is too small and too easy', () => {
    // Nine animals can't split evenly five times; the coin-flip rule is tested on its own below.
    expect(a.problems.filter((p) => !/ splits \d|catch-all|trails off|groups against/.test(p))).toEqual([])
    expect(a.warnings.some((w) => w.startsWith('pool has 9 answers'))).toBe(true)
    expect(a.warnings.some((w) => w.includes('strike gold; too easy'))).toBe(true)
  })

  it('flags a filter that knocks nothing out, and too few gold answers', () => {
    const dead: Puzzle = { ...ZOO_PUZZLE, filters: ZOO_PUZZLE.filters.map((f, k): Filter => (k === 4 ? { ...f, test: { tag: 'massKg', op: '>', value: 2000 } } : k === 1 ? { ...f, test: { tag: 'legs', op: '>=', value: 0 } } : f)) }
    const p = auditPuzzle(createPuzzleContext(dead, ZOO)).problems
    expect(p).toContain('filter 2 (Habitat) knocks nothing out')
    expect(p.some((x) => x.startsWith('filter 5 (Size) leaves 1 answers'))).toBe(true)
    expect(p.some((x) => x.startsWith('only 0 gold answer'))).toBe(true)
  })

  it('formats a readable report', () => {
    const text = formatAudit(ctx, a)
    expect(text).toContain('3. Diet')
    expect(text).toContain('Claim Jumper   takes Elephant')
    expect(text).toContain('Gold answers   Giraffe, Hippopotamus')
  })
})

describe('coin-flip sides', () => {
  it('flags catch-all sides, which look like the safe bet', () => {
    for (const sides of [
      { pass: 'In Europe', fail: 'Outside Europe' },
      { pass: 'A Stan Lee co-creation', fail: "Another creator's hero" },
      { pass: 'Name ends in -saurus', fail: 'Name ends in something else' },
      { pass: 'From Japan', fail: 'From Korea, China or India' },
      { pass: 'Pizza, chicken, subs…', fail: 'A burger chain' },
      { pass: 'Born in Europe', fail: 'Not born in Europe' },
    ]) expect(sideWording(sides), JSON.stringify(sides)).not.toEqual([])
  })

  it('accepts two named halves', () => {
    for (const sides of [
      { pass: 'Born in North America', fail: 'Born in Europe' },
      { pass: 'Before 2000', fail: '2000 or later' },
      { pass: 'A gas', fail: 'A solid or liquid' },
      { pass: 'Founded in Ohio or Michigan', fail: 'Founded in California or Texas' },
    ]) expect(sideWording(sides), JSON.stringify(sides)).toEqual([])
  })

  it('makes a lopsided split a problem, not a warning', () => {
    const lopsided: Puzzle = { ...ZOO_PUZZLE, filters: ZOO_PUZZLE.filters.map((f, k): Filter => (k === 0 ? { ...f, sides: { pass: 'Four legs', fail: 'Two legs' } } : f)) }
    expect(auditPuzzle(createPuzzleContext(lopsided, ZOO)).problems.some((p) => p.startsWith('filter 1 (Body) splits'))).toBe(true)
  })
})

describe('countWords', () => {
  it('counts words in a name', () => {
    expect(countWords('Firefly')).toBe(1)
    expect(countWords('The Big Bang Theory')).toBe(4)
    expect(countWords('Orang-utan')).toBe(1)
    expect(countWords('  Freaks  and Geeks ')).toBe(3)
    expect(countWords('Brooklyn Nine-Nine')).toBe(2)
    expect(countWords('The Office (2001)')).toBe(2)
    expect(countWords('Russo-Turkish War (1877–1878)')).toBe(2)
    expect(countWords('(500) Days of Summer')).toBe(4)
  })
})
