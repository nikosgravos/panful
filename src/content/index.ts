import { createPuzzleContext, makeAnswer, prepareMatchingGently, validatePuzzle, type Answer, type Difficulty, type Filter, type Puzzle, type PuzzleContext, type Tags } from '../engine'
import { panDate } from './panTime'
import { unpackPool, type SlimPool } from './slim'

// Content layout (Stage 1: everything lives in the repo):
//   pools/<id>.json          answer pools, built from Wikidata by scripts/pools/build.mjs
//   puzzles/YYYY-MM-DD.json  one puzzle per day; the date is the file name
// Puzzles are numbered by date (the earliest is #1). Pools load on demand, one chunk each.

/** An answer list as kept in the repo. (Built for players, it is packed: see slim.ts.) */
export interface PoolFile {
  id: string
  title: string
  rules?: string
  source?: string
  built?: string
  answers: { id: string; name: string; aliases?: string[]; pop?: number; tags: Tags }[]
}

/**
 * A puzzle file: a Puzzle without number or date (they come from the file name). `id` is permanent:
 * saved results are kept under it, so a puzzle can move to another date without taking anyone's
 * score with it.
 */
export interface PuzzleFile {
  id: string
  prompt: string
  poolId: string
  filters: Filter[]
  picks?: Record<string, number>
  popPower?: number
  difficulty?: Difficulty
  vein?: string
}

const puzzleFiles = import.meta.glob<PuzzleFile>('./puzzles/*.json', { eager: true, import: 'default' })
const poolFiles = import.meta.glob<PoolFile | { slim: SlimPool }>('./pools/*.json', { import: 'default' })

/** Every answer list in the repo, used by a puzzle or not. */
export const POOL_IDS: readonly string[] = Object.keys(poolFiles).map((path) => /([^/]+)\.json$/.exec(path)![1]).sort()

const dateOf = (path: string) => /(\d{4}-\d{2}-\d{2})\.json$/.exec(path)?.[1]

/** Every puzzle, oldest first. */
export const PUZZLES: readonly Puzzle[] = Object.entries(puzzleFiles)
  .map(([path, file]) => ({ date: dateOf(path), file }))
  .filter((p): p is { date: string; file: PuzzleFile } => !!p.date)
  .sort((a, b) => a.date.localeCompare(b.date))
  .map(({ date, file }, i) => ({ ...file, id: file.id, number: i + 1, date }))

export { PAN_TIME_ZONE, nextPanAt, panDate } from './panTime'
export { loadScores, mockScoreSource, setScoreSource, type ScoreSource } from './scores'

/** Puzzles that can be played at `ms`: today's (by New York's date) and every earlier one, newest first. */
export function playablePuzzles(ms: number): Puzzle[] {
  const today = panDate(ms)
  return PUZZLES.filter((p) => p.date! <= today).reverse()
}

/** Today's puzzle: the newest one dated today or earlier. */
export function todaysPuzzle(ms: number): Puzzle {
  return playablePuzzles(ms)[0] ?? PUZZLES[0]
}

/** Lets the page draw a frame and answer input. */
const breathe = () => new Promise<void>((done) => setTimeout(done, 0))

const pools = new Map<string, Promise<readonly Answer[]>>()

/** Loads an answer pool (once). Answers stay in file order: most familiar first. */
export function loadPool(id: string): Promise<readonly Answer[]> {
  let p = pools.get(id)
  if (!p) {
    const load = poolFiles[`./pools/${id}.json`]
    if (!load) return Promise.reject(new Error(`Unknown pool "${id}"`))
    p = load().then(async (file) => {
      const specs = 'slim' in file ? unpackPool(file.slim) : file.answers
      const pool: Answer[] = []
      for (let i = 0; i < specs.length; i++) {
        pool.push(makeAnswer(specs[i]))
        if (i % 3000 === 2999) await breathe()
      }
      // Index names for autocorrect now, not on the player's first keystroke, in slices so a big
      // list never holds up the scene.
      await prepareMatchingGently(pool, breathe)
      return pool
    })
    pools.set(id, p)
  }
  return p
}

/** Loads a puzzle's pool and binds them. Throws if the puzzle breaks the rules. */
export async function loadPuzzle(puzzle: Puzzle): Promise<PuzzleContext> {
  const pool = await loadPool(puzzle.poolId)
  // Scheduled puzzles are audited before they ship, so players' browsers skip the check.
  const problems = import.meta.env.DEV ? validatePuzzle(puzzle, pool) : []
  if (problems.length) throw new Error(`Puzzle ${puzzle.id} is invalid:\n- ${problems.join('\n- ')}`)
  return createPuzzleContext(puzzle, pool)
}
