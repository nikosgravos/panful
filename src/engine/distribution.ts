import { MAX_GOLD, ROUND_COUNT } from './game'
import type { Difficulty } from './types'

// How a day's panners scored: a histogram of real scores, drawn as a smooth curve on the result
// screen with the player's own score on it. Pure maths, so a server can build the same from plays.

/** Columns in the histogram: 100 gold each. */
export const BINS = 25

/** A day's scores. */
export interface ScoreDistribution {
  /** How many panners scored in each BINS-th of 0–MAX_GOLD. */
  bins: readonly number[]
  mean: number
  /** How many panners it describes. */
  players: number
  /** `mock`: a typical day standing in for real plays (until there's a server); `live`: real plays. */
  source: 'mock' | 'live'
}

const clampGold = (gold: number) => Math.max(0, Math.min(MAX_GOLD, gold))
const binOf = (gold: number) => Math.min(BINS - 1, Math.floor((clampGold(gold) / MAX_GOLD) * BINS))

/** The histogram of a set of scores (a day's plays), e.g. on the server. */
export function distributionOf(scores: readonly number[], source: ScoreDistribution['source'] = 'live'): ScoreDistribution {
  const bins = Array<number>(BINS).fill(0)
  for (const s of scores) bins[binOf(s)]++
  return { bins, mean: scores.length ? clampGold(scores.reduce((a, b) => a + b, 0) / scores.length) : MAX_GOLD / 2, players: scores.length, source }
}

/** Share of panners who scored less than `gold` (0–1), reading evenly across its column. */
export function shareBelow(d: ScoreDistribution, gold: number): number {
  const total = d.bins.reduce((a, b) => a + b, 0)
  if (!total) return 0.5
  const at = (clampGold(gold) / MAX_GOLD) * BINS, k = Math.min(BINS - 1, Math.floor(at))
  return (d.bins.slice(0, k).reduce((a, b) => a + b, 0) + d.bins[k] * (at - k)) / total
}

/** The columns gently smoothed (each shared with its two neighbours either side), tallest = 1. */
function smoothed(d: ScoreDistribution): number[] {
  const kernel = [0.06, 0.24, 0.4, 0.24, 0.06]
  const out = d.bins.map((_, i) => {
    let sum = 0, weight = 0
    kernel.forEach((w, j) => {
      const v = d.bins[i + j - 2]
      if (v === undefined) return
      sum += v * w
      weight += w
    })
    return sum / weight
  })
  const peak = Math.max(...out)
  return peak > 0 ? out.map((v) => v / peak) : out
}

const cache = new WeakMap<ScoreDistribution, [number, number][]>()

/** The curve's height at `gold`, 0–1: a smooth line through the columns, starting and ending on the ground. */
export function curveHeight(d: ScoreDistribution, gold: number): number {
  let pts = cache.get(d)
  if (!pts) cache.set(d, (pts = [[0, 0], ...smoothed(d).map((v, i): [number, number] => [((i + 0.5) / BINS) * MAX_GOLD, v]), [MAX_GOLD, 0]]))
  const x = clampGold(gold)
  let i = 0
  while (i < pts.length - 2 && x > pts[i + 1][0]) i++
  const at = (k: number) => pts[Math.max(0, Math.min(pts.length - 1, k))]
  const [x0, y0] = at(i), [x1, y1] = at(i + 1)
  // Catmull–Rom, level at the peaks and dips so it never overshoots a column or the ground.
  const slope = (n: number) => {
    const [ax, ay] = at(n - 1), [, by] = at(n), [cx, cy] = at(n + 1)
    return (by - ay) * (cy - by) <= 0 ? 0 : ((cy - ay) / (cx - ax)) * (x1 - x0)
  }
  const k = (x - x0) / (x1 - x0), m0 = slope(i), m1 = slope(i + 1)
  const k2 = k * k, k3 = k2 * k
  return Math.max(0, Math.min(1, (2 * k3 - 3 * k2 + 1) * y0 + (k3 - 2 * k2 + k) * m0 + (-2 * k3 + 3 * k2) * y1 + (k3 - k2) * m1))
}

/** A typical round's gold at each difficulty (a day adds up its five rounds). */
const TYPICAL_ROUND: Readonly<Record<Difficulty, number>> = { easy: 330, medium: 280, hard: 225 }

/** How widely a day's scores spread around its average. */
const TYPICAL_SD = 430

/**
 * An estimated day: `players` panners in a normal distribution around the average of its rounds'
 * difficulties (one difficulty = five rounds of it), nudged a little by the seed (some themes are
 * kinder). The same seed gives the same day.
 */
export function typicalDay(difficulty: Difficulty | readonly Difficulty[], seed: number, players = 4000): ScoreDistribution {
  const levels = typeof difficulty === 'string' ? Array<Difficulty>(ROUND_COUNT).fill(difficulty) : difficulty
  const nudge = (((Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) >>> 8) % 1000) / 999 - 0.5) * 120
  const mean = levels.reduce((s, d) => s + TYPICAL_ROUND[d], 0) + nudge, sd = TYPICAL_SD
  const width = MAX_GOLD / BINS
  const bell = Array.from({ length: BINS }, (_, i) => Math.exp(-(((i + 0.5) * width - mean) ** 2) / (2 * sd * sd)))
  const total = bell.reduce((a, b) => a + b, 0)
  const bins = bell.map((v) => Math.round((v / total) * players))
  const count = bins.reduce((a, b) => a + b, 0)
  return { bins, mean: bins.reduce((sum, n, i) => sum + n * (i + 0.5) * width, 0) / count, players: count, source: 'mock' }
}
