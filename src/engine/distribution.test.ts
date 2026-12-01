import { describe, expect, it } from 'vitest'
import { curveHeight, distributionOf, shareBelow, type ScoreDistribution } from './distribution'
import { MAX_GOLD } from './game'

const day: ScoreDistribution = { mean: 1150, sd: 580, players: 1000, source: 'mock' }

describe('score distribution', () => {
  it('peaks at the mean', () => {
    expect(curveHeight(day, day.mean)).toBe(1)
    for (const g of [0, 500, 1100, 1200, 2000, MAX_GOLD]) expect(curveHeight(day, g)).toBeLessThan(1)
    expect(curveHeight(day, 1100)).toBeCloseTo(curveHeight(day, 1200)) // symmetric around it
  })

  it('places a score among the panners: nobody below 0, everybody below a perfect pan', () => {
    expect(shareBelow(day, 0)).toBe(0)
    expect(shareBelow(day, MAX_GOLD)).toBe(1)
    expect(shareBelow({ ...day, mean: MAX_GOLD / 2 }, MAX_GOLD / 2)).toBeCloseTo(0.5)
    let prev = -1
    for (let g = 0; g <= MAX_GOLD; g += 100) {
      expect(shareBelow(day, g)).toBeGreaterThanOrEqual(prev)
      prev = shareBelow(day, g)
    }
  })

  it('is built from real scores the same way', () => {
    const d = distributionOf([500, 1000, 1500, 2000])
    expect(d).toMatchObject({ mean: 1250, players: 4, source: 'live' })
    expect(d.sd).toBeCloseTo(645.5, 0)
    // A single score, or none, still gives a readable curve.
    expect(distributionOf([800]).sd).toBeGreaterThan(0)
    expect(distributionOf([]).mean).toBe(MAX_GOLD / 2)
  })
})
