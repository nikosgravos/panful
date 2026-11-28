import { describe, expect, it } from 'vitest'
import { commitAnswer, repan, revealNext, startGame } from './game'
import { shareMarks, shareText } from './share'
import { ZOO, zooContext } from './testFixture'
import type { GameState } from './types'

const ctx = zooContext()
const commit = (id: string) => commitAnswer(startGame(ctx), ctx, id)
const playOut = (s: GameState) => {
  while (s.status === 'panning') s = revealNext(s, ctx)
  return s
}

describe('share text', () => {
  it('formats a Golden Pan with the re-pan where it happened', () => {
    let s = commit('zebra')
    for (let i = 0; i < 3; i++) s = revealNext(s, ctx)
    s = playOut(repan(s, ctx, 'giraffe'))
    expect(shareText(s, ctx)).toBe(['SIEVE #7 · Name an animal', '🪙🪙🪙🔄🪙🪙🪙 GOLDEN PAN', '9 → 2 · 15% struck gold'].join('\n'))
  })

  it('marks a filter knockout with a rock', () => {
    const s = playOut(commit('zebra'))
    expect(shareMarks(s, ctx)).toEqual(['coin', 'coin', 'coin', 'rock'])
    expect(shareText(s, ctx).split('\n')[1]).toBe("🪙🪙🪙🪨 FOOL'S GOLD")
  })

  it('marks a Claim Jumper knockout with a pick', () => {
    const s = playOut(commit('elephant'))
    expect(shareText(s, ctx).split('\n')[1]).toBe("🪙🪙🪙🪙🪙⛏️ FOOL'S GOLD")
  })

  it('never includes the answer', () => {
    for (const answer of ZOO) {
      const text = shareText(playOut(commit(answer.id)), ctx).toLowerCase()
      expect(text).not.toContain(answer.name.toLowerCase())
      for (const alias of answer.aliases) expect(text).not.toContain(alias.toLowerCase())
    }
  })
})
