// Core data model for SIEVE. Pure types: no React, no DOM.

export type TagScalar = string | number | boolean
export type TagValue = TagScalar | readonly string[]
export type Tags = Readonly<Record<string, TagValue>>

/** One entry in an answer pool. `tags` drive every filter except the Claim Jumper. */
export interface Answer {
  id: string
  name: string
  aliases: readonly string[]
  tags: Tags
}

export type FilterCategory = 'body' | 'where' | 'diet' | 'letters' | 'size' | 'claim'

export type CompareOp = '==' | '!=' | '<' | '<=' | '>' | '>=' | 'includes'

/** A predicate on one tag, e.g. `{ tag: 'legs', op: '==', value: 4 }`. */
export interface TagTest {
  tag: string
  op: CompareOp
  value: TagScalar
}

/** The Claim Jumper: knocks out the most-picked answer that survived every earlier filter. */
export interface ClaimTest {
  op: 'notMostPicked'
}

export type FilterTest = TagTest | ClaimTest

export interface Filter {
  category: FilterCategory
  /** Shown on the assay slip, e.g. "…has four legs". */
  text: string
  /** Short label for the re-pan picker, e.g. "FOUR LEGS". */
  short: string
  /** Shown before the shake: what the filter is about, without the exact cutoff. */
  hint: string
  test: FilterTest
  /** One line explaining a knockout. `{answer}` is the answer's name; `{tag}` is that tag's value. */
  receipt: string
}

export interface Puzzle {
  id: string
  number: number
  prompt: string
  poolId: string
  filters: readonly Filter[]
  /**
   * Mock share of players who picked each answer (answer id → share).
   * Stands in for a backend in the demo. Missing ids count as 0.
   */
  picks: Readonly<Record<string, number>>
}

/** `survived` = through all six filters; the tier then depends on re-pans used. */
export type GameStatus = 'commit' | 'panning' | 'knocked-out' | 'survived'

export type GameEvent =
  | { type: 'reveal'; filterIndex: number; answerId: string; survived: boolean }
  | { type: 'repan'; from: string; to: string; afterReveal: number }

export interface GameState {
  puzzleId: string
  status: GameStatus
  /** The answer currently in the pan. `null` until committed. */
  answerId: string | null
  /** How many filters have been revealed (0–6). */
  revealed: number
  /** Re-pans used so far. Unlimited, but each one lowers the final tier. */
  repans: number
  log: readonly GameEvent[]
}
