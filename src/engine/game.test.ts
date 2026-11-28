import { describe, expect, it } from 'vitest'
import {
  GameRuleError,
  checkRepan,
  commitAnswer,
  isOver,
  repan,
  repanOptions,
  revealNext,
  startGame,
  summarize,
  tierForRepans,
} from './game'
import { zooContext } from './testFixture'
import type { GameState } from './types'

const ctx = zooContext()

const commit = (id: string) => commitAnswer(startGame(ctx), ctx, id)
const reveal = (s: GameState, times: number) => {
  for (let i = 0; i < times; i++) s = revealNext(s, ctx)
  return s
}

describe('survival', () => {
  it('starts in the commit phase with one re-pan', () => {
    const s = startGame(ctx)
    expect(s).toMatchObject({ status: 'commit', answerId: null, revealed: 0, repans: 0, log: [] })
  })

  it('only commits pool answers, and only once', () => {
    expect(() => commitAnswer(startGame(ctx), ctx, 'unicorn')).toThrow(GameRuleError)
    expect(() => commitAnswer(commit('zebra'), ctx, 'lion')).toThrow(GameRuleError)
  })

  it('cannot reveal before committing', () => {
    expect(() => revealNext(startGame(ctx), ctx)).toThrow(GameRuleError)
  })

  it('an answer that fits every filter strikes gold', () => {
    const s = reveal(commit('giraffe'), 6)
    expect(s.status).toBe('survived')
    expect(s.log.every((e) => e.type === 'reveal' && e.survived)).toBe(true)
    expect(summarize(s, ctx)).toMatchObject({ tier: 'golden', gold: 6, repans: 0, knockedOutAt: null })
  })

  it('survives each filter it fits and is knocked out by the first it fails', () => {
    let s = reveal(commit('zebra'), 3)
    expect(s).toMatchObject({ status: 'panning', revealed: 3 })
    s = revealNext(s, ctx) // "7+ letters": Zebra has 5
    expect(s).toMatchObject({ status: 'knocked-out', revealed: 4 })
    const sum = summarize(s, ctx)
    expect(sum).toMatchObject({ tier: 'fool', gold: 3, knockedOutAt: 4 })
    expect(sum.knockedOutBy?.category).toBe('letters')
  })

  it('stops at a knockout: no more reveals', () => {
    const s = revealNext(commit('ostrich'), ctx)
    expect(s.status).toBe('knocked-out')
    expect(isOver(s)).toBe(true)
    expect(() => revealNext(s, ctx)).toThrow(GameRuleError)
  })

  it('stops after six reveals', () => {
    const s = reveal(commit('giraffe'), 6)
    expect(() => revealNext(s, ctx)).toThrow(GameRuleError)
  })
})

