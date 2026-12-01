import { firstMiss, normalize, receiptFor, fitsFirst, matchTyped, type Answer, type PuzzleContext } from '../engine'

/**
 * - `match`: the answer it counts as, taken without asking (Krillion-style autocorrect).
 *   `corrected` when that answer's name reads differently from what was typed (a typo fixed, an
 *   alias, a name completed), so the screen can show what it will count as before it's submitted.
 */
export type Typed = { kind: 'empty' } | { kind: 'unknown' } | { kind: 'match'; answer: Answer; corrected: boolean }

/**
 * Reads what the player typed. Ties between equally close answers go to ones that fit the first
 * `fits` filters (the moves that are open). `hintFilter` is the filter whose two sides are on
 * screen (default `fits`): typing one of those sides ("animated", "4") is never corrected into an
 * answer that happens to look similar; it comes back unknown, and `notInPool` explains.
 */
export function readTyped(ctx: PuzzleContext, value: string, fits = 0, hintFilter = fits): Typed {
  if (!value.trim()) return { kind: 'empty' }
  const m = matchTyped(ctx.pool, value, (a) => fitsFirst(ctx, a.id, fits))
  if (!m) return { kind: 'unknown' }
  if (!m.exact && answersHint(ctx, value, hintFilter)) return { kind: 'unknown' }
  return { kind: 'match', answer: m.answer, corrected: normalize(m.answer.name) !== normalize(value) }
}

/** What the prompt asks for: "Name a TV show" → { a: 'a TV show', bare: 'TV show' }. */
export function answerNoun(prompt: string): { a: string; bare: string } {
  const a = prompt.replace(/^name\s+/i, '').replace(/[.?!]$/, '').trim() || 'an answer'
  return { a, bare: a.replace(/^(a|an|the|one)\s+/i, '') }
}

/**
 * Whether the typed text looks like a pick between the next filter's two sides rather than an
 * answer to the prompt: a number ("3" for "Ran 3 seasons or fewer") or words from a side
 * ("live action", "animated").
 */
export function answersHint(ctx: PuzzleContext, value: string, filterIndex?: number): boolean {
  if (/^[\d\s.,+-]+$/.test(value.trim())) return true
  const filter = filterIndex === undefined ? undefined : ctx.puzzle.filters[filterIndex]
  const typed = normalize(value)
  return !!filter && !!typed && ` ${normalize(`${filter.sides.pass} ${filter.sides.fail} ${filter.label}`)} `.includes(` ${typed} `)
}

/** Why a typed answer wasn't recognised, given the filter whose two sides are on screen. */
export function notInPool(ctx: PuzzleContext, value: string, nextFilter?: number): string {
  const { a } = answerNoun(ctx.puzzle.prompt)
  if (answersHint(ctx, value, nextFilter)) return `Type ${a}. You don't pick a side: your answer's own facts decide which side it's on.`
  return `“${value.trim()}” isn't ${a} in today's pool. Try another.`
}

/** Why an answer doesn't fit the first `count` filters (the first one it misses). */
export function whyNot(ctx: PuzzleContext, answer: Answer, count: number): string {
  const miss = firstMiss(ctx, answer.id, count)
  return miss >= 0 ? receiptFor(ctx.puzzle.filters[miss], answer) : "That answer can't go in the pan."
}
