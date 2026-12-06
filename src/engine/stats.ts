import { pickShare, type PuzzleContext } from './puzzle'

// Stats come from the pool and the mock pick distribution (players' first answers).

/** Pool size before any sieve and after each of the five: e.g. [640, 320, 150, 60, 25, 9]. The last is the vein. */
export function poolFunnel(ctx: PuzzleContext): number[] {
  return ctx.survivors.map((s) => s.length)
}

function shareOf(ctx: PuzzleContext, ids: readonly string[]): number {
  return ids.reduce((sum, id) => sum + pickShare(ctx, id), 0)
}

/** Of the first answers that reach sieve `k`, the fraction it lets through (0–1). */
export function keptShare(ctx: PuzzleContext, k: number): number {
  const before = shareOf(ctx, ctx.survivors[k] ?? [])
  return before > 0 ? shareOf(ctx, ctx.survivors[k + 1] ?? []) / before : 0
}

/** Fraction of all players whose first answer is in the vein (0–1). */
export function firstPanVeinShare(ctx: PuzzleContext): number {
  return shareOf(ctx, ctx.vein)
}

/** Whole-number percent for display; a non-zero share never rounds to "0". */
export function percent(share: number): string {
  if (share > 0 && share < 0.005) return '<1'
  return String(Math.round(share * 100))
}