describe('re-pan rule', () => {
  it('must fit every revealed filter', () => {
    const s = reveal(commit('zebra'), 3) // four legs, Africa, no meat revealed
    expect(checkRepan(s, ctx, 'lion')).toEqual({ ok: false, reason: 'does-not-fit' }) // eats meat
    expect(checkRepan(s, ctx, 'tiger')).toEqual({ ok: false, reason: 'does-not-fit' }) // not in Africa
    expect(checkRepan(s, ctx, 'ostrich')).toEqual({ ok: false, reason: 'does-not-fit' }) // two legs
    expect(checkRepan(s, ctx, 'giraffe')).toEqual({ ok: true })
  })

  it('ignores filters that are not revealed yet', () => {
    const s = reveal(commit('zebra'), 3)
    // Okapi fits filters 1–3 but will fail "7+ letters" later. That is the player's gamble.
    expect(checkRepan(s, ctx, 'okapi')).toEqual({ ok: true })
  })

  it('is unlimited: before every shake, and more than once before the same shake', () => {
    let s = revealNext(commit('zebra'), ctx)
    s = repan(s, ctx, 'lion') // fits "four legs"
    s = repan(s, ctx, 'okapi') // a second re-pan before the same shake
    expect(s).toMatchObject({ answerId: 'okapi', repans: 2 })
    s = revealNext(s, ctx)
    s = repan(s, ctx, 'giraffe')
    s = revealNext(s, ctx)
    expect(checkRepan(s, ctx, 'elephant')).toEqual({ ok: true })
    expect(s.repans).toBe(3)
  })

  it('lowers the final tier: 0 re-pans gold, 1–2 silver, 3+ copper', () => {
    expect([0, 1, 2, 3, 7].map(tierForRepans)).toEqual(['golden', 'silver', 'silver', 'copper', 'copper'])
    let s = revealNext(commit('zebra'), ctx)
    expect(summarize(s, ctx).onTrackFor).toBe('golden')
    s = repan(s, ctx, 'okapi')
    s = repan(s, ctx, 'elephant')
    s = repan(s, ctx, 'giraffe')
    expect(summarize(s, ctx).onTrackFor).toBe('copper')
    s = reveal(s, 5)
    expect(summarize(s, ctx)).toMatchObject({ tier: 'copper', gold: 6, repans: 3 })
  })

  it('happens only before a reveal, never after a knockout', () => {
    const out = reveal(commit('zebra'), 4) // knocked out by "7+ letters"
    expect(out.status).toBe('knocked-out')
    expect(checkRepan(out, ctx, 'giraffe')).toEqual({ ok: false, reason: 'wrong-phase' })
    try {
      repan(out, ctx, 'giraffe')
      expect.unreachable()
    } catch (e) {
      expect(e).toBeInstanceOf(GameRuleError)
      expect((e as GameRuleError).reason).toBe('wrong-phase')
    }
  })

  it('is not possible once the game is won', () => {
    const won = reveal(commit('giraffe'), 6)
    expect(checkRepan(won, ctx, 'hippopotamus')).toEqual({ ok: false, reason: 'wrong-phase' })
  })

  it('needs at least one revealed filter (before that it would just be a new commit)', () => {
    expect(checkRepan(commit('zebra'), ctx, 'giraffe')).toEqual({ ok: false, reason: 'nothing-revealed' })
    expect(checkRepan(startGame(ctx), ctx, 'giraffe')).toEqual({ ok: false, reason: 'wrong-phase' })
  })

  it('must change the answer to another pool answer', () => {
    const s = reveal(commit('zebra'), 2)
    expect(checkRepan(s, ctx, 'zebra')).toEqual({ ok: false, reason: 'same-answer' })
    expect(checkRepan(s, ctx, 'unicorn')).toEqual({ ok: false, reason: 'unknown-answer' })
  })

  it('applies the next filter to the new answer and logs where it happened', () => {
    let s = reveal(commit('zebra'), 3)
    s = repan(s, ctx, 'giraffe')
    s = reveal(s, 3)
    expect(s.status).toBe('survived')
    expect(s.log.map((e) => e.type)).toEqual(['reveal', 'reveal', 'reveal', 'repan', 'reveal', 'reveal', 'reveal'])
    expect(s.log[3]).toEqual({ type: 'repan', from: 'zebra', to: 'giraffe', afterReveal: 3 })
    expect(summarize(s, ctx)).toMatchObject({ tier: 'silver', gold: 6, repans: 1 })
    expect(summarize(s, ctx).answer?.id).toBe('giraffe')
  })

  it('lists only answers that fit the revealed filters, minus the current one', () => {
    const s = reveal(commit('zebra'), 3)
    expect(repanOptions(s, ctx).map((a) => a.id)).toEqual(['giraffe', 'elephant', 'hippopotamus', 'okapi', 'wildebeest'])
    expect(repanOptions(repan(s, ctx, 'okapi'), ctx).map((a) => a.id)).toEqual(['zebra', 'giraffe', 'elephant', 'hippopotamus', 'wildebeest'])
    expect(repanOptions(reveal(commit('zebra'), 4), ctx)).toEqual([])
  })
})

describe('Claim Jumper', () => {
  it('knocks out the most-picked survivor of filters 1–5', () => {
    const s = reveal(commit('elephant'), 6)
    expect(s.log.slice(0, 5).every((e) => e.type === 'reveal' && e.survived)).toBe(true)
    expect(s.status).toBe('knocked-out')
    expect(summarize(s, ctx)).toMatchObject({ tier: 'fool', gold: 5, knockedOutAt: 6 })
    expect(summarize(s, ctx).knockedOutBy?.category).toBe('claim')
  })

  it('lets the other survivors through', () => {
    expect(reveal(commit('giraffe'), 6).status).toBe('survived')
    expect(reveal(commit('hippopotamus'), 6).status).toBe('survived')
  })

  it('can be dodged by re-panning before the last shake', () => {
    let s = reveal(commit('elephant'), 5)
    s = repan(s, ctx, 'hippopotamus')
    expect(revealNext(s, ctx).status).toBe('survived')
  })
})
