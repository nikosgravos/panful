// Core data model for PANFUL. Pure types: no React, no DOM.

export type TagScalar = string | number | boolean
export type TagValue = TagScalar | readonly string[]
export type Tags = Readonly<Record<string, TagValue>>

/** One entry in an answer pool. `tags` drive every sieve. */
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
 * One sieve in the sluice: a hidden rule, covered in mud until an answer reaches it. Then it shows
 * its rule, and the answer either passes through or is caught.
 */
export interface Filter {
  /** What the sieve lets through, in a few plain words: "Female", "Released before 2000". */
  rule: string
  test: TagTest
  /**
   * `'fails'`: an answer without this tag rightly doesn't fit (living painters have no death year,
   * so they didn't "die before 1900"). The audit then doesn't flag the missing data.
   */
  ifMissing?: 'fails'
}

/** Another name for a filter, as the game shows it. */
export type Sieve = Filter

/**
 * How hard a puzzle is meant to be. It sets the audit's targets (how big the vein is, how many
 * famous answers reach it). See DIFFICULTY in audit.ts.
 */
export type Difficulty = 'easy' | 'medium' | 'hard'

/** The area a round belongs to. A day's five rounds come from five different areas. */
export type Area = 'food' | 'home' | 'nature' | 'world' | 'sport' | 'music' | 'screen' | 'games' | 'culture'

/**
 * One round of a day: a prompt and five sieves, broad first and sharp last. The answers that pass
 * all five are the gold vein.
 */
export interface Puzzle {
  id: string
  /** The day's number (the earliest day is #1). */
  number: number
  /** Which of the day's rounds it is (1–5). */
  round?: number
  area?: Area
  prompt: string
  poolId: string
  /** The five sieves, top to bottom. */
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
  /** A short name for what the vein's answers have in common ("Spiders with two-word names"). */
  vein?: string
}

/**
 * One answer washed down the sluice. `passed`: how many sieves it got through (5 = the vein).
 * A pan whose time ran out before anything was panned is `timedOut`: no answer (`answerId` is
 * empty), nothing passed and nothing shown. It ends the round.
 */
export interface Pan {
  answerId: string
  passed: number
  timedOut?: true
}

/** How a finished round ended: `struck` the vein, or `dry` (six pans and no vein). */
export type GameEnd = 'struck' | 'dry'

export interface GameState {
  puzzleId: string
  status: 'panning' | 'done'
  /** Set once `status` is `done`. */
  end: GameEnd | null
  /** Every answer so far, in order. */
  pans: readonly Pan[]
  /** Set once the round is done. */
  gold: number
}

/** A day: five rounds from five different areas, easiest first, played in order. */
export interface Day {
  /** Its date (YYYY-MM-DD): saved results are kept under it. */
  id: string
  number: number
  date: string
  rounds: readonly Puzzle[]
}
