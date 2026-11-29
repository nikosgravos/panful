import { FILTER_COUNT, fitsFirst, fitsFilter, type PuzzleContext } from './puzzle'
import type { Answer, Filter, GameEnd, GameEvent, GameState } from './types'

// The game is a sequence of pure state transitions:
//
//   startGame → commitAnswer → revealNext ─┬─ passed → (repan*) → revealNext … → claim
//                                          └─ missed → rescue ─┬─ ok → (repan*) → revealNext …
//                                                              └─ failed → done (busted)
//   claim → stakeClaim → done (held | jumped)
//
// Gold adds up as you go and is never taken away by a miss.

export const GOLD = {
  /** Each filter your answer passes. */
  pass: 20,
  /** A missed filter rescued with an answer that fits every filter so far. */
  rescue: 10,
  /** Each re-pan before a shake costs this much (never below zero). */
  repan: 5,
  /** Your claim isn't the one the Claim Jumper takes. */
  claim: 50,
} as const

/** The most gold a pan can earn: every filter passed and the claim held. */
export const MAX_GOLD = FILTER_COUNT * GOLD.pass + GOLD.claim

export type MoveError = 'wrong-phase' | 'unknown-answer' | 'nothing-revealed' | 'same-answer' | 'does-not-fit'

export class GameRuleError extends Error {
  readonly reason: MoveError
  constructor(reason: MoveError, message: string) {
    super(message)
    this.name = 'GameRuleError'
    this.reason = reason
  }
}

/** Result tiers, from total gold. */
export type Tier = 'golden' | 'silver' | 'copper' | 'fool'

export const TIER_NAME: Record<Tier, string> = {
  golden: 'Golden Pan',
  silver: 'Silver Pan',
  copper: 'Copper Pan',
  fool: "Fool's Gold",
}

/** The least gold for each tier, best first. */
export const TIER_GOLD: readonly { tier: Exclude<Tier, 'fool'>; min: number }[] = [
  { tier: 'golden', min: 140 },
  { tier: 'silver', min: 100 },
  { tier: 'copper', min: 60 },
]

/** 140+ Golden Pan, 100+ Silver, 60+ Copper, otherwise Fool's Gold. */
export function tierForGold(gold: number): Tier {
  return TIER_GOLD.find((t) => gold >= t.min)?.tier ?? 'fool'
}

export function startGame(ctx: PuzzleContext): GameState {
  return { puzzleId: ctx.puzzle.id, status: 'commit', end: null, answerId: null, revealed: 0, gold: 0, repans: 0, log: [] }
}

const push = (state: GameState, event: GameEvent, next: Partial<GameState>): GameState => ({
  ...state,
  ...next,
  gold: state.gold + event.gold,
  log: [...state.log, event],
})

/** Locks in the first answer. Only possible before any filter is seen. */
export function commitAnswer(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  if (state.status !== 'commit') throw new GameRuleError('wrong-phase', 'An answer is already in the pan')
  if (!ctx.byId.has(answerId)) throw new GameRuleError('unknown-answer', `"${answerId}" is not in the pool`)
  return { ...state, status: 'panning', answerId }
}

/** Reveals the next filter. A pass earns gold; a miss opens the rescue. */
export function revealNext(state: GameState, ctx: PuzzleContext): GameState {
  if (state.status !== 'panning' || state.answerId === null || state.revealed >= FILTER_COUNT) {
    throw new GameRuleError('wrong-phase', 'There is no filter left to reveal')
  }
  const k = state.revealed
  const survived = fitsFilter(ctx, state.answerId, k)
  const revealed = k + 1
  return push(
    state,
    { type: 'reveal', filterIndex: k, answerId: state.answerId, survived, gold: survived ? GOLD.pass : 0 },
    { revealed, status: !survived ? 'rescue' : revealed === FILTER_COUNT ? 'claim' : 'panning' },
  )
}

export type MoveCheck = { ok: true } | { ok: false; reason: MoveError }

/**
 * The re-pan rule. A re-pan is allowed between shakes while the answer is still in (after at
 * least one reveal, before the fifth), any number of times, for `GOLD.repan` each, and only to a
 * different pool answer that fits every filter revealed so far.
 */
export function checkRepan(state: GameState, ctx: PuzzleContext, answerId: string): MoveCheck {
  if (state.status !== 'panning' || state.answerId === null) return { ok: false, reason: 'wrong-phase' }
  if (state.revealed === 0) return { ok: false, reason: 'nothing-revealed' }
  return checkSwitch(state, ctx, answerId)
}

/** Shared by re-pans, rescues and the claim: a different pool answer that fits the filters so far. */
function checkSwitch(state: GameState, ctx: PuzzleContext, answerId: string): MoveCheck {
  if (!ctx.byId.has(answerId)) return { ok: false, reason: 'unknown-answer' }
  if (answerId === state.answerId) return { ok: false, reason: 'same-answer' }
  if (!fitsFirst(ctx, answerId, state.revealed)) return { ok: false, reason: 'does-not-fit' }
  return { ok: true }
}

const MESSAGES: Record<MoveError, string> = {
  'wrong-phase': "That move isn't open right now",
  'nothing-revealed': 'Nothing has been revealed yet',
  'unknown-answer': 'That answer is not in the pool',
  'same-answer': 'That answer is already in the pan',
  'does-not-fit': 'It must fit every filter revealed so far',
}

