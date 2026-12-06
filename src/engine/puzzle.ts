import { evaluateTagTest } from './filters'
import type { Answer, Puzzle } from './types'

/** Every puzzle has five sieves. */
export const FILTER_COUNT = 5

/**
 * A puzzle bound to its answer pool, with survivors precomputed.
 * Everything the game rules and stats need comes from here.
 */
export interface PuzzleContext {
  puzzle: Puzzle
  pool: readonly Answer[]
  byId: ReadonlyMap<string, Answer>
  /** `survivors[k]` = ids through the first k sieves (`survivors[0]` is the whole pool). */
  survivors: readonly (readonly string[])[]
  /** The gold vein: every answer that passes all five sieves. */
  vein: readonly string[]
  /** Share of players who pick each answer (sums to 1). Missing ids are 0. */
  shares: ReadonlyMap<string, number>
}

/** Default steepness of picks derived from familiarity: weight = pop ^ DEFAULT_POP_POWER. */
export const DEFAULT_POP_POWER = 3

/**
 * Raw pick weights: the puzzle's own `picks` if it lists them, otherwise each answer's
 * familiarity (`pop`) raised to `popPower`, so the best-known answers dominate as in real play.
 */
export function pickWeights(puzzle: Puzzle, pool: readonly Answer[]): Map<string, number> {
  if (puzzle.picks) return new Map(Object.entries(puzzle.picks))
  const power = puzzle.popPower ?? DEFAULT_POP_POWER
  return new Map(pool.map((a) => [a.id, (a.pop ?? 0) ** power]))
}

/** Share of players who pick an answer (the distribution sums to 1). */
export function pickShare(ctx: PuzzleContext, id: string): number {
  return ctx.shares.get(id) ?? 0
}

/**
 * The most-picked id among `candidates`. Ties go to the earlier candidate (pool order),
 * so the result is deterministic. Returns `null` for an empty list.
 */
export function mostPicked(share: (id: string) => number, candidates: readonly string[]): string | null {
  let best: string | null = null
  let bestShare = -1
  for (const id of candidates) {
    const v = share(id)
    if (v > bestShare) {
      best = id
      bestShare = v
    }
  }
  return best
}

export function createPuzzleContext(puzzle: Puzzle, pool: readonly Answer[]): PuzzleContext {
  const byId = new Map(pool.map((a) => [a.id, a]))
  const weights = pickWeights(puzzle, pool)
  const total = [...weights.values()].reduce((s, v) => s + v, 0)
  const shares = new Map([...weights].map(([id, w]) => [id, total > 0 ? w / total : 0]))
  const survivors: string[][] = [pool.map((a) => a.id)]
  puzzle.filters.forEach((filter, k) => {
    survivors.push(survivors[k].filter((id) => evaluateTagTest(byId.get(id)!, filter.test)))
  })
  return { puzzle, pool, byId, survivors, vein: survivors[survivors.length - 1], shares }
}

/** Does the answer pass sieve `k`? */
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

/** Does the answer pass every one of the first `count` sieves? */
export function fitsFirst(ctx: PuzzleContext, answerId: string, count: number): boolean {
  return ctx.byId.has(answerId) && firstMiss(ctx, answerId, count) === -1
}

/** How many sieves the answer washes through before one catches it (5 = the vein). */
export function sievesPassed(ctx: PuzzleContext, answerId: string): number {
  if (!ctx.byId.has(answerId)) return 0
  const miss = firstMiss(ctx, answerId, ctx.puzzle.filters.length)
  return miss === -1 ? ctx.puzzle.filters.length : miss
}

const OPS = ['==', '!=', '<', '<=', '>', '>=', 'includes', 'excludes']

/**
 * Checks a puzzle against the rules: five sieves, each a tag test with a known op and a rule to
 * show; picks reference pool answers. Returns a list of problems; empty means valid.
 */
export function validatePuzzle(puzzle: Puzzle, pool: readonly Answer[]): string[] {
  const problems: string[] = []
  const ids = new Set(pool.map((a) => a.id))
  if (ids.size !== pool.length) problems.push('pool has duplicate ids')
  if (puzzle.filters.length !== FILTER_COUNT) problems.push(`expected ${FILTER_COUNT} sieves, got ${puzzle.filters.length}`)
  if (puzzle.difficulty !== undefined && !['easy', 'medium', 'hard'].includes(puzzle.difficulty)) problems.push(`unknown difficulty "${puzzle.difficulty}"`)
  puzzle.filters.forEach((f, k) => {
    if (typeof f.rule !== 'string' || !f.rule.trim()) problems.push(`sieve ${k + 1}: missing rule`)
    if (!f.test || typeof f.test.tag !== 'string') problems.push(`sieve ${k + 1}: the test needs a tag`)
    else if (!OPS.includes(f.test.op)) problems.push(`sieve ${k + 1}: unknown op "${f.test.op}"`)
  })
  if (puzzle.picks) {
    for (const [id, share] of Object.entries(puzzle.picks)) {
      if (!ids.has(id)) problems.push(`picks: "${id}" is not in the pool`)
      if (!(share >= 0)) problems.push(`picks: "${id}" has an invalid share`)
    }
  }
  if (![...pickWeights(puzzle, pool).values()].some((w) => w > 0)) problems.push('picks: distribution is empty (list picks, or give answers a pop)')
  return problems
}
