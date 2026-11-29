import { evaluateTagTest } from './filters'
import type { Answer, Puzzle } from './types'

/** Every puzzle has five filters. The Claim Jumper comes after them and is not a filter. */
export const FILTER_COUNT = 5

/**
 * A puzzle bound to its answer pool, with survivors precomputed.
 * Everything the game rules and stats need comes from here.
 */
export interface PuzzleContext {
  puzzle: Puzzle
  pool: readonly Answer[]
  byId: ReadonlyMap<string, Answer>
  /** `survivors[k]` = ids still in after the first k filters (`survivors[0]` is the whole pool). */
  survivors: readonly (readonly string[])[]
  /** The answer the Claim Jumper takes: the most-picked one that fits all five filters. */
  claimTarget: string | null
  /** Answers that fit all five filters and are not the Claim Jumper's target. */
  finalists: readonly string[]
}

/** Share of players who picked an answer, normalized so the distribution sums to 1. */
export function pickShare(ctx: PuzzleContext, id: string): number {
  const total = totalPicks(ctx.puzzle)
  return total > 0 ? (ctx.puzzle.picks[id] ?? 0) / total : 0
}

function totalPicks(puzzle: Puzzle): number {
  return Object.values(puzzle.picks).reduce((s, v) => s + v, 0)
}

/**
 * The most-picked id among `candidates`. Ties go to the earlier candidate (pool order),
 * so the result is deterministic. Returns `null` for an empty list.
 */
export function mostPicked(puzzle: Puzzle, candidates: readonly string[]): string | null {
  let best: string | null = null
  let bestShare = -1
  for (const id of candidates) {
    const share = puzzle.picks[id] ?? 0
    if (share > bestShare) {
      best = id
      bestShare = share
    }
  }
  return best
}

export function createPuzzleContext(puzzle: Puzzle, pool: readonly Answer[]): PuzzleContext {
  const byId = new Map(pool.map((a) => [a.id, a]))
  const survivors: string[][] = [pool.map((a) => a.id)]
  puzzle.filters.forEach((filter, k) => {
    survivors.push(survivors[k].filter((id) => evaluateTagTest(byId.get(id)!, filter.test)))
  })
  const last = survivors[survivors.length - 1]
  const claimTarget = mostPicked(puzzle, last)
  return { puzzle, pool, byId, survivors, claimTarget, finalists: last.filter((id) => id !== claimTarget) }
}

/** Does the answer pass filter `k`? */
export function fitsFilter(ctx: PuzzleContext, answerId: string, k: number): boolean {
  const answer = ctx.byId.get(answerId)
  const filter = ctx.puzzle.filters[k]
  return !!answer && !!filter && evaluateTagTest(answer, filter.test)
}

/** Index of the first of the first `count` filters the answer fails, or -1 if it passes them all. */
export function firstMiss(ctx: PuzzleContext, answerId: string, count: number): number {
  for (let k = 0; k < count; k++) if (!fitsFilter(ctx, answerId, k)) return k
  return -1
}

/** Does the answer pass every one of the first `count` filters? */
export function fitsFirst(ctx: PuzzleContext, answerId: string, count: number): boolean {
  return ctx.byId.has(answerId) && firstMiss(ctx, answerId, count) === -1
}

const OPS = ['==', '!=', '<', '<=', '>', '>=', 'includes']

/**
 * Checks a puzzle against the rules: five filters, each a tag test with a known op, a label,
 * a hint, slip text and a receipt; picks reference pool answers.
 * Returns a list of problems; empty means valid.
 */
export function validatePuzzle(puzzle: Puzzle, pool: readonly Answer[]): string[] {
  const problems: string[] = []
  const ids = new Set(pool.map((a) => a.id))
  if (ids.size !== pool.length) problems.push('pool has duplicate ids')
  if (puzzle.filters.length !== FILTER_COUNT) problems.push(`expected ${FILTER_COUNT} filters, got ${puzzle.filters.length}`)
  puzzle.filters.forEach((f, k) => {
    for (const field of ['label', 'text', 'hint', 'receipt'] as const) {
      if (typeof f[field] !== 'string' || !f[field].trim()) problems.push(`filter ${k + 1}: missing ${field}`)
    }
    if (!f.test || typeof f.test.tag !== 'string') problems.push(`filter ${k + 1}: the test needs a tag`)
    else if (!OPS.includes(f.test.op)) problems.push(`filter ${k + 1}: unknown op "${f.test.op}"`)
  })
  for (const [id, share] of Object.entries(puzzle.picks)) {
    if (!ids.has(id)) problems.push(`picks: "${id}" is not in the pool`)
    if (!(share >= 0)) problems.push(`picks: "${id}" has an invalid share`)
  }
  if (totalPicks(puzzle) <= 0) problems.push('picks: distribution is empty')
  return problems
}
