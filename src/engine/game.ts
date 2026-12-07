import { FILTER_COUNT, sievesPassed, type PuzzleContext } from './puzzle'
import type { Answer, Area, GameEnd, GameState, Pan } from './types'

// The Muddy Sluice, as pure state transitions. A day is five rounds; each round is:
//
//   startGame → panAnswer ×(up to 6) ─┬─ an answer passes all five sieves → done (struck)
//                                     └─ six pans without one → done (dry)
//
// Each answer washes down five hidden sieves. Every sieve it reaches is rinsed and shows its rule;
// it passes, or is caught there and the sieves below stay muddy. Each answer must be new. The aim
// is an answer that passes all five: the gold vein.
//
// Scoring is about deduction, not luck: pan 1 is a blind guess, so striking on pan 1 or 2 pays the
// same; after that each pan costs a little. A dry round still pays for how far the best pan got,
// but always less than any strike. Striking all five rounds adds a bonus.

/** How many answers a round allows. */
export const PAN_COUNT = 6

/**
 * How long a pan may take, in milliseconds: longer for a round's first (you're reading the prompt),
 * then a fresh, shorter clock for each pan after. Running out ends the round. Naming anything starts
 * the next clock, but costs a pan, so a round lasts at most 30 + 5 × 20 seconds.
 */
export const FIRST_PAN_MS = 30_000
export const NEXT_PAN_MS = 20_000
/** The clock for a round's next pan, after `pansMade` pans. */
export const panTimeMs = (pansMade: number) => (pansMade ? NEXT_PAN_MS : FIRST_PAN_MS)

/** Rounds in a day. */
export const ROUND_COUNT = 5

/** Striking the vein on pan 1, 2, … 6. */
export const STRIKE_GOLD: readonly number[] = [450, 450, 400, 350, 300, 250]

/** No vein: this much for each sieve the best pan got through (at most 4 × 50 = 200, under any strike). */
export const SIEVE_GOLD = 50

/** Striking all five rounds. */
export const SWEEP_GOLD = 250

/** The most gold a round can earn. */
export const MAX_ROUND_GOLD = STRIKE_GOLD[0]

/** The most gold a day can earn: every round struck within two pans. */
export const MAX_GOLD = ROUND_COUNT * MAX_ROUND_GOLD + SWEEP_GOLD

/** The trivia areas. */
export const AREAS: Record<Area, { name: string }> = {
  food: { name: 'Food & drink' },
  home: { name: 'Home & life' },
  nature: { name: 'Nature' },
  world: { name: 'World' },
  sport: { name: 'Sport' },
  music: { name: 'Music' },
  screen: { name: 'Film & TV' },
  games: { name: 'Games' },
  culture: { name: 'Pop culture' },
}

/** The gold for striking the vein on pan `n` (1-based). */
export function strikeGold(n: number): number {
  return STRIKE_GOLD[n - 1] ?? 0
}

export type MoveError = 'wrong-phase' | 'unknown-answer' | 'repeat'

export class GameRuleError extends Error {
  readonly reason: MoveError
  constructor(reason: MoveError, message: string) {
    super(message)
    this.name = 'GameRuleError'
    this.reason = reason
  }
}

/** Result tiers, from a day's gold: Fool's Gold, Copper, Bronze, Silver, Golden, Platinum, and Diamond for a perfect day. */
export type Tier = 'diamond' | 'platinum' | 'golden' | 'silver' | 'bronze' | 'copper' | 'fool'

export const TIER_NAME: Record<Tier, string> = {
  diamond: 'Diamond Pan',
  platinum: 'Platinum Pan',
  golden: 'Golden Pan',
  silver: 'Silver Pan',
  bronze: 'Bronze Pan',
  copper: 'Copper Pan',
  fool: "Fool's Gold",
}

/**
 * The least gold for each tier, best first. Diamond: all five struck within two pans. Platinum:
 * all five, mostly early. Golden: all five, or four quickly. Silver: three strikes. Bronze: two.
 * Copper: one strike, or some progress.
 */
export const TIER_GOLD: readonly { tier: Exclude<Tier, 'fool'>; min: number }[] = [
  { tier: 'diamond', min: MAX_GOLD },
  { tier: 'platinum', min: 2200 },
  { tier: 'golden', min: 1800 },
  { tier: 'silver', min: 1200 },
  { tier: 'bronze', min: 800 },
  { tier: 'copper', min: 400 },
]

export function tierForGold(gold: number): Tier {
  return TIER_GOLD.find((t) => gold >= t.min)?.tier ?? 'fool'
}

