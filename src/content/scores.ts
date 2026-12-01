import type { Difficulty, Puzzle, ScoreDistribution } from '../engine'

// Where the result screen's score curve comes from. Today: set mock values per difficulty, since
// plays aren't recorded yet. In production (docs/production.md, step 4) swap the source for one that
// asks the API for the day's real scores, e.g.
//
//   setScoreSource(async (p) => distributionOf(await (await fetch(`/api/pan/${p.id}/scores`)).json()))
//
// or has the server send { mean, sd, players } directly. Nothing else changes.

/** Gives the score curve for a puzzle. May be async (a network call). */
export type ScoreSource = (puzzle: Puzzle) => ScoreDistribution | Promise<ScoreDistribution>

/**
 * Stand-in values: the mean and spread of scores out of 2,500 at each difficulty, chosen to match
 * how the audit's targets play out (harder pans bust earlier, and fewer dodge the Claim Jumper).
 */
export const MOCK_SCORES: Readonly<Record<Difficulty, { mean: number; sd: number }>> = {
  easy: { mean: 1450, sd: 560 },
  medium: { mean: 1150, sd: 580 },
  hard: { mean: 900, sd: 560 },
  expert: { mean: 700, sd: 520 },
}

/** Per-puzzle mock values, by puzzle id, when a pan should differ from its difficulty's. */
export const MOCK_OVERRIDES: Readonly<Record<string, { mean: number; sd: number }>> = {}

export const mockScoreSource: ScoreSource = (puzzle) => ({ ...(MOCK_OVERRIDES[puzzle.id] ?? MOCK_SCORES[puzzle.difficulty ?? 'medium']), players: 1000, source: 'mock' })

let source: ScoreSource = mockScoreSource

/** Replaces where score curves come from (e.g. the live API in production). */
export function setScoreSource(next: ScoreSource): void {
  source = next
}

/** The score curve for a puzzle, from the current source. */
export async function loadScores(puzzle: Puzzle): Promise<ScoreDistribution> {
  return source(puzzle)
}
