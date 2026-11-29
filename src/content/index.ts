import { createPuzzleContext, makeAnswer, validatePuzzle, type Answer, type Difficulty, type Filter, type Puzzle, type PuzzleContext, type Tags } from '../engine'

// Content layout (Stage 1: everything lives in the repo):
//   pools/<id>.json          answer pools, built from Wikidata by scripts/pools/build.mjs
//   puzzles/YYYY-MM-DD.json  one puzzle per day; the date is the file name
// Puzzles are numbered by date (the earliest is #1). Pools load on demand, one chunk each.

export interface PoolFile {
  id: string
  title: string
  rules?: string
  source?: string
  built?: string
  answers: { id: string; name: string; aliases?: string[]; pop?: number; tags: Tags }[]
}

/** A puzzle file: a Puzzle without id, number or date (they come from the file name). */
export interface PuzzleFile {
  prompt: string
  poolId: string
  filters: Filter[]
  picks?: Record<string, number>
  popPower?: number
  difficulty?: Difficulty
}

const puzzleFiles = import.meta.glob<PuzzleFile>('./puzzles/*.json', { eager: true, import: 'default' })
const poolFiles = import.meta.glob<PoolFile>('./pools/*.json', { import: 'default' })

const dateOf = (path: string) => /(\d{4}-\d{2}-\d{2})\.json$/.exec(path)?.[1]

/** Every puzzle, oldest first. */
export const PUZZLES: readonly Puzzle[] = Object.entries(puzzleFiles)
  .map(([path, file]) => ({ date: dateOf(path), file }))
  .filter((p): p is { date: string; file: PuzzleFile } => !!p.date)
  .sort((a, b) => a.date.localeCompare(b.date))
  .map(({ date, file }, i) => ({ ...file, id: `pan-${date}`, number: i + 1, date }))

/** The local calendar date, YYYY-MM-DD. Everyone plays the puzzle for their own local day. */
export function localDate(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Puzzles that can be played on this date: today's and every earlier one, newest first. */
export function playablePuzzles(ms: number): Puzzle[] {
  const today = localDate(ms)
  return PUZZLES.filter((p) => p.date! <= today).reverse()
}

/** Today's puzzle: the newest one dated today or earlier. */
export function todaysPuzzle(ms: number): Puzzle {
  return playablePuzzles(ms)[0] ?? PUZZLES[0]
}

const pools = new Map<string, Promise<readonly Answer[]>>()

/** Loads an answer pool (once). Answers stay in file order: most familiar first. */
export function loadPool(id: string): Promise<readonly Answer[]> {
  let p = pools.get(id)
  if (!p) {
    const load = poolFiles[`./pools/${id}.json`]
    if (!load) return Promise.reject(new Error(`Unknown pool "${id}"`))
    p = load().then((file) => file.answers.map((a) => makeAnswer(a)))
    pools.set(id, p)
  }
  return p
}

/** Loads a puzzle's pool and binds them. Throws if the puzzle breaks the rules. */
export async function loadPuzzle(puzzle: Puzzle): Promise<PuzzleContext> {
  const pool = await loadPool(puzzle.poolId)
  const problems = validatePuzzle(puzzle, pool)
  if (problems.length) throw new Error(`Puzzle ${puzzle.id} is invalid:\n- ${problems.join('\n- ')}`)
  return createPuzzleContext(puzzle, pool)
}