const fail = (reason: MoveError): never => {
  throw new GameRuleError(reason, MESSAGES[reason])
}

/** What a re-pan would cost right now. */
export function repanCost(state: GameState): number {
  return Math.min(GOLD.repan, state.gold)
}

export function repan(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  const check = checkRepan(state, ctx, answerId)
  if (!check.ok) fail(check.reason)
  return push(
    state,
    { type: 'repan', from: state.answerId!, to: answerId, afterReveal: state.revealed, gold: -repanCost(state) },
    { answerId, repans: state.repans + 1 },
  )
}

/** Answers the player could re-pan to right now (pool order). Empty when a re-pan isn't allowed. */
export function repanOptions(state: GameState, ctx: PuzzleContext): Answer[] {
  return ctx.pool.filter((a) => checkRepan(state, ctx, a.id).ok)
}

/**
 * The rescue: one try at a pool answer that fits every filter revealed so far (including the one
 * just missed). It stays in for `GOLD.rescue`; a pool answer that doesn't fit ends the pan.
 * Throws (without using up the try) for the wrong phase, an unknown answer, or the same answer.
 */
export function rescue(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  if (state.status !== 'rescue' || state.answerId === null) fail('wrong-phase')
  const check = checkSwitch(state, ctx, answerId)
  if (!check.ok && check.reason !== 'does-not-fit') fail(check.reason)
  const from = state.answerId!
  const filterIndex = state.revealed - 1
  if (!check.ok) return push(state, { type: 'rescue', filterIndex, from, to: answerId, ok: false, gold: 0 }, { status: 'done', end: 'busted' })
  return push(
    state,
    { type: 'rescue', filterIndex, from, to: answerId, ok: true, gold: GOLD.rescue },
    { answerId, status: state.revealed === FILTER_COUNT ? 'claim' : 'panning' },
  )
}

/** No rescue (given up, or out of time): the pan ends and the gold so far is kept. */
export function abandonRescue(state: GameState): GameState {
  if (state.status !== 'rescue' || state.answerId === null) fail('wrong-phase')
  return push(state, { type: 'rescue', filterIndex: state.revealed - 1, from: state.answerId!, to: null, ok: false, gold: 0 }, { status: 'done', end: 'busted' })
}

/** The claim may be any pool answer that fits all five filters (keeping the current one is fine). */
export function checkClaim(state: GameState, ctx: PuzzleContext, answerId: string): MoveCheck {
  if (state.status !== 'claim') return { ok: false, reason: 'wrong-phase' }
  if (!ctx.byId.has(answerId)) return { ok: false, reason: 'unknown-answer' }
  if (!fitsFirst(ctx, answerId, FILTER_COUNT)) return { ok: false, reason: 'does-not-fit' }
  return { ok: true }
}

/** Stakes the claim (free and untimed), then the Claim Jumper strikes the most-picked finalist. */
export function stakeClaim(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  const check = checkClaim(state, ctx, answerId)
  if (!check.ok) fail(check.reason)
  const jumped = answerId === ctx.claimTarget
  return push(
    state,
    { type: 'claim', from: state.answerId!, answerId, target: ctx.claimTarget, jumped, gold: jumped ? 0 : GOLD.claim },
    { answerId, status: 'done', end: jumped ? 'jumped' : 'held' },
  )
}

export function isOver(state: GameState): boolean {
  return state.status === 'done'
}

/** The most gold still reachable from here, if every remaining step goes right. */
export function bestGold(state: GameState): number {
  if (state.status === 'done') return state.gold
  const left = FILTER_COUNT - state.revealed
  const rescueNow = state.status === 'rescue' ? GOLD.rescue : 0
  return state.gold + rescueNow + left * GOLD.pass + GOLD.claim
}

export interface GameSummary {
  /** Final tier, or `null` while still panning. */
  tier: Tier | null
  /** The best tier still reachable. */
  onTrackFor: Tier
  gold: number
  end: GameEnd | null
  answer: Answer | null
  /** Filters passed outright, and missed filters rescued. */
  passed: number
  rescued: number
  repans: number
  /** Gold spent on re-pans. */
  repanGold: number
  /** 1-based number of the filter that ended the pan (a miss that wasn't rescued). */
  bustedAt: number | null
  bustedBy: Filter | null
  /** The answer the Claim Jumper took, once he has struck. */
  claimTarget: Answer | null
}

export function summarize(state: GameState, ctx: PuzzleContext): GameSummary {
  let passed = 0
  let rescued = 0
  let repanGold = 0
  let bustedAt: number | null = null
  let claimTarget: Answer | null = null
  for (const e of state.log) {
    if (e.type === 'reveal' && e.survived) passed++
    else if (e.type === 'rescue') {
      if (e.ok) rescued++
      else bustedAt = e.filterIndex + 1
    } else if (e.type === 'repan') repanGold -= e.gold
    else if (e.type === 'claim' && e.target) claimTarget = ctx.byId.get(e.target) ?? null
  }
  return {
    tier: state.status === 'done' ? tierForGold(state.gold) : null,
    onTrackFor: tierForGold(bestGold(state)),
    gold: state.gold,
    end: state.end,
    answer: state.answerId ? (ctx.byId.get(state.answerId) ?? null) : null,
    passed,
    rescued,
    repans: state.repans,
    repanGold,
    bustedAt,
    bustedBy: bustedAt ? ctx.puzzle.filters[bustedAt - 1] : null,
    claimTarget,
  }
}
