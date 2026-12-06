import { MAX_GOLD, shareBelow, type ScoreDistribution } from '../engine'

/** The whole-number share of panners you beat (0–99), or `null` for a perfect day (the top score). Never 100: someone else may have tied. */
export function beatPercent(d: ScoreDistribution, gold: number): number | null {
  return gold >= MAX_GOLD ? null : Math.min(99, Math.max(0, Math.floor(shareBelow(d, gold) * 100)))
}

/** "Beat 72% of panners", or "Top score" for a perfect day. */
export function standingText(d: ScoreDistribution, gold: number): string {
  const p = beatPercent(d, gold)
  return p === null ? 'Top score' : `Beat ${p}% of panners`
}
