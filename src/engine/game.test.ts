import { describe, expect, it } from 'vitest'
import {
  CLAIM_GOLD,
  FILTER_GOLD,
  GameRuleError,
  MAX_GOLD,
  giveUp,
  bestGold,
  checkClaim,
  checkRepan,
  commitAnswer,
  isOver,
  nextPay,
  repan,
  repanOptions,
  revealNext,
  salvage,
  stakeClaim,
  startGame,
  summarize,
  tierForGold,
  walkAway,
  paceFactor,
  pacedPay,
} from './game'
import { zooContext } from './testFixture'
import type { GameState } from './types'

const ctx = zooContext()

const commit = (id: string) => commitAnswer(startGame(ctx), ctx, id)
const reveal = (s: GameState, times: number) => {
  for (let i = 0; i < times; i++) s = revealNext(s, ctx)
  return s
}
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
  it('pays more for deeper filters, and 1,000 for dodging the Claim Jumper, out of 2,500', () => {
    expect(FILTER_GOLD).toEqual([100, 200, 300, 400, 500])
    expect(CLAIM_GOLD).toBe(1000)
    expect(MAX_GOLD).toBe(2500)
  })

  it('ranks by total gold: a perfect 2,500 diamond, 2,200+ platinum, 1,800+ golden, 1,200+ silver, 800+ bronze, 400+ copper', () => {
    expect([2500, 2499, 2200, 2199, 1800, 1799, 1200, 1199, 800, 799, 400, 399, 0].map(tierForGold)).toEqual(['diamond', 'platinum', 'platinum', 'golden', 'golden', 'silver', 'silver', 'bronze', 'bronze', 'copper', 'copper', 'fool', 'fool'])
  })
})

describe('the five filters', () => {
  it('starts in the commit phase with no gold', () => {
    expect(startGame(ctx)).toMatchObject({ status: 'commit', end: null, answerId: null, revealed: 0, gold: 0, repans: 0, log: [] })
  })

  it('only commits pool answers, and only once', () => {
    expect(reason(() => commitAnswer(startGame(ctx), ctx, 'unicorn'))).toBe('unknown-answer')
    expect(reason(() => commitAnswer(commit('zebra'), ctx, 'lion'))).toBe('wrong-phase')
  })

  it('cannot reveal before committing', () => {
    expect(reason(() => revealNext(startGame(ctx), ctx))).toBe('wrong-phase')
  })

  it('pays each filter passed, then goes to the Claim Jumper', () => {
    let s = commit('giraffe')
    expect(nextPay(s)).toBe(100)
    s = revealNext(s, ctx)
    expect(s).toMatchObject({ status: 'panning', revealed: 1, gold: 100 })
    s = reveal(s, 4)
    expect(s).toMatchObject({ status: 'claim', revealed: 5, gold: 1500 })
    expect(reason(() => revealNext(s, ctx))).toBe('wrong-phase')
  })

  it('a miss keeps the gold and opens a salvage instead of ending the pan', () => {
    const s = reveal(commit('zebra'), 4) // "7+ letters": Zebra has 5
    expect(s).toMatchObject({ status: 'salvage', revealed: 4, gold: 600, end: null })
    expect(s.log[3]).toEqual({ type: 'reveal', filterIndex: 3, answerId: 'zebra', survived: false, pace: 1, gold: 0 })
    expect(isOver(s)).toBe(false)
    expect(reason(() => revealNext(s, ctx))).toBe('wrong-phase')
  })
})

