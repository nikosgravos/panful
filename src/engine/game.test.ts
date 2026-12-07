import { describe, expect, it } from 'vitest'
import { FIRST_PAN_MS, GameRuleError, MAX_GOLD, NEXT_PAN_MS, PAN_COUNT, SIEVE_GOLD, STRIKE_GOLD, SWEEP_GOLD, bestPassed, checkPan, isOver, panAnswer, panTimeMs, sievesShown, startGame, strikeGold, summarize, summarizeDay, tierForGold, timeOutPan } from './game'
import { zooContext } from './testFixture'
import type { GameState } from './types'

const ctx = zooContext()
// Zoo sieves: four legs, Africa, no meat, 7+ letters, > 500 kg. Vein: Giraffe, Elephant, Hippopotamus.
const pan = (...ids: string[]) => ids.reduce<GameState>((s, id) => panAnswer(s, ctx, id), startGame(ctx))
const reason = (f: () => unknown) => {
  try {
    f()
  } catch (e) {
    expect(e).toBeInstanceOf(GameRuleError)
    return (e as GameRuleError).reason
  }
  throw new Error('expected a GameRuleError')
}

describe('scoring', () => {
  it('pays the same for a strike on pan 1 or 2, a little less each pan after, out of 2,500 a day', () => {
    expect(STRIKE_GOLD).toEqual([450, 450, 400, 350, 300, 250])
    expect(SIEVE_GOLD).toBe(50)
    expect(SWEEP_GOLD).toBe(250)
    expect(MAX_GOLD).toBe(2500)
    expect(strikeGold(1)).toBe(450)
    expect(strikeGold(6)).toBe(250)
    // A dry round always pays less than any strike.
    expect(4 * SIEVE_GOLD).toBeLessThan(strikeGold(6))
  })

  it('totals a day: its rounds, plus the bonus for striking all five', () => {
    const struck = { status: 'done' as const, end: 'struck' as const }
    expect(summarizeDay(Array(5).fill({ ...struck, gold: 450 }))).toEqual({ rounds: [450, 450, 450, 450, 450], bonus: 250, gold: 2500, struck: 5, tier: 'diamond' })
    expect(summarizeDay([{ ...struck, gold: 450 }, { ...struck, gold: 400 }, { ...struck, gold: 350 }, { status: 'done', end: 'dry', gold: 150 }, { status: 'done', end: 'dry', gold: 100 }])).toMatchObject({ bonus: 0, gold: 1450, struck: 3, tier: 'silver' })
    expect(summarizeDay([{ ...struck, gold: 450 }, { status: 'panning', end: null, gold: 0 }])).toMatchObject({ gold: 450, tier: null })
  })

  it('ranks the day by its gold', () => {
    expect(tierForGold(2500)).toBe('diamond')
    expect(tierForGold(2200)).toBe('platinum')
    expect(tierForGold(1900)).toBe('golden')
    expect(tierForGold(1300)).toBe('silver')
    expect(tierForGold(1000)).toBe('bronze')
    expect(tierForGold(400)).toBe('copper')
    expect(tierForGold(300)).toBe('fool')
  })
})

describe('time', () => {
  it('gives the first pan 40 seconds and each later pan 30, so a round lasts at most 190 seconds', () => {
    expect(panTimeMs(0)).toBe(40_000)
    expect([1, 2, 3, 4, 5].map(panTimeMs)).toEqual(Array(5).fill(30_000))
    expect(FIRST_PAN_MS + (PAN_COUNT - 1) * NEXT_PAN_MS).toBe(190_000)
  })
})

describe('panning', () => {
  it('washes each answer down until a sieve catches it', () => {
    const s = pan('ostrich', 'tiger', 'lion', 'okapi', 'wildebeest')
    expect(s.pans).toEqual([
      { answerId: 'ostrich', passed: 0 },
      { answerId: 'tiger', passed: 1 },
      { answerId: 'lion', passed: 2 },
      { answerId: 'okapi', passed: 3 },
      { answerId: 'wildebeest', passed: 4 },
    ])
    expect(s.status).toBe('panning')
    expect(bestPassed(s)).toBe(4)
    expect(sievesShown(s)).toBe(5)
  })

  it('shows only the sieves an answer has reached', () => {
    expect(sievesShown(startGame(ctx))).toBe(0)
    expect(sievesShown(pan('ostrich'))).toBe(1)
    expect(sievesShown(pan('ostrich', 'lion'))).toBe(3)
    expect(sievesShown(pan('giraffe'))).toBe(5)
  })

  it('strikes the vein with any answer that passes all five, popular or not', () => {
    const s = pan('lion', 'giraffe')
    expect(s).toMatchObject({ status: 'done', end: 'struck', gold: 450 })
    expect(isOver(s)).toBe(true)
    expect(summarize(s, ctx)).toMatchObject({ struckOn: 2, strike: { id: 'giraffe' }, best: 5 })
    expect(pan('elephant')).toMatchObject({ end: 'struck', gold: 450 })
    expect(pan('ostrich', 'tiger', 'lion', 'hippopotamus')).toMatchObject({ end: 'struck', gold: 350 })
  })

  it('ends dry after six pans without the vein, paying for the best pan', () => {
    const s = pan('ostrich', 'tiger', 'lion', 'okapi', 'wildebeest', 'zebra')
    expect(s.pans).toHaveLength(PAN_COUNT)
    expect(s).toMatchObject({ status: 'done', end: 'dry', gold: 4 * SIEVE_GOLD })
    expect(summarize(s, ctx)).toMatchObject({ struckOn: null, strike: null, best: 4 })
  })

  it('takes no repeats, no unknown answers, and nothing once done', () => {
    const s = pan('lion')
    expect(checkPan(s, ctx, 'lion')).toEqual({ ok: false, reason: 'repeat' })
    expect(reason(() => panAnswer(s, ctx, 'lion'))).toBe('repeat')
    expect(reason(() => panAnswer(s, ctx, 'unicorn'))).toBe('unknown-answer')
    expect(reason(() => panAnswer(pan('giraffe'), ctx, 'lion'))).toBe('wrong-phase')
    expect(checkPan(s, ctx, 'tiger')).toEqual({ ok: true })
  })

  it('ends the round when a pan runs out of time, showing nothing, paid for the best pan so far', () => {
    const s = timeOutPan(startGame(ctx))
    expect(s).toMatchObject({ status: 'done', end: 'dry', gold: 0, pans: [{ answerId: '', passed: 0, timedOut: true }] })
    expect(sievesShown(s)).toBe(0)
    const late = timeOutPan(panAnswer(startGame(ctx), ctx, 'lion'))
    expect(late).toMatchObject({ status: 'done', end: 'dry', gold: 2 * SIEVE_GOLD })
    expect(reason(() => timeOutPan(late))).toBe('wrong-phase')
  })

  it('summarizes a round still in progress', () => {
    expect(summarize(pan('lion'), ctx)).toMatchObject({ gold: 0, end: null, struckOn: null, best: 2 })
  })
})