export function startGame(ctx: Pick<PuzzleContext, 'puzzle'>): GameState {
  return { puzzleId: ctx.puzzle.id, status: 'panning', end: null, pans: [], gold: 0 }
}

export type MoveCheck = { ok: true } | { ok: false; reason: MoveError }

/** Any pool answer not panned yet, while pans are left. */
export function checkPan(state: GameState, ctx: PuzzleContext, answerId: string): MoveCheck {
  if (state.status !== 'panning') return { ok: false, reason: 'wrong-phase' }
  if (!ctx.byId.has(answerId)) return { ok: false, reason: 'unknown-answer' }
  if (state.pans.some((p) => p.answerId === answerId)) return { ok: false, reason: 'repeat' }
  return { ok: true }
}

const MESSAGES: Record<MoveError, string> = {
  'wrong-phase': 'No pans left',
  'unknown-answer': 'That answer is not in the pool',
  repeat: 'That answer has been panned already',
}

/** The best any pan got through so far (0–5). */
export function bestPassed(state: Pick<GameState, 'pans'>): number {
  return state.pans.reduce((m, p) => Math.max(m, p.passed), 0)
}

/** How many sieves have been rinsed (their rules shown): every sieve some pan reached. */
export function sievesShown(state: Pick<GameState, 'pans'>): number {
  return state.pans.reduce((m, p) => (p.timedOut ? m : Math.max(m, Math.min(FILTER_COUNT, p.passed + 1))), 0)
}

/** Washes an answer down the sluice. Throws a GameRuleError for an illegal move. */
export function panAnswer(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  const check = checkPan(state, ctx, answerId)
  if (!check.ok) throw new GameRuleError(check.reason, MESSAGES[check.reason])
  return addPan(state, { answerId, passed: sievesPassed(ctx, answerId) })
}

/** The pan's time ran out with nothing panned: the round ends there, paid for its best pan so far. */
export function timeOutPan(state: GameState): GameState {
  if (state.status !== 'panning') throw new GameRuleError('wrong-phase', MESSAGES['wrong-phase'])
  const pans = [...state.pans, { answerId: '', passed: 0, timedOut: true as const }]
  return { ...state, pans, status: 'done', end: 'dry', gold: bestPassed({ pans }) * SIEVE_GOLD }
}

function addPan(state: GameState, pan: Pan): GameState {
  const pans = [...state.pans, pan]
  if (pan.passed === FILTER_COUNT) return { ...state, pans, status: 'done', end: 'struck', gold: strikeGold(pans.length) }
  if (pans.length >= PAN_COUNT) return { ...state, pans, status: 'done', end: 'dry', gold: bestPassed({ pans }) * SIEVE_GOLD }
  return { ...state, pans }
}

export function isOver(state: GameState): boolean {
  return state.status === 'done'
}

export interface GameSummary {
  gold: number
  end: GameEnd | null
  /** The pan (1–6) that struck the vein. */
  struckOn: number | null
  /** The answer that struck it. */
  strike: Answer | null
  /** The most sieves any pan got through. */
  best: number
}

/** How a round went. */
export function summarize(state: GameState, ctx: PuzzleContext): GameSummary {
  const hit = state.pans.findIndex((p) => p.passed === FILTER_COUNT)
  return {
    gold: state.gold,
    end: state.end,
    struckOn: hit >= 0 ? hit + 1 : null,
    strike: hit >= 0 ? (ctx.byId.get(state.pans[hit].answerId) ?? null) : null,
    best: bestPassed(state),
  }
}

export interface DaySummary {
  /** Gold from each round played so far. */
  rounds: number[]
  /** The sweep bonus, once all five rounds are struck. */
  bonus: number
  gold: number
  /** Rounds struck. */
  struck: number
  /** Final tier, or `null` until every round is done. */
  tier: Tier | null
}

/** A day's total: its rounds' gold, plus the bonus for striking all five. */
export function summarizeDay(games: readonly Pick<GameState, 'status' | 'end' | 'gold'>[]): DaySummary {
  const rounds = games.map((g) => g.gold)
  const struck = games.filter((g) => g.end === 'struck').length
  const done = games.length >= ROUND_COUNT && games.every((g) => g.status === 'done')
  const bonus = done && struck === ROUND_COUNT ? SWEEP_GOLD : 0
  const gold = rounds.reduce((a, b) => a + b, 0) + bonus
  return { rounds, bonus, gold, struck, tier: done ? tierForGold(gold) : null }
}
