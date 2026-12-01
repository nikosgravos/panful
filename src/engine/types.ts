// Core data model for PANFUL. Pure types: no React, no DOM.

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

/** `includes` / `excludes`: a list tag contains / doesn't contain the value. */
export type CompareOp = '==' | '!=' | '<' | '<=' | '>' | '>=' | 'includes' | 'excludes'

/** A predicate on one tag, e.g. `{ tag: 'legs', op: '==', value: 4 }`. */
export interface TagTest {
  tag: string
  op: CompareOp
  value: TagScalar
}

/**
 * The two halves a filter splits the answers into, both shown before it's revealed (in an order
 * that doesn't give away which one stays in). The player doesn't know which half stays in the pan.
 */
export interface FilterSides {
  /** The half that stays in, e.g. "Ran 3 seasons or fewer". */
  pass: string
  /** The other half, e.g. "Ran more than 3 seasons". */
  fail: string
}

export interface Filter {
  /** Free-text name for the filter, e.g. "Seasons". Shown before the shake with its two sides. */
  label: string
  /** Shown on the assay slip once revealed, e.g. "…has four legs". */
  text: string
  /** The cutoff, shown before the shake as a choice between two halves. */
  sides: FilterSides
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
 * How hard a puzzle is meant to be. It sets the audit's targets (how many players strike gold, how
 * gently the filters cut) and is shown to players. See DIFFICULTY in audit.ts.
 */
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'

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
  /** The day it's played (YYYY-MM-DD, New York's date: pans change at midnight New York time). */
  date?: string
  /**
   * Mock share of players who pick each answer (answer id → share). Stands in for real player
   * data. When absent, picks come from each answer's `pop` raised to `popPower`.
   */
  picks?: Readonly<Record<string, number>>
  /** How steeply picks favour familiar answers when derived from `pop` (default 3). */
  popPower?: number
  /** The intended difficulty (default 'medium'). */
  difficulty?: Difficulty
  /**
   * The vein: a short name for what the gold answers have in common ("Solo hits sung only by
   * women"), revealed after the pan. It's the "aha" that makes the ending feel designed.
   */
  vein?: string
}

/**
 * - `commit`: nothing in the pan yet.
 * - `panning`: between shakes; keep the answer or switch it (free) before the next filter.
 * - `salvage`: the last filter missed; name an answer on the side that stayed in (that fits every
 *   filter so far) for half pay, or leave with the gold so far.
 * - `claim`: all five passed; challenge the Claim Jumper (keep or switch the claim) or walk away.
 * - `done`: see `GameState.end`.
 */
export type GameStatus = 'commit' | 'panning' | 'salvage' | 'claim' | 'done'

/**
 * How a finished pan ended: `busted` (a miss not rescued, or the player left), `held` or `jumped`
 * (the Claim Jumper missed or took the claim), or `walked` (walked away instead of challenging him).
 */
export type GameEnd = 'busted' | 'held' | 'jumped' | 'walked'

/** Every event carries the gold it earned (or lost), so totals and breakdowns come from the log. */
export type GameEvent =
  /** `pace`: the share of pay the answer earned on the pay clock (1 = full, or PACE.late when slow). */
  | { type: 'reveal'; filterIndex: number; answerId: string; survived: boolean; pace: number; gold: number }
  /** A free switch before a filter. */
  | { type: 'repan'; from: string; to: string; afterReveal: number; gold: number }
  /** A rescue after a miss. `to` is `null` when the player chose to leave instead. */
  | { type: 'salvage'; filterIndex: number; from: string; to: string | null; ok: boolean; pace: number; gold: number }
  | { type: 'claim'; from: string; answerId: string; target: string | null; jumped: boolean; gold: number }
  /** Walked away from the Claim Jumper with the gold so far. */
  | { type: 'walk'; answerId: string; target: string | null; gold: number }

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
