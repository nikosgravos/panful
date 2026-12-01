import { MAX_GOLD } from './game'

// How a day's panners scored, as a bell curve over 0–MAX_GOLD: the result screen shows where a
// player's gold falls on it. Pure maths, so a server can build the same curve from real plays.

/** A day's scores. The curve peaks at `mean`. */
export interface ScoreDistribution {
  /** The day's mean score: where the curve peaks. */
  mean: number
  /** How spread out the scores are (standard deviation, in gold). */
  sd: number
  /** How many panners it describes. */
  players: number
  /** `mock`: set values standing in for real plays (until there's a server); `live`: real plays. */
  source: 'mock' | 'live'
}

/** Standard normal cumulative distribution (Abramowitz & Stegun 7.1.26, error < 1.5e-7). */
function phi(z: number): number {
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2))
  const erf = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-(z * z) / 2)
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2
}

const clampGold = (gold: number) => Math.max(0, Math.min(MAX_GOLD, gold))

/** The curve's height at `gold`, from 0 to 1 (1 at the mean). */
export function curveHeight(d: ScoreDistribution, gold: number): number {
  const z = (clampGold(gold) - d.mean) / Math.max(1, d.sd)
  return Math.exp(-(z * z) / 2)
}

/** Share of panners who scored less than `gold` (0–1): the bell curve cut to 0–MAX_GOLD. */
export function shareBelow(d: ScoreDistribution, gold: number): number {
  const sd = Math.max(1, d.sd)
  const lo = phi((0 - d.mean) / sd)
  const hi = phi((MAX_GOLD - d.mean) / sd)
  return hi > lo ? Math.max(0, Math.min(1, (phi((clampGold(gold) - d.mean) / sd) - lo) / (hi - lo))) : 0.5
}

/** The curve for a set of real scores (a day's plays), e.g. on the server. */
export function distributionOf(scores: readonly number[]): ScoreDistribution {
  const n = scores.length
  const mean = n ? scores.reduce((s, x) => s + x, 0) / n : MAX_GOLD / 2
  const variance = n > 1 ? scores.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1) : 0
  // A handful of identical scores would make a spike; keep the curve readable.
  return { mean: clampGold(mean), sd: Math.max(MAX_GOLD / 25, Math.sqrt(variance)), players: n, source: 'live' }
}
