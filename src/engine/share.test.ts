import { describe, expect, it } from 'vitest'
import { abandonRescue, commitAnswer, repan, rescue, revealNext, stakeClaim, startGame } from './game'
import { shareMarks, shareText } from './share'
import { ZOO, zooContext } from './testFixture'
import type { GameState } from './types'

const ctx = zooContext()
const commit = (id: string) => commitAnswer(startGame(ctx), ctx, id)
const reveal = (s: GameState, times: number) => {
  for (let i = 0; i < times; i++) s = revealNext(s, ctx)
  return s
}
const row = (s: GameState) => shareText(s, ctx).split('\n')[1]

describe('share text', () => {
  it('formats a perfect pan', () => {
    const s = stakeClaim(reveal(commit('giraffe'), 5), ctx, 'giraffe')
    expect(shareText(s, ctx)).toBe(['SIEVE #7 · Name an animal', '🪙🪙🪙🪙🪙 💰', '150/150 gold · GOLDEN PAN', '9 → 2 · 15% struck gold'].join('\n'))
  })

  it('shows re-pans and rescues where they happened', () => {
    let s = reveal(commit('zebra'), 1)
    s = repan(s, ctx, 'okapi')
    s = reveal(s, 3) // misses "7+ letters"
    s = rescue(s, ctx, 'hippopotamus')
    s = stakeClaim(revealNext(s, ctx), ctx, 'hippopotamus')
    expect(shareMarks(s).filters).toEqual(['coin', 'repan', 'coin', 'coin', 'rescue', 'coin'])
    expect(shareText(s, ctx).split('\n').slice(1, 3)).toEqual(['🪙🔄🪙🪙🛟🪙 💰', '135/150 gold · SILVER PAN'])
  })

  it('marks a miss that ended the pan with a rock', () => {
    const s = abandonRescue(reveal(commit('zebra'), 4))
    expect(row(s)).toBe('🪙🪙🪙🪨')
    expect(shareText(s, ctx).split('\n')[2]).toBe('60/150 gold · COPPER PAN')
  })

  it('marks a jumped claim with a pick', () => {
    const s = stakeClaim(reveal(commit('elephant'), 5), ctx, 'elephant')
    expect(row(s)).toBe('🪙🪙🪙🪙🪙 ⛏️')
  })

  it('never includes the answer', () => {
    for (const answer of ZOO) {
      let s = reveal(commit(answer.id), 1)
      while (s.status === 'panning') s = revealNext(s, ctx)
      s = s.status === 'rescue' ? abandonRescue(s) : stakeClaim(s, ctx, answer.id)
      const text = shareText(s, ctx).toLowerCase()
      expect(text).not.toContain(answer.name.toLowerCase())
      for (const alias of answer.aliases) expect(text).not.toContain(alias.toLowerCase())
    }
  })
})
