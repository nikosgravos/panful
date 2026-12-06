import { describe, expect, it } from 'vitest'
import { BINS, curveHeight, distributionOf, shareBelow, typicalDay } from './distribution'
import { MAX_GOLD } from './game'
import type { Difficulty } from './types'

const day = typicalDay('medium', 7)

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

describe('a typical day', () => {
  const mean = (d: Difficulty) => [1, 2, 3, 4, 5].reduce((s, seed) => s + typicalDay(d, seed).mean, 0) / 5

  it('is the same for the same seed', () => {
    expect(typicalDay('easy', 9)).toEqual(typicalDay('easy', 9))
    expect(typicalDay('easy', 9)).not.toEqual(typicalDay('easy', 10))
  })

  it.each(['easy', 'medium', 'hard'] as const)('%s is a bell: one hump over the average, lower at both ends', (d) => {
    for (const seed of [1, 77, 123456]) {
      const day = typicalDay(d, seed)
      const top = day.bins.indexOf(Math.max(...day.bins))
      expect(Math.abs((top + 0.5) * 100 - day.mean)).toBeLessThan(110)
      day.bins.forEach((n, i) => i > 0 && (i <= top ? expect(n).toBeGreaterThanOrEqual(day.bins[i - 1]) : expect(n).toBeLessThanOrEqual(day.bins[i - 1])))
      expect(curveHeight(day, 50)).toBeLessThan(0.25)
      expect(curveHeight(day, MAX_GOLD - 50)).toBeLessThan(0.25)
      // About two thirds within one spread of the average.
      expect(shareBelow(day, day.mean + 430) - shareBelow(day, day.mean - 430)).toBeGreaterThan(0.6)
      expect(shareBelow(day, day.mean + 430) - shareBelow(day, day.mean - 430)).toBeLessThan(0.76)
    }
  })

  it('adds up a day of mixed rounds', () => {
    expect(typicalDay(['easy', 'easy', 'medium', 'medium', 'hard'], 3).mean).toBeGreaterThan(typicalDay('medium', 3).mean)
    expect(typicalDay(['easy', 'easy', 'medium', 'medium', 'hard'], 3).mean).toBeLessThan(typicalDay('easy', 3).mean)
  })

  it('harder pans score lower', () => {
    const [easy, medium, hard] = (['easy', 'medium', 'hard'] as const).map(mean)
    expect(easy).toBeGreaterThan(medium)
    expect(medium).toBeGreaterThan(hard)
  })
})
