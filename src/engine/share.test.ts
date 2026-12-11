import { describe, expect, it } from 'vitest'
import { panAnswer, startGame } from './game'
import { formatGold, panCells, roundLine, roundScoreLine, shareText } from './share'
import { ZOO, ZOO_PUZZLE, zooContext } from './testFixture'
import type { GameState } from './types'

const ctx = zooContext()
const pan = (...ids: string[]) => ids.reduce<GameState>((s, id) => panAnswer(s, ctx, id), startGame(ctx))
const day = { number: 7 }

describe('share text', () => {
  it('shows a line per round, a plain mark per pan, taller the deeper it got', () => {
    const games = [pan('tiger', 'lion', 'giraffe'), pan('elephant'), pan('ostrich', 'tiger', 'lion', 'okapi', 'wildebeest', 'zebra'), pan('giraffe'), pan('lion', 'hippopotamus')]
    // 400 + 450 + 4 × 50 + 450 + 450 = 1,950.
    expect(shareText(games, day)).toBe(['PANFUL #7 · 1,950 gold · Golden Pan', '1 ▂▃★', '2 ★', '3 ▁▂▃▄▅▄', '4 ★', '5 ▃★'].join('\n'))
  })

  it('uses no colour emoji', () => {
    const games = [pan('tiger', 'lion', 'giraffe'), pan('ostrich', 'tiger', 'lion', 'okapi', 'wildebeest', 'zebra')]
    expect(shareText(games, day)).not.toMatch(/\p{Emoji_Presentation}/u)
  })

  it('adds the sweep bonus when every round is struck', () => {
    expect(shareText([pan('giraffe'), pan('elephant'), pan('lion', 'hippopotamus'), pan('giraffe'), pan('elephant')], day).split('\n')[0]).toBe('PANFUL #7 · 2,500 gold · Diamond Pan')
  })

  it('reads a round', () => {
    expect(roundLine(pan('lion', 'giraffe'))).toBe('1 ▃★')
    expect(roundScoreLine(pan('lion', 'giraffe'))).toBe('2/6')
    expect(roundScoreLine(pan('ostrich', 'tiger', 'lion', 'okapi', 'wildebeest', 'zebra'))).toBe('X/6')
  })

  it('reads a pan as cells', () => {
    expect(panCells({ answerId: 'x', passed: 2 })).toEqual(['pass', 'pass', 'caught', 'mud', 'mud'])
    expect(panCells({ answerId: 'x', passed: 5 })).toEqual(['pass', 'pass', 'pass', 'pass', 'pass'])
  })

  it('formats gold with thousands separators', () => {
    expect([0, 750, 2500].map(formatGold)).toEqual(['0', '750', '2,500'])
  })

  it('never includes an answer', () => {
    const text = shareText([pan('tiger', 'lion', 'giraffe')], day).toLowerCase()
    expect(ZOO_PUZZLE.prompt).toBeTruthy()
    for (const a of ZOO) expect(text).not.toContain(a.name.toLowerCase())
  })
})
