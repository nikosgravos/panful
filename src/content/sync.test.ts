import { describe, expect, it } from 'vitest'
import { BALANCE, DIFFICULTY, NEGATION, sideWording } from '../engine'
import * as scripts from '../../scripts/puzzles/common.mjs'

// The puzzle scripts (puzzle:try, the admin preview) mirror the engine's targets in plain JS so they
// run without a build. This keeps the two copies identical.
describe('puzzle scripts mirror the engine audit', () => {
  it('has the same difficulty targets', () => {
    for (const [level, d] of Object.entries(DIFFICULTY)) {
      expect(scripts.DIFFICULTY[level], level).toEqual({ min: d.struckGold.min, max: d.struckGold.max, firstKeeps: d.minStillInAfterFirst, atClaim: d.maxStillInAtClaim })
    }
  })

  it('has the same balance rule and side wording check', () => {
    expect(scripts.BALANCE).toEqual(BALANCE)
    expect(String(scripts.NEGATION)).toBe(String(NEGATION))
    const sides = [
      { pass: 'Born in Europe', fail: 'Not born in Europe' },
      { pass: 'A gas', fail: 'A solid or liquid' },
      { pass: 'One word', fail: 'Two words or more, including a subtitle or a number' },
    ]
    for (const s of sides) expect(scripts.sideWording(s)).toEqual(sideWording(s))
  })
})