describe('salvage', () => {
  const missed = reveal(commit('zebra'), 4)

  it('stays in with an answer that fits every filter so far, and the missed filter pays half', () => {
    let s = salvage(missed, ctx, 'giraffe')
    expect(s).toMatchObject({ status: 'panning', answerId: 'giraffe', gold: 800 })
    expect(s.log.at(-1)).toEqual({ type: 'salvage', filterIndex: 3, from: 'zebra', to: 'giraffe', ok: true, pace: 1, gold: 200 })
    s = revealNext(s, ctx)
    expect(s).toMatchObject({ status: 'claim', gold: 1300 })
    s = stakeClaim(s, ctx, 'giraffe')
    expect(summarize(s, ctx)).toMatchObject({ tier: 'platinum', gold: 2300, passed: 4, salvaged: 1, end: 'held' })
  })

  it('is open after every miss', () => {
    // Ostrich misses filter 1; salvaged with Zebra, which then misses filter 4.
    let s = salvage(revealNext(commit('ostrich'), ctx), ctx, 'zebra')
    expect(s.gold).toBe(50)
    s = reveal(s, 3)
    expect(s.status).toBe('salvage')
    s = salvage(s, ctx, 'hippopotamus')
    expect(s).toMatchObject({ status: 'panning', gold: 50 + 200 + 300 + 200 })
  })

  it('ends the pan, keeping the gold, when the answer does not fit', () => {
    const s = salvage(missed, ctx, 'okapi') // fits 1–3 but also has only 5 letters
    expect(s).toMatchObject({ status: 'done', end: 'busted', gold: 600, answerId: 'zebra' })
    expect(summarize(s, ctx)).toMatchObject({ tier: 'copper', bustedAt: 4, passed: 3, salvaged: 0 })
    expect(summarize(s, ctx).bustedBy?.label).toBe('Name')
  })

  it('does not use up the try on an unknown or unchanged answer', () => {
    expect(reason(() => salvage(missed, ctx, 'unicorn'))).toBe('unknown-answer')
    expect(reason(() => salvage(missed, ctx, 'zebra'))).toBe('same-answer')
  })

  it('giving up ends the pan with the gold so far', () => {
    const s = giveUp(missed)
    expect(s).toMatchObject({ status: 'done', end: 'busted', gold: 600 })
    expect(s.log.at(-1)).toMatchObject({ type: 'salvage', to: null, ok: false })
    expect(summarize(giveUp(revealNext(commit('ostrich'), ctx)), ctx)).toMatchObject({ tier: 'fool', gold: 0, bustedAt: 1 })
  })

  it('works on the fifth filter too, going straight to the claim', () => {
    const s = reveal(commit('wildebeest'), 5) // lighter than 500 kg
    expect(s).toMatchObject({ status: 'salvage', gold: 1000 })
    expect(salvage(s, ctx, 'hippopotamus')).toMatchObject({ status: 'claim', gold: 1250 })
  })

  it('is only possible right after a miss', () => {
    expect(reason(() => salvage(revealNext(commit('giraffe'), ctx), ctx, 'zebra'))).toBe('wrong-phase')
    expect(reason(() => giveUp(revealNext(commit('giraffe'), ctx)))).toBe('wrong-phase')
  })
})

describe('switching before a filter', () => {
  it('is free: the next filter pays the same as keeping, however many times you switch', () => {
    let s = revealNext(commit('zebra'), ctx) // 100
    expect(nextPay(s)).toBe(200)
    s = repan(s, ctx, 'lion')
    s = repan(s, ctx, 'okapi')
    expect(s).toMatchObject({ answerId: 'okapi', repans: 2, gold: 100 })
    expect(nextPay(s)).toBe(200)
    s = revealNext(s, ctx)
    expect(s.gold).toBe(300)
    expect(nextPay(s)).toBe(300)
  })

  it('must fit every revealed filter', () => {
    const s = reveal(commit('zebra'), 3) // four legs, Africa, no meat revealed
    expect(checkRepan(s, ctx, 'lion')).toEqual({ ok: false, reason: 'does-not-fit' }) // eats meat
    expect(checkRepan(s, ctx, 'tiger')).toEqual({ ok: false, reason: 'does-not-fit' }) // not in Africa
    expect(checkRepan(s, ctx, 'ostrich')).toEqual({ ok: false, reason: 'does-not-fit' }) // two legs
    expect(checkRepan(s, ctx, 'giraffe')).toEqual({ ok: true })
  })

  it('ignores filters that are not revealed yet', () => {
    // Okapi fits filters 1–3 but will miss "7+ letters" later. That is the player's call.
    expect(checkRepan(reveal(commit('zebra'), 3), ctx, 'okapi')).toEqual({ ok: true })
  })

  it('needs at least one revealed filter, and an open move', () => {
    expect(checkRepan(commit('zebra'), ctx, 'giraffe')).toEqual({ ok: false, reason: 'nothing-revealed' })
    expect(checkRepan(startGame(ctx), ctx, 'giraffe')).toEqual({ ok: false, reason: 'wrong-phase' })
    expect(checkRepan(reveal(commit('zebra'), 4), ctx, 'giraffe')).toEqual({ ok: false, reason: 'wrong-phase' }) // salvage
    expect(checkRepan(reveal(commit('giraffe'), 5), ctx, 'hippopotamus')).toEqual({ ok: false, reason: 'wrong-phase' }) // claim
  })

  it('must change the answer to another pool answer', () => {
    const s = reveal(commit('zebra'), 2)
    expect(checkRepan(s, ctx, 'zebra')).toEqual({ ok: false, reason: 'same-answer' })
    expect(checkRepan(s, ctx, 'unicorn')).toEqual({ ok: false, reason: 'unknown-answer' })
  })

  it('applies the next filter to the new answer and logs where it happened', () => {
    let s = reveal(commit('zebra'), 3)
    s = repan(s, ctx, 'giraffe')
    s = reveal(s, 2)
    expect(s.log.map((e) => e.type)).toEqual(['reveal', 'reveal', 'reveal', 'repan', 'reveal', 'reveal'])
    expect(s.log[3]).toEqual({ type: 'repan', from: 'zebra', to: 'giraffe', afterReveal: 3, gold: 0 })
    expect(s).toMatchObject({ status: 'claim', gold: 600 + 400 + 500, answerId: 'giraffe' }) // full pay after a switch
  })

  it('lists only answers that fit the revealed filters, minus the current one', () => {
    const s = reveal(commit('zebra'), 3)
    expect(repanOptions(s, ctx).map((a) => a.id)).toEqual(['giraffe', 'elephant', 'hippopotamus', 'okapi', 'wildebeest'])
    expect(repanOptions(reveal(commit('zebra'), 4), ctx)).toEqual([])
  })
})

