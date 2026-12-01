import { describe, expect, it } from 'vitest'
import { auditPuzzle, formatAudit } from '../engine'
import { PUZZLES, loadPuzzle } from './index'

// The fairness audit for every puzzle (see .claude/skills/panful-puzzle/SKILL.md).
// `npm run check-puzzles` prints each report. Problems fail the tests; warnings are printed only.

describe.each(PUZZLES.map((p) => [`#${p.number} ${p.date} ${p.prompt}`, p] as const))('puzzle %s', (_, puzzle) => {
  it('has no fairness problems', async () => {
    const ctx = await loadPuzzle(puzzle)
    const audit = auditPuzzle(ctx)
    console.log(formatAudit(ctx, audit))
    expect(audit.problems).toEqual([])
  })
})
