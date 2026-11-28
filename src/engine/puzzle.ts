import { evaluateTagTest, isClaimTest } from './filters'
import type { Answer, Puzzle } from './types'

export const FILTER_COUNT = 6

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
  /** For each Claim Jumper filter index, the id it knocks out (or `null` if nobody was left). */
  claimTargets: ReadonlyMap<number, string | null>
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
  const claimTargets = new Map<number, string | null>()

  puzzle.filters.forEach((filter, k) => {
    const before = survivors[k]
    if (isClaimTest(filter.test)) {
      const target = mostPicked(puzzle, before)
      claimTargets.set(k, target)
      survivors.push(before.filter((id) => id !== target))
    } else {
      const test = filter.test
      survivors.push(before.filter((id) => evaluateTagTest(byId.get(id)!, test)))
    }
  })

  return { puzzle, pool, byId, survivors, claimTargets }
}

/** Does the answer pass filter `k` on its own? (For the Claim Jumper: is it not the target?) */
export function fitsFilter(ctx: PuzzleContext, answerId: string, k: number): boolean {
  const answer = ctx.byId.get(answerId)
  const filter = ctx.puzzle.filters[k]
  if (!answer || !filter) return false
  if (isClaimTest(filter.test)) return ctx.claimTargets.get(k) !== answerId
  return evaluateTagTest(answer, filter.test)
}

/** Index of the first of the first `count` filters the answer fails, or -1 if it passes them all. */
export function firstMiss(ctx: PuzzleContext, answerId: string, count: number): number {
  for (let k = 0; k < count; k++) if (!fitsFilter(ctx, answerId, k)) return k
  return -1
}

/** Does the answer pass every one of the first `count` filters? */
export function fitsFirst(ctx: PuzzleContext, answerId: string, count: number): boolean {
  for (let k = 0; k < count; k++) if (!fitsFilter(ctx, answerId, k)) return false
  return ctx.byId.has(answerId)
}

const OPS = ['==', '!=', '<', '<=', '>', '>=', 'includes', 'notMostPicked']

/**
 * Checks a puzzle against the brief's rules: six filters, the last (and only the last)
 * is the Claim Jumper, tag tests reference known ops, and picks reference pool answers.
 * Returns a list of problems; empty means valid.
 */
export function validatePuzzle(puzzle: Puzzle, pool: readonly Answer[]): string[] {
  const problems: string[] = []
  const ids = new Set(pool.map((a) => a.id))
  if (ids.size !== pool.length) problems.push('pool has duplicate ids')
  if (puzzle.filters.length !== FILTER_COUNT) problems.push(`expected ${FILTER_COUNT} filters, got ${puzzle.filters.length}`)
  puzzle.filters.forEach((f, k) => {
    if (!f.label?.trim()) problems.push(`filter ${k + 1}: missing label`)
    if (!OPS.includes(f.test.op)) problems.push(`filter ${k + 1}: unknown op "${f.test.op}"`)
    const last = k === puzzle.filters.length - 1
    const claim = isClaimTest(f.test)
    if (last && !claim) problems.push('the last filter must be the Claim Jumper')
    if (!last && claim) problems.push(`filter ${k + 1}: only the last filter can be the Claim Jumper`)
    if (!f.hint?.trim()) problems.push(`filter ${k + 1}: missing hint`)
  })
  for (const [id, share] of Object.entries(puzzle.picks)) {
    if (!ids.has(id)) problems.push(`picks: "${id}" is not in the pool`)
    if (!(share >= 0)) problems.push(`picks: "${id}" has an invalid share`)
  }
  if (totalPicks(puzzle) <= 0) problems.push('picks: distribution is empty')
  return problems
}
