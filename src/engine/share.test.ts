import { describe, expect, it } from 'vitest'
import { abandonSalvage, commitAnswer, repan, revealNext, salvage, stakeClaim, startGame } from './game'
import { formatGold, shareMarks, shareText } from './share'
import { ZOO, zooContext } from './testFixture'
import type { GameState } from './types'

const ctx = zooContext()
const commit = (id: string) => commitAnswer(startGame(ctx), ctx, id)
const reveal = (s: GameState, times: number) => {
  for (let i = 0; i < times; i++) s = revealNext(s, ctx)
  return s
}
const lines = (s: GameState) => shareText(s, ctx).split('\n')

describe('share text', () => {
  it('formats a perfect pan', () => {
    const s = stakeClaim(reveal(commit('giraffe'), 5), ctx, 'giraffe')
    expect(shareText(s, ctx)).toBe(['SIEVE #7 · Name an animal', '🪙🪙🪙🪙🪙 💰', '2,500 gold · GOLDEN PAN', '9 → 2 · 15% struck gold'].join('\n'))
  })

  it('shows re-pans and salvages where they happened', () => {
    let s = reveal(commit('zebra'), 1)
    s = repan(s, ctx, 'okapi')
    s = reveal(s, 3) // misses "7+ letters"
    s = salvage(s, ctx, 'hippopotamus')
    s = stakeClaim(revealNext(s, ctx), ctx, 'hippopotamus')
    expect(shareMarks(s).filters).toEqual(['coin', 'repan', 'coin', 'coin', 'salvage', 'coin'])
    expect(lines(s).slice(1, 3)).toEqual(['🪙🔄🪙🪙🛟🪙 💰', '2,200 gold · GOLDEN PAN'])
  })

  it('marks a miss that ended the pan with a rock', () => {
    const s = abandonSalvage(reveal(commit('zebra'), 4))
    expect(lines(s).slice(1, 3)).toEqual(['🪙🪙🪙🪨', '600 gold · COPPER PAN'])
  })

  it('marks a jumped claim with a pick', () => {
    const s = stakeClaim(reveal(commit('elephant'), 5), ctx, 'elephant')
    expect(lines(s).slice(1, 3)).toEqual(['🪙🪙🪙🪙🪙 ⛏️', '750 gold · COPPER PAN'])
  })

  it('formats gold with thousands separators', () => {
    expect([0, 750, 2500].map(formatGold)).toEqual(['0', '750', '2,500'])
  })

  it('never includes the answer', () => {
    for (const answer of ZOO) {
      let s = reveal(commit(answer.id), 1)
      while (s.status === 'panning') s = revealNext(s, ctx)
      s = s.status === 'salvage' ? abandonSalvage(s) : stakeClaim(s, ctx, answer.id)
      const text = shareText(s, ctx).toLowerCase()
      expect(text).not.toContain(answer.name.toLowerCase())
      for (const alias of answer.aliases) expect(text).not.toContain(alias.toLowerCase())
    }
  })
})
