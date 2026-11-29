import { describe, expect, it } from 'vitest'
import {
  GOLD,
  GameRuleError,
  MAX_GOLD,
  abandonRescue,
  bestGold,
  checkClaim,
  checkRepan,
  commitAnswer,
  isOver,
  repan,
  repanOptions,
  rescue,
  revealNext,
  stakeClaim,
  startGame,
  summarize,
  tierForGold,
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
  it('pays 20 per filter and 50 for a held claim, out of 150', () => {
    expect(GOLD).toEqual({ pass: 20, rescue: 10, repan: 5, claim: 50 })
    expect(MAX_GOLD).toBe(150)
  })

  it('ranks by total gold: 140+ golden, 100+ silver, 60+ copper', () => {
    expect([150, 140, 139, 100, 99, 60, 59, 0].map(tierForGold)).toEqual(['golden', 'golden', 'silver', 'silver', 'copper', 'copper', 'fool', 'fool'])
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

  it('earns gold for every filter passed, then goes to the Claim Jumper', () => {
    let s = commit('giraffe')
    s = revealNext(s, ctx)
    expect(s).toMatchObject({ status: 'panning', revealed: 1, gold: 20 })
    s = reveal(s, 4)
    expect(s).toMatchObject({ status: 'claim', revealed: 5, gold: 100 })
    expect(reason(() => revealNext(s, ctx))).toBe('wrong-phase')
  })

  it('a miss keeps the gold and opens a rescue instead of ending the pan', () => {
    const s = reveal(commit('zebra'), 4) // "7+ letters": Zebra has 5
    expect(s).toMatchObject({ status: 'rescue', revealed: 4, gold: 60, end: null })
    expect(s.log[3]).toEqual({ type: 'reveal', filterIndex: 3, answerId: 'zebra', survived: false, gold: 0 })
    expect(isOver(s)).toBe(false)
    expect(reason(() => revealNext(s, ctx))).toBe('wrong-phase')
  })
})

describe('rescue', () => {
  const missed = reveal(commit('zebra'), 4)

  it('stays in for +10 with an answer that fits every filter so far, including the missed one', () => {
    let s = rescue(missed, ctx, 'giraffe')
    expect(s).toMatchObject({ status: 'panning', answerId: 'giraffe', gold: 70 })
    expect(s.log.at(-1)).toEqual({ type: 'rescue', filterIndex: 3, from: 'zebra', to: 'giraffe', ok: true, gold: 10 })
    s = revealNext(s, ctx)
    expect(s).toMatchObject({ status: 'claim', gold: 90 })
    s = stakeClaim(s, ctx, 'giraffe')
    expect(summarize(s, ctx)).toMatchObject({ tier: 'golden', gold: 140, passed: 4, rescued: 1, end: 'held' })
  })

  it('ends the pan, keeping the gold, when the answer does not fit', () => {
    const s = rescue(missed, ctx, 'okapi') // fits 1–3 but also has only 5 letters
    expect(s).toMatchObject({ status: 'done', end: 'busted', gold: 60, answerId: 'zebra' })
    expect(summarize(s, ctx)).toMatchObject({ tier: 'copper', bustedAt: 4, passed: 3, rescued: 0 })
    expect(summarize(s, ctx).bustedBy?.label).toBe('Name')
  })

  it('does not use up the try on an unknown or unchanged answer', () => {
    expect(reason(() => rescue(missed, ctx, 'unicorn'))).toBe('unknown-answer')
    expect(reason(() => rescue(missed, ctx, 'zebra'))).toBe('same-answer')
  })

  it('can be given up (or run out of time), ending the pan with the gold so far', () => {
    const s = abandonRescue(missed)
    expect(s).toMatchObject({ status: 'done', end: 'busted', gold: 60 })
    expect(s.log.at(-1)).toMatchObject({ type: 'rescue', to: null, ok: false })
  })

  it('a first-filter miss with no rescue is Fool’s Gold', () => {
    const s = abandonRescue(revealNext(commit('ostrich'), ctx))
    expect(summarize(s, ctx)).toMatchObject({ tier: 'fool', gold: 0, bustedAt: 1 })
  })

  it('works on the fifth filter too, going straight to the claim', () => {
    const s = reveal(commit('wildebeest'), 5) // lighter than 500 kg
    expect(s.status).toBe('rescue')
    expect(rescue(s, ctx, 'hippopotamus')).toMatchObject({ status: 'claim', gold: 90 })
  })

  it('is only possible right after a miss', () => {
    expect(reason(() => rescue(revealNext(commit('giraffe'), ctx), ctx, 'zebra'))).toBe('wrong-phase')
    expect(reason(() => abandonRescue(revealNext(commit('giraffe'), ctx)))).toBe('wrong-phase')
  })
})

describe('re-pan', () => {
  it('costs 5 gold each, never below zero', () => {
    let s = revealNext(commit('zebra'), ctx) // 20
    s = repan(s, ctx, 'lion')
    s = repan(s, ctx, 'okapi')
    expect(s).toMatchObject({ answerId: 'okapi', repans: 2, gold: 10 })
    s = repan(repan(repan(s, ctx, 'giraffe'), ctx, 'elephant'), ctx, 'hippopotamus')
    expect(s).toMatchObject({ repans: 5, gold: 0 })
    expect(summarize(s, ctx).repanGold).toBe(20)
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
    expect(checkRepan(reveal(commit('zebra'), 4), ctx, 'giraffe')).toEqual({ ok: false, reason: 'wrong-phase' }) // rescue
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
    expect(s.log[3]).toEqual({ type: 'repan', from: 'zebra', to: 'giraffe', afterReveal: 3, gold: -5 })
    expect(s).toMatchObject({ status: 'claim', gold: 95, answerId: 'giraffe' })
  })

  it('lists only answers that fit the revealed filters, minus the current one', () => {
    const s = reveal(commit('zebra'), 3)
    expect(repanOptions(s, ctx).map((a) => a.id)).toEqual(['giraffe', 'elephant', 'hippopotamus', 'okapi', 'wildebeest'])
    expect(repanOptions(reveal(commit('zebra'), 4), ctx)).toEqual([])
  })
})

describe('Claim Jumper', () => {
  const atClaim = (id: string) => reveal(commit(id), 5)

  it('has no timer and no gold at stake until you stake: holding pays +50', () => {
    const s = stakeClaim(atClaim('giraffe'), ctx, 'giraffe')
    expect(s).toMatchObject({ status: 'done', end: 'held', gold: 150 })
    expect(s.log.at(-1)).toEqual({ type: 'claim', from: 'giraffe', answerId: 'giraffe', target: 'elephant', jumped: false, gold: 50 })
    expect(summarize(s, ctx)).toMatchObject({ tier: 'golden', claimTarget: { id: 'elephant' } })
  })

  it('takes the most-picked answer that fits all five, keeping the gold so far', () => {
    const s = stakeClaim(atClaim('elephant'), ctx, 'elephant')
    expect(s).toMatchObject({ end: 'jumped', gold: 100 })
    expect(summarize(s, ctx).tier).toBe('silver')
  })

  it('lets you switch for free to any answer that fits all five', () => {
    const s = stakeClaim(atClaim('elephant'), ctx, 'hippopotamus')
    expect(s).toMatchObject({ end: 'held', gold: 150, answerId: 'hippopotamus', repans: 0 })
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
    expect(bestGold(startGame(ctx))).toBe(150)
    const missed = revealNext(commit('ostrich'), ctx)
    expect(bestGold(missed)).toBe(140) // rescue 10 + four filters + claim
    expect(summarize(missed, ctx).onTrackFor).toBe('golden')
    let s = revealNext(commit('zebra'), ctx)
    for (const id of ['lion', 'okapi', 'giraffe']) s = repan(s, ctx, id)
    expect(summarize(s, ctx).onTrackFor).toBe('silver') // 5 + 80 + 50 = 135
    expect(summarize(abandonRescue(missed), ctx).onTrackFor).toBe('fool')
  })
})
