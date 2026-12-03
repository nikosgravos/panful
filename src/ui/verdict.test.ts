import { describe, expect, it } from 'vitest'
import { distributionOf, simulateScores } from '../engine'
import { loadScores, mockScoreSource, setScoreSource } from '../content'
import { commitAnswer, giveUp, revealNext, salvage, stakeClaim, startGame, walkAway, type GameState } from '../engine'
import { ZOO_PUZZLE, zooContext } from '../engine/testFixture'
import { standingText, verdictLine } from './verdict'

const ctx = zooContext()
const commit = (id: string) => commitAnswer(startGame(ctx), ctx, id)
const reveal = (s: GameState, times: number) => {
  for (let i = 0; i < times; i++) s = revealNext(s, ctx)
  return s
}

describe('the result line says how your pan went', () => {
  it('a perfect pan', () => {
    expect(verdictLine(stakeClaim(reveal(commit('giraffe'), 5), ctx, 'giraffe'), ctx)).toBe('Perfect pan: full pay on all five, claim held.')
  })

  it('a held claim short of perfect names what it cost', () => {
    let s = salvage(reveal(commit('zebra'), 4), ctx, 'giraffe', 40_000) // a slow rescue
    s = stakeClaim(revealNext(s, ctx), ctx, 'giraffe')
    expect(verdictLine(s, ctx)).toBe('Claim held, 300 short of perfect: 1 slow answer and 1 rescue.')
    const slow = stakeClaim(revealNext(reveal(commit('giraffe'), 4), ctx, 45_000), ctx, 'giraffe')
    expect(verdictLine(slow, ctx)).toBe('Claim held, 250 short of perfect: 1 slow answer.')
  })

  it('jumped, walked away, left or a missed rescue', () => {
    expect(verdictLine(stakeClaim(reveal(commit('elephant'), 5), ctx, 'elephant'), ctx)).toBe('He jumped your Elephant and took half your gold.')
    expect(verdictLine(walkAway(reveal(commit('giraffe'), 5), ctx), ctx)).toBe("Walked away safe. He'd have taken Elephant.")
    expect(verdictLine(giveUp(reveal(commit('zebra'), 4)), ctx)).toBe('Left at filter 4 with your gold.')
    expect(verdictLine(salvage(reveal(commit('zebra'), 4), ctx, 'okapi'), ctx)).toBe('Out at filter 4: the rescue missed too.')
  })
})

describe('where you stand among the panners', () => {
  it('comes from a swappable source, mock values by default', async () => {
    expect(await loadScores(ZOO_PUZZLE)).toMatchObject({ players: 4000, source: 'mock' })
    setScoreSource(() => distributionOf([600, 900, 1200]))
    expect(await loadScores(ZOO_PUZZLE)).toMatchObject({ mean: 900, source: 'live' })
    setScoreSource(mockScoreSource)
  })

  it('reads as a share beaten, never 100%, and a perfect pan as the top score', () => {
    const d = distributionOf(simulateScores('medium', 1), 'mock')
    expect(standingText(d, 2500)).toBe('Top score')
    expect(standingText(d, 2499)).toBe('Beat 99% of panners')
    expect(standingText(d, 0)).toBe('Beat 0% of panners')
    expect(standingText(d, 1800)).toMatch(/^Beat [678][0-9]% of panners$/)
  })
})
