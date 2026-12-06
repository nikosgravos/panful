import { matchTyped, normalize, type Answer, type GameState, type PuzzleContext } from '../engine'

/**
 * - `match`: the answer it counts as, taken without asking (Krillion-style autocorrect).
 *   `corrected` when that answer's name reads differently from what was typed (a typo fixed, an
 *   alias, a name completed), so the screen can show what it will count as before it's submitted.
 */
export type Typed = { kind: 'empty' } | { kind: 'unknown' } | { kind: 'match'; answer: Answer; corrected: boolean }

/** Reads what the player typed. Ties between equally close answers go to ones not panned yet. */
export function readTyped(ctx: PuzzleContext, value: string, game?: Pick<GameState, 'pans'>): Typed {
  if (!value.trim()) return { kind: 'empty' }
  const panned = new Set(game?.pans.map((p) => p.answerId))
  const m = matchTyped(ctx.pool, value, (a) => !panned.has(a.id))
  if (!m) return { kind: 'unknown' }
  return { kind: 'match', answer: m.answer, corrected: normalize(m.answer.name) !== normalize(value) }
}

/** What the prompt asks for: "Name a TV show" → { a: 'a TV show', bare: 'TV show' }. */
export function answerNoun(prompt: string): { a: string; bare: string } {
  const a = prompt.replace(/^name\s+/i, '').replace(/[.?!]$/, '').trim() || 'an answer'
  return { a, bare: a.replace(/^(a|an|the|one)\s+/i, '') }
}
