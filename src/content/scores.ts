import { typicalDay, type Day, type ScoreDistribution } from '../engine'

// Where the result screen's score curve comes from. Today: a typical day's bell curve, since plays
// aren't recorded yet. In production (docs/production.md, step 4) swap the source for one that
// asks the API for the day's real scores, e.g.
//
//   setScoreSource(async (day) => distributionOf(await (await fetch(`/api/day/${day.id}/scores`)).json()))
//
// or has the server send { bins, mean, players } directly. Nothing else changes.

/** Gives the score curve for a day. May be async (a network call). */
export type ScoreSource = (day: Day) => ScoreDistribution | Promise<ScoreDistribution>

/** A number from a day's id, so its estimated curve is always the same. */
function seedOf(id: string): number {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h
}

/** A typical day at its rounds' difficulties: a normal distribution (see typicalDay). */
export const mockScoreSource: ScoreSource = (day) => typicalDay(day.rounds.map((r) => r.difficulty ?? 'medium'), seedOf(day.id))

let source: ScoreSource = mockScoreSource

/** Replaces where score curves come from (e.g. the live API in production). */
export function setScoreSource(next: ScoreSource): void {
  source = next
}

/** The score curve for a day, from the current source. */
export async function loadScores(day: Day): Promise<ScoreDistribution> {
  return source(day)
}
