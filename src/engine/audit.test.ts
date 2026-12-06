import { describe, expect, it } from 'vitest'
import { countWords } from './answers'
import { auditPuzzle, formatAudit } from './audit'
import { createPuzzleContext } from './puzzle'
import { ZOO, ZOO_PUZZLE, zooContext } from './testFixture'
import type { Filter, Puzzle } from './types'

describe('auditPuzzle', () => {
  const ctx = zooContext()
  const a = auditPuzzle(ctx)

  it('measures the funnel, what each sieve lets through, and its decoys', () => {
    expect(a.filters.map((f) => [f.before, f.after])).toEqual([[9, 8], [8, 7], [7, 6], [6, 4], [4, 3]])
    // "Eats no meat" catches lion (.30 of the .80 that reach it).
    expect(a.filters[2].keep).toBeCloseTo(0.5 / 0.8)
    expect(a.filters[2].decoys[0]).toEqual({ id: 'lion', share: 0.3 })
    expect(a.vein).toEqual(['elephant', 'giraffe', 'hippopotamus'])
    expect(a.veinShare).toBeCloseTo(0.4)
  })

  it('has no problems, and warns that a 9-answer pool is too small and too easy', () => {
    expect(a.problems).toEqual([])
    expect(a.warnings.some((w) => w.startsWith('pool has 9 answers'))).toBe(true)
    expect(a.warnings.some((w) => w.includes('already in the vein; too easy'))).toBe(true)
  })

  it('flags a sieve that catches nothing, a tiny vein and a repeated question', () => {
    const dead: Puzzle = { ...ZOO_PUZZLE, filters: ZOO_PUZZLE.filters.map((f, k): Filter => (k === 4 ? { ...f, test: { tag: 'massKg', op: '>', value: 2000 } } : k === 1 ? { ...f, test: { tag: 'legs', op: '>=', value: 0 } } : f)) }
    const p = auditPuzzle(createPuzzleContext(dead, ZOO)).problems
    expect(p).toContain('sieve 2 (Lives wild in Africa) catches nothing')
    expect(p.some((x) => x.startsWith('the vein has only 1 answer'))).toBe(true)
    expect(p.some((x) => x.startsWith('sieves 1, 2 all test "legs"'))).toBe(true)
  })

  it('wants rules short enough to read in a glance', () => {
    const wordy: Puzzle = { ...ZOO_PUZZLE, filters: ZOO_PUZZLE.filters.map((f, k) => (k === 0 ? { ...f, rule: 'Walks around on exactly four legs, like a table' } : f)) }
    expect(auditPuzzle(createPuzzleContext(wordy, ZOO)).warnings.some((w) => w.startsWith('sieve 1: "Walks around'))).toBe(true)
  })

  it('wants broad sieves first', () => {
    const f = ZOO_PUZZLE.filters
    const upsideDown: Puzzle = { ...ZOO_PUZZLE, filters: [f[4], f[3], f[2], f[1], f[0]] }
    expect(auditPuzzle(createPuzzleContext(upsideDown, ZOO)).warnings.some((w) => w.includes('put broad sieves first'))).toBe(true)
  })

  it('formats a readable report', () => {
    const text = formatAudit(ctx, a)
    expect(text).toContain('3. Eats no meat')
    expect(text).toContain('Vein           Elephant, Giraffe, Hippopotamus')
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
