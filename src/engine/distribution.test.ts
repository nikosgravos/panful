import { describe, expect, it } from 'vitest'
import { BINS, curveHeight, distributionOf, shareBelow, simulateScores } from './distribution'
import { MAX_GOLD } from './game'
import type { Difficulty } from './types'

const day = distributionOf(simulateScores('medium', 7), 'mock')

describe('score distribution', () => {
  it('counts every score once', () => {
    expect(day.bins.length).toBe(BINS)
    expect(day.bins.reduce((a, b) => a + b, 0)).toBe(day.players)
    expect(distributionOf([0, 99, 100, 2400, MAX_GOLD]).bins).toEqual([2, 1, ...Array(BINS - 4).fill(0), 0, 2])
  })

  it('draws a smooth line over the columns: on the ground at both ends, 1 at its tallest', () => {
    expect(curveHeight(day, 0)).toBe(0)
    expect(curveHeight(day, MAX_GOLD)).toBe(0)
    let peak = 0, prev = 0
    for (let g = 0; g <= MAX_GOLD; g += 5) {
      const h = curveHeight(day, g)
      expect(h).toBeGreaterThanOrEqual(0)
      expect(h).toBeLessThanOrEqual(1)
      expect(Math.abs(h - prev)).toBeLessThan(0.16)
      peak = Math.max(peak, h)
      prev = h
    }
    expect(peak).toBeGreaterThan(0.97)
  })

  it('places a score among the panners: nobody below 0, everybody below a perfect pan', () => {
    expect(shareBelow(day, 0)).toBe(0)
    expect(shareBelow(day, MAX_GOLD)).toBe(1)
    let prev = -1
    for (let g = 0; g <= MAX_GOLD; g += 100) {
      expect(shareBelow(day, g)).toBeGreaterThanOrEqual(prev)
      prev = shareBelow(day, g)
    }
    expect(shareBelow(distributionOf([100, 100, 900, 900]), 500)).toBe(0.5)
  })

  it('reads sensibly with no plays at all', () => {
    const none = distributionOf([])
    expect(none.mean).toBe(MAX_GOLD / 2)
    expect(shareBelow(none, 800)).toBe(0.5)
    expect(curveHeight(none, 800)).toBe(0)
  })
})

describe('simulated panners', () => {
  const mean = (d: Difficulty) => [1, 2, 3, 4, 5].reduce((s, seed) => s + distributionOf(simulateScores(d, seed)).mean, 0) / 5

  it('score by the rules, and the same seed gives the same day', () => {
    for (const s of simulateScores('hard', 3)) {
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThanOrEqual(MAX_GOLD)
      expect(Number.isInteger(s)).toBe(true)
    }
    expect(simulateScores('easy', 9, 50)).toEqual(simulateScores('easy', 9, 50))
    expect(simulateScores('easy', 9, 50)).not.toEqual(simulateScores('easy', 10, 50))
  })

  it('harder pans score lower', () => {
    const [easy, medium, hard, expert] = (['easy', 'medium', 'hard', 'expert'] as const).map(mean)
    expect(easy).toBeGreaterThan(medium)
    expect(medium).toBeGreaterThan(hard)
    expect(hard).toBeGreaterThan(expert)
    expect(easy).toBeGreaterThan(1050)
    expect(easy).toBeLessThan(1600)
    expect(expert).toBeGreaterThan(450)
  })

  it('some bust early, some are perfect', () => {
    const s = simulateScores('medium', 1)
    expect(s.filter((x) => x < 200).length / s.length).toBeGreaterThan(0.03)
    const top = s.filter((x) => x === MAX_GOLD).length / s.length
    expect(top).toBeGreaterThan(0.005)
    expect(top).toBeLessThan(0.2)
  })
})
