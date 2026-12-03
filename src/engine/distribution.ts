import { CLAIM_GOLD, MAX_GOLD, PACE, filterPay, jumpLoss } from './game'
import { FILTER_COUNT } from './puzzle'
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
  /** `mock`: simulated panners standing in for real plays (until there's a server); `live`: real plays. */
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

/** How often a typical panner picks the right side, at each difficulty. */
const SKILL: Readonly<Record<Difficulty, number>> = { easy: 0.77, medium: 0.71, hard: 0.65, expert: 0.59 }

/**
 * Plays the game `n` times with made-up panners of mixed skill, by the real rules: each filter
 * passed, or missed and rescued or not; some answers slow; the Claim Jumper faced or not. Gives the
 * lumpy, lopsided spread real days have. The same seed gives the same day.
 */
export function simulateScores(difficulty: Difficulty, seed: number, n = 4000): number[] {
  let a = seed | 0
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0
    let q = Math.imul(a ^ (a >>> 15), 1 | a)
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296
  }
  // Days differ a little: some themes are kinder than others.
  const day = SKILL[difficulty] + (rnd() - 0.5) * 0.04
  return Array.from({ length: n }, () => {
    const skill = Math.max(0.3, Math.min(0.95, day + (rnd() + rnd() + rnd() - 1.5) * 0.22))
    const slow = rnd() < 0.3 ? 0.5 : 0.12
    const pay = (full: number) => Math.round((full * (rnd() < slow ? PACE.late : 1)) / 5) * 5
    let gold = 0
    for (let k = 0; k < FILTER_COUNT; k++) {
      if (rnd() < skill) gold += pay(filterPay(k))
      else if (rnd() < 0.05 || rnd() > 0.5 + skill * 0.42) return gold
      else gold += pay(filterPay(k, true))
    }
    if (rnd() < 0.15) return gold
    return rnd() < 0.3 + skill * 0.35 ? gold + CLAIM_GOLD : gold - jumpLoss(gold)
  })
}
