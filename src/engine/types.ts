// Core data model for SIEVE. Pure types: no React, no DOM.

export type TagScalar = string | number | boolean
export type TagValue = TagScalar | readonly string[]
export type Tags = Readonly<Record<string, TagValue>>

/** One entry in an answer pool. `tags` drive every filter. */
export interface Answer {
  id: string
  name: string
  aliases: readonly string[]
  /**
   * Familiarity: how well known the answer is (e.g. the number of Wikipedia language editions
   * covering it). Drives the mock picks when a puzzle doesn't list them.
   */
  pop?: number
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
  /**
   * `'fails'`: an answer without this tag rightly doesn't fit (e.g. living painters have no death
   * year, so they can't have "died before 1900"). The audit then doesn't flag missing data here.
   */
  ifMissing?: 'fails'
  /** The receipt for an answer that has no value for this filter's tag, e.g. "{answer} is still alive." */
  missingReceipt?: string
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
  /** The day it's played (YYYY-MM-DD, local time). */
  date?: string
  /**
   * Mock share of players who pick each answer (answer id → share). Stands in for real player
   * data. When absent, picks come from each answer's `pop` raised to `popPower`.
   */
  picks?: Readonly<Record<string, number>>
  /** How steeply picks favour familiar answers when derived from `pop` (default 3). */
  popPower?: number
}

/**
 * - `commit`: nothing in the pan yet.
 * - `panning`: between shakes; hold or re-pan before the next filter.
 * - `salvage`: the last filter missed; type an answer that fits every filter so far to stay in.
 * - `claim`: all five passed; keep or switch the claim (no timer), then the Claim Jumper strikes.
 * - `done`: see `GameState.end`.
 */
export type GameStatus = 'commit' | 'panning' | 'salvage' | 'claim' | 'done'

/** How a finished pan ended: a failed salvage, or the Claim Jumper missing or taking the claim. */
export type GameEnd = 'busted' | 'held' | 'jumped'

/** Every event carries the gold it earned (or lost), so totals and breakdowns come from the log. */
export type GameEvent =
  | { type: 'reveal'; filterIndex: number; answerId: string; survived: boolean; gold: number }
  | { type: 'repan'; from: string; to: string; afterReveal: number; gold: number }
  /** `to` is `null` when the player ran out of time. */
  | { type: 'salvage'; filterIndex: number; from: string; to: string | null; ok: boolean; gold: number }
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
