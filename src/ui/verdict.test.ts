import { describe, expect, it } from 'vitest'
import { distributionOf, typicalDay } from '../engine'
import { loadScores, mockScoreSource, setScoreSource } from '../content'
import { ZOO_PUZZLE } from '../engine/testFixture'
import type { Day } from '../engine'
import { standingText } from './verdict'

const DAY: Day = { id: '2026-12-05', number: 10, date: '2026-12-05', rounds: [ZOO_PUZZLE, ZOO_PUZZLE, ZOO_PUZZLE] }

describe('where you stand among the panners', () => {
  it('comes from a swappable source, mock values by default', async () => {
    expect(await loadScores(DAY)).toMatchObject({ source: 'mock' })
    setScoreSource(() => distributionOf([600, 900, 1200]))
    expect(await loadScores(DAY)).toMatchObject({ mean: 900, source: 'live' })
    setScoreSource(mockScoreSource)
  })

  it('reads as a share beaten, never 100%, and a perfect pan as the top score', () => {
    const d = typicalDay('medium', 1)
    expect(standingText(d, 2500)).toBe('Top score')
    expect(standingText(d, 2499)).toBe('Beat 99% of panners')
    expect(standingText(d, 0)).toBe('Beat 0% of panners')
    expect(standingText(d, 1800)).toMatch(/^Beat [89][0-9]% of panners$/)
  })
})
