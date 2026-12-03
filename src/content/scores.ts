import { distributionOf, simulateScores, type Puzzle, type ScoreDistribution } from '../engine'

// Where the result screen's score curve comes from. Today: simulated panners, since plays
// aren't recorded yet. In production (docs/production.md, step 4) swap the source for one that
// asks the API for the day's real scores, e.g.
//
//   setScoreSource(async (p) => distributionOf(await (await fetch(`/api/pan/${p.id}/scores`)).json()))
//
// or has the server send { bins, mean, players } directly. Nothing else changes.

/** Gives the score curve for a puzzle. May be async (a network call). */
export type ScoreSource = (puzzle: Puzzle) => ScoreDistribution | Promise<ScoreDistribution>

/** A number from a puzzle's id, so its simulated day is always the same. */
function seedOf(id: string): number {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h
}

/** Simulated panners, playing by the real rules at the puzzle's difficulty (see simulateScores). */
export const mockScoreSource: ScoreSource = (puzzle) => distributionOf(simulateScores(puzzle.difficulty ?? 'medium', seedOf(puzzle.id)), 'mock')

let source: ScoreSource = mockScoreSource

/** Replaces where score curves come from (e.g. the live API in production). */
export function setScoreSource(next: ScoreSource): void {
  source = next
}

/** The score curve for a puzzle, from the current source. */
export async function loadScores(puzzle: Puzzle): Promise<ScoreDistribution> {
  return source(puzzle)
}
