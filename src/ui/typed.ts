import { firstMiss, normalize, receiptFor, fitsFirst, matchTyped, type Answer, type PuzzleContext } from '../engine'

export type Typed = { kind: 'empty' } | { kind: 'unknown' } | { kind: 'suggest'; answer: Answer } | { kind: 'exact'; answer: Answer }

/**
 * Reads what the player typed. A close misspelling comes back as a suggestion to confirm,
 * preferring answers that fit the first `fits` filters. Filter `fits` is the one whose hint is
 * on screen: typing an answer to that hint ("animated", "4") is never "corrected" into some
 * answer that happens to look similar; it comes back unknown, and `notInPool` explains.
 */
export function readTyped(ctx: PuzzleContext, value: string, fits = 0): Typed {
  if (!value.trim()) return { kind: 'empty' }
  const m = matchTyped(ctx.pool, value, (a) => fitsFirst(ctx, a.id, fits))
  if (!m) return { kind: 'unknown' }
  if (m.exact) return { kind: 'exact', answer: m.answer }
  return answersHint(ctx, value, fits) ? { kind: 'unknown' } : { kind: 'suggest', answer: m.answer }
}

/** What the prompt asks for: "Name a TV show" → { a: 'a TV show', bare: 'TV show' }. */
export function answerNoun(prompt: string): { a: string; bare: string } {
  const a = prompt.replace(/^name\s+/i, '').replace(/[.?!]$/, '').trim() || 'an answer'
  return { a, bare: a.replace(/^(a|an|the|one)\s+/i, '') }
}

/**
 * Whether the typed text looks like an answer to a filter's hint rather than to the prompt: a
 * number ("4" for "How many seasons?") or words from the hint ("live action" for "Animated or
 * live action?").
 */
export function answersHint(ctx: PuzzleContext, value: string, filterIndex?: number): boolean {
  if (/^[\d\s.,+-]+$/.test(value.trim())) return true
  const filter = filterIndex === undefined ? undefined : ctx.puzzle.filters[filterIndex]
  const typed = normalize(value)
  return !!filter && !!typed && ` ${normalize(`${filter.hint} ${filter.label}`)} `.includes(` ${typed} `)
}

/** Why a typed answer wasn't recognised, given the filter whose hint is on screen. */
export function notInPool(ctx: PuzzleContext, value: string, nextFilter?: number): string {
  const { a } = answerNoun(ctx.puzzle.prompt)
  if (answersHint(ctx, value, nextFilter)) return `Type ${a}. The hint isn't a question to answer: it tells you what the next filter checks.`
  return `“${value.trim()}” isn't ${a} in today's pool. Try another.`
}

/** Why an answer doesn't fit the first `count` filters (the first one it misses). */
export function whyNot(ctx: PuzzleContext, answer: Answer, count: number): string {
  const miss = firstMiss(ctx, answer.id, count)
  return miss >= 0 ? receiptFor(ctx.puzzle.filters[miss], answer) : "That answer can't go in the pan."
}

/** "the first filter", "both filters so far", "all 3 filters so far". */
export function filtersSoFar(n: number): string {
  return n === 1 ? 'the first filter' : n === 2 ? 'both filters so far' : `all ${n} filters so far`
}
