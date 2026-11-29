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
  const last = survivors[survivors.length - 1]
  const claimTarget = mostPicked((id) => shares.get(id) ?? 0, last)
  return { puzzle, pool, byId, survivors, claimTarget, finalists: last.filter((id) => id !== claimTarget), shares }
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

const OPS = ['==', '!=', '<', '<=', '>', '>=', 'includes', 'excludes']

/**
 * The order a filter's two sides are shown in before its reveal: `['pass', 'fail']` or
 * `['fail', 'pass']`, mixed per puzzle and filter so the first side isn't always the one that
 * stays in. Stable: the same puzzle always shows the same order.
 */
export function sideOrder(puzzle: Pick<Puzzle, 'id'>, k: number): readonly ['pass', 'fail'] | readonly ['fail', 'pass'] {
  // FNV-1a, then a full avalanche (murmur3's finaliser): without it the lowest bit just
  // alternates with k, and players would learn the pattern.
  let h = 2166136261
  for (const ch of `${puzzle.id}:${k}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 31 === 0 ? (['pass', 'fail'] as const) : (['fail', 'pass'] as const)
}

/**
 * Checks a puzzle against the rules: five filters, each a tag test with a known op, a label,
 * two sides (the half that stays in and the other), slip text and a receipt; picks reference
 * pool answers. Returns a list of problems; empty means valid.
 */
export function validatePuzzle(puzzle: Puzzle, pool: readonly Answer[]): string[] {
  const problems: string[] = []
  const ids = new Set(pool.map((a) => a.id))
  if (ids.size !== pool.length) problems.push('pool has duplicate ids')
  if (puzzle.filters.length !== FILTER_COUNT) problems.push(`expected ${FILTER_COUNT} filters, got ${puzzle.filters.length}`)
  if (puzzle.difficulty !== undefined && !['easy', 'medium', 'hard', 'expert'].includes(puzzle.difficulty)) problems.push(`unknown difficulty "${puzzle.difficulty}"`)
  puzzle.filters.forEach((f, k) => {
    for (const field of ['label', 'text', 'receipt'] as const) {
      if (typeof f[field] !== 'string' || !f[field].trim()) problems.push(`filter ${k + 1}: missing ${field}`)
    }
    for (const side of ['pass', 'fail'] as const) {
      if (typeof f.sides?.[side] !== 'string' || !f.sides[side].trim()) problems.push(`filter ${k + 1}: missing sides.${side}`)
    }
    if (!f.test || typeof f.test.tag !== 'string') problems.push(`filter ${k + 1}: the test needs a tag`)
    else if (!OPS.includes(f.test.op)) problems.push(`filter ${k + 1}: unknown op "${f.test.op}"`)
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
