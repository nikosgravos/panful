// Core data model for SIEVE. Pure types: no React, no DOM.

export type TagScalar = string | number | boolean
export type TagValue = TagScalar | readonly string[]
export type Tags = Readonly<Record<string, TagValue>>

/** One entry in an answer pool. `tags` drive every filter. */
export interface Answer {
  id: string
  name: string
  aliases: readonly string[]
  tags: Tags
}

export type CompareOp = '==' | '!=' | '<' | '<=' | '>' | '>=' | 'includes'

/** A predicate on one tag, e.g. `{ tag: 'legs', op: '==', value: 4 }`. */
export interface TagTest {
  tag: string
  op: CompareOp
  value: TagScalar
}

export interface Filter {
  /** Free-text name for the filter, e.g. "Diet". Shown before the shake with the hint. */
  label: string
  /** Shown on the assay slip once revealed, e.g. "…has four legs". */
  text: string
  /** Shown before the shake: what the filter is about, without the exact cutoff. */
  hint: string
  test: TagTest
  /** One line explaining a miss. `{answer}` is the answer's name; `{tag}` is that tag's value. */
  receipt: string
}

/**
 * A daily puzzle: five filters, then the Claim Jumper, which is not a filter but its own final
 * phase. He takes the most-picked answer that fits all five filters.
 */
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

/**
 * - `commit`: nothing in the pan yet.
 * - `panning`: between shakes; hold or re-pan before the next filter.
 * - `rescue`: the last filter missed; one chance to type an answer that fits every filter so far.
 * - `claim`: all five passed; keep or switch the claim (no timer), then the Claim Jumper strikes.
 * - `done`: see `GameState.end`.
 */
export type GameStatus = 'commit' | 'panning' | 'rescue' | 'claim' | 'done'

/** How a finished pan ended: a failed rescue, or the Claim Jumper missing or taking the claim. */
export type GameEnd = 'busted' | 'held' | 'jumped'

/** Every event carries the gold it earned (or cost), so totals and breakdowns come from the log. */
export type GameEvent =
  | { type: 'reveal'; filterIndex: number; answerId: string; survived: boolean; gold: number }
  | { type: 'repan'; from: string; to: string; afterReveal: number; gold: number }
  /** `to` is `null` when the player gave up or ran out of time. */
  | { type: 'rescue'; filterIndex: number; from: string; to: string | null; ok: boolean; gold: number }
  | { type: 'claim'; from: string; answerId: string; target: string | null; jumped: boolean; gold: number }

export interface GameState {
  puzzleId: string
  status: GameStatus
  /** Set once `status` is `done`. */
  end: GameEnd | null
  /** The answer currently in the pan. `null` until committed. */
  answerId: string | null
  /** How many filters have been revealed (0–5). */
  revealed: number
  /** Gold so far: the sum of every event's `gold`. */
  gold: number
  repans: number
  log: readonly GameEvent[]
}