describe('Claim Jumper', () => {
  const atClaim = (id: string) => reveal(commit(id), 5)

  it('pays 1,000 when he takes someone else', () => {
    const s = stakeClaim(atClaim('giraffe'), ctx, 'giraffe')
    expect(s).toMatchObject({ status: 'done', end: 'held', gold: 2500 })
    expect(s.log.at(-1)).toEqual({ type: 'claim', from: 'giraffe', answerId: 'giraffe', target: 'elephant', jumped: false, gold: 1000 })
    expect(summarize(s, ctx)).toMatchObject({ tier: 'diamond', claimTarget: { id: 'elephant' } })
  })

  it('steals half your gold when he takes your claim', () => {
    const s = stakeClaim(atClaim('elephant'), ctx, 'elephant')
    expect(s).toMatchObject({ end: 'jumped', gold: 750 })
    expect(s.log.at(-1)).toMatchObject({ jumped: true, gold: -750 })
    expect(summarize(s, ctx).tier).toBe('copper')
  })

  it('lets you switch for free to any answer that fits all five', () => {
    const s = stakeClaim(atClaim('elephant'), ctx, 'hippopotamus')
    expect(s).toMatchObject({ end: 'held', gold: 2500, answerId: 'hippopotamus', repans: 0 })
  })

  it('can be walked away from, keeping the gold', () => {
    const s = walkAway(atClaim('elephant'), ctx)
    expect(s).toMatchObject({ status: 'done', end: 'walked', gold: 1500, answerId: 'elephant' })
    expect(s.log.at(-1)).toEqual({ type: 'walk', answerId: 'elephant', target: 'elephant', gold: 0 })
    expect(summarize(s, ctx)).toMatchObject({ tier: 'silver', claimTarget: { id: 'elephant' } })
    expect(reason(() => walkAway(reveal(commit('giraffe'), 4), ctx))).toBe('wrong-phase')
  })

  it('only accepts answers that fit all five filters', () => {
    const s = atClaim('giraffe')
    expect(checkClaim(s, ctx, 'zebra')).toEqual({ ok: false, reason: 'does-not-fit' })
    expect(checkClaim(s, ctx, 'unicorn')).toEqual({ ok: false, reason: 'unknown-answer' })
    expect(checkClaim(s, ctx, 'giraffe')).toEqual({ ok: true })
    expect(checkClaim(reveal(commit('giraffe'), 4), ctx, 'giraffe')).toEqual({ ok: false, reason: 'wrong-phase' })
    expect(reason(() => stakeClaim(s, ctx, 'zebra'))).toBe('does-not-fit')
  })
})

describe('on track for', () => {
  it('is the best tier still reachable', () => {
    expect(bestGold(startGame(ctx))).toBe(2500)
    const missed = revealNext(commit('ostrich'), ctx)
    expect(bestGold(missed)).toBe(2450) // salvage 50 + the other four + claim
    expect(summarize(missed, ctx).onTrackFor).toBe('platinum')
    const s = repan(revealNext(commit('zebra'), ctx), ctx, 'okapi')
    expect(bestGold(s)).toBe(2500) // switching costs nothing
    expect(summarize(giveUp(missed), ctx).onTrackFor).toBe('fool')
  })
})

describe('pay clock', () => {
  it('pays in full within 30 seconds, half after that, never lower', () => {
    expect([0, 20_000, 25_000, 30_000, 30_001, 60_000, 600_000].map(paceFactor)).toEqual([1, 1, 1, 1, 0.5, 0.5, 0.5])
    expect(pacedPay(300, 0)).toBe(300)
    expect(pacedPay(300, 25_000)).toBe(300)
    expect(pacedPay(300, 35_000)).toBe(150)
    expect(pacedPay(100, 31_000)).toBe(50)
  })

  it('sets the pay of the filter revealed after the answer', () => {
    let s = revealNext(commit('giraffe'), ctx, 35_000) // slow first answer: filter 1 pays half
    expect(s.log[0]).toEqual({ type: 'reveal', filterIndex: 0, answerId: 'giraffe', survived: true, pace: 0.5, gold: 50 })
    s = revealNext(s, ctx, 2_000) // a quick keep: filter 2 at full pay
    expect(s.gold).toBe(50 + 200)
  })

  it('sets the pay of a rescue too, and never ends the pan', () => {
    const missed = reveal(commit('zebra'), 4)
    const s = salvage(missed, ctx, 'giraffe', 120_000) // two minutes: half of the half pay
    expect(s).toMatchObject({ status: 'panning', gold: 600 + 100 })
    expect(s.log.at(-1)).toMatchObject({ type: 'salvage', ok: true, pace: 0.5, gold: 100 })
  })

  it('leaves the Claim Jumper alone', () => {
    const s = stakeClaim(reveal(commit('giraffe'), 5), ctx, 'giraffe')
    expect(s.log.at(-1)).toMatchObject({ type: 'claim', gold: CLAIM_GOLD })
  })
})
