import { createPuzzleContext, validatePuzzle, type Answer, type Puzzle, type PuzzleContext } from '../engine'
import { ANIMAL_POOL } from './animals'
import puzzlesJson from './puzzles.json'

export const POOLS: Readonly<Record<string, readonly Answer[]>> = {
  animals: ANIMAL_POOL,
}

// JSON can't carry literal types; validatePuzzle checks the shape at load time.
export const PUZZLES = puzzlesJson as unknown as readonly Puzzle[]

export function loadPuzzle(puzzle: Puzzle): PuzzleContext {
  const pool = POOLS[puzzle.poolId]
  if (!pool) throw new Error(`Puzzle ${puzzle.id}: unknown pool "${puzzle.poolId}"`)
  const problems = validatePuzzle(puzzle, pool)
  if (problems.length) throw new Error(`Puzzle ${puzzle.id} is invalid:\n- ${problems.join('\n- ')}`)
  return createPuzzleContext(puzzle, pool)
}

/** The demo has one daily puzzle. */
export const TODAY: PuzzleContext = loadPuzzle(PUZZLES[0])
