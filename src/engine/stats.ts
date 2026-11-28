import { pickShare, type PuzzleContext } from './puzzle'

// Stats come from the pool and the mock pick distribution. The mock assumes every
// panner holds their first pick (it does not model other players' re-pans).

/** Pool size before any filter, then after each one: e.g. [64, 48, 28, 12, 8, 4, 3]. */
export function poolFunnel(ctx: PuzzleContext): number[] {
  return ctx.survivors.map((s) => s.length)
}

function shareOf(ctx: PuzzleContext, ids: readonly string[]): number {
  return ids.reduce((sum, id) => sum + pickShare(ctx, id), 0)
}

/** Of the panners still in before filter `k`, the fraction that filter knocked out (0–1). */
export function knockedOutShare(ctx: PuzzleContext, k: number): number {
  const before = shareOf(ctx, ctx.survivors[k] ?? [])
  const after = shareOf(ctx, ctx.survivors[k + 1] ?? [])
  return before > 0 ? (before - after) / before : 0
}

/** Fraction of all panners whose pick survived every filter (0–1). */
export function struckGoldShare(ctx: PuzzleContext): number {
  return shareOf(ctx, ctx.survivors[ctx.survivors.length - 1] ?? [])
}

/** Whole-number percent for display; a non-zero share never rounds to "0". */
export function percent(share: number): string {
  if (share > 0 && share < 0.005) return '<1'
  return String(Math.round(share * 100))
}
