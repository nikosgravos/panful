import { fillReceipt, firstMiss, fitsFirst, matchTyped, type Answer, type PuzzleContext } from '../engine'

export type Typed = { kind: 'empty' } | { kind: 'unknown' } | { kind: 'suggest'; answer: Answer } | { kind: 'exact'; answer: Answer }

/**
 * Reads what the player typed. A close misspelling comes back as a suggestion to confirm,
 * preferring answers that fit the first `fits` filters.
 */
export function readTyped(ctx: PuzzleContext, value: string, fits = 0): Typed {
  if (!value.trim()) return { kind: 'empty' }
  const m = matchTyped(ctx.pool, value, (a) => fitsFirst(ctx, a.id, fits))
  if (!m) return { kind: 'unknown' }
  return m.exact ? { kind: 'exact', answer: m.answer } : { kind: 'suggest', answer: m.answer }
}

export const NOT_IN_POOL = "Not in today's pool. Try another."

/** Why an answer doesn't fit the first `count` filters (the first one it misses). */
export function whyNot(ctx: PuzzleContext, answer: Answer, count: number): string {
  const miss = firstMiss(ctx, answer.id, count)
  return miss >= 0 ? fillReceipt(ctx.puzzle.filters[miss].receipt, answer) : "That answer can't go in the pan."
}

/** "the first filter", "both filters so far", "all 3 filters so far". */
export function filtersSoFar(n: number): string {
  return n === 1 ? 'the first filter' : n === 2 ? 'both filters so far' : `all ${n} filters so far`
}
