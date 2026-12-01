import { FILTER_COUNT, fitsFirst, fitsFilter, type PuzzleContext } from './puzzle'
import type { Answer, Filter, GameEnd, GameEvent, GameState } from './types'

// The game is a sequence of pure state transitions:
//
//   startGame → commitAnswer → revealNext ─┬─ passed → (repan*) → revealNext … → claim
//                                          └─ missed → salvage ─┬─ ok → (repan*) → revealNext …
//                                                               └─ failed or gave up → done (busted)
//   claim ─┬─ stakeClaim → done (held | jumped)
//          └─ walkAway → done (walked)
//
// Every filter's cutoff is shown before it's revealed, as two halves (see Filter.sides); the
// player just doesn't know which half stays in. Scoring: deeper filters pay more, whether you
// kept your answer or re-panned it (re-panning is free). A miss can be rescued with an answer from
// the half that stayed in, for half that filter's pay. Every answer is on a pay clock (PACE): full
// pay when made within 30 seconds, half after that, never ending the pan. Dodging the
// Claim Jumper (no clock) pays a big bonus; getting jumped costs half your gold; walking away keeps
// what you have.

/** What each filter pays, in order. Later filters are harder, so they're worth more. */
export const FILTER_GOLD: readonly number[] = Array.from({ length: FILTER_COUNT }, (_, k) => (k + 1) * 100)

/** Dodging the Claim Jumper. */
export const CLAIM_GOLD = 1000

/** The most gold a pan can earn: every filter at full pay and the claim held. */
export const MAX_GOLD = FILTER_GOLD.reduce((s, g) => s + g, 0) + CLAIM_GOLD

/** What filter `k` pays: full, or half when a miss was rescued (before the pay clock). */
export function filterPay(k: number, rescued = false): number {
  const full = FILTER_GOLD[k] ?? 0
  return rescued ? full / 2 : full
}

/**
 * The pay clock, one simple rule: an answer (the first one, each keep or re-pan, each rescue) made
 * within `fullMs` earns full pay; a slower one earns `late` of it. Taking your time never ends the
 * pan. The Claim Jumper has no clock.
 */
export const PACE = { fullMs: 30_000, late: 0.5 } as const

/** The share of pay an answer earns after `elapsedMs` of thinking: 1, or PACE.late once slow. */
export function paceFactor(elapsedMs: number): number {
  return elapsedMs > PACE.fullMs ? PACE.late : 1
}

/** `base` gold after `elapsedMs` on the pay clock, rounded to the nearest 5. */
export function pacedPay(base: number, elapsedMs: number): number {
  return Math.round((base * paceFactor(elapsedMs)) / 5) * 5
}

export type MoveError = 'wrong-phase' | 'unknown-answer' | 'nothing-revealed' | 'same-answer' | 'does-not-fit'

export class GameRuleError extends Error {
  readonly reason: MoveError
  constructor(reason: MoveError, message: string) {
    super(message)
    this.name = 'GameRuleError'
    this.reason = reason
  }
}

/** Result tiers, from total gold: Fool's Gold, Copper, Bronze, Silver, Golden, Platinum, and Diamond for a perfect pan. */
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
 * The least gold for each tier, best first. Diamond is a perfect pan: every filter at full pay and
 * the Claim Jumper dodged. Golden is within reach of any pan that dodges him.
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
  return { puzzleId: ctx.puzzle.id, status: 'commit', end: null, answerId: null, revealed: 0, gold: 0, repans: 0, log: [] }
}

const push = (state: GameState, event: GameEvent, next: Partial<GameState>): GameState => ({
  ...state,
  ...next,
  gold: state.gold + event.gold,
  log: [...state.log, event],
})

/** What the next filter pays if the answer in the pan fits it (kept or switched alike). */
export function nextPay(state: GameState): number {
  return filterPay(state.revealed)
}

/** Locks in the first answer. Only possible before any filter is seen. */
export function commitAnswer(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  if (state.status !== 'commit') throw new GameRuleError('wrong-phase', 'An answer is already in the pan')
  if (!ctx.byId.has(answerId)) throw new GameRuleError('unknown-answer', `"${answerId}" is not in the pool`)
  return { ...state, status: 'panning', answerId }
}

/**
 * Reveals the next filter. A pass earns gold; a miss opens the rescue. `elapsedMs` is how long the
 * player took over the answer for this filter (the first answer, or keeping or switching), which
 * sets the pay on the pay clock (see PACE).
 */
export function revealNext(state: GameState, ctx: PuzzleContext, elapsedMs = 0): GameState {
  if (state.status !== 'panning' || state.answerId === null || state.revealed >= FILTER_COUNT) {
    throw new GameRuleError('wrong-phase', 'There is no filter left to reveal')
  }
  const k = state.revealed
  const survived = fitsFilter(ctx, state.answerId, k)
  const revealed = k + 1
  const pace = paceFactor(elapsedMs)
  return push(
    state,
    { type: 'reveal', filterIndex: k, answerId: state.answerId, survived, pace, gold: survived ? pacedPay(nextPay(state), elapsedMs) : 0 },
    { revealed, status: !survived ? 'salvage' : revealed === FILTER_COUNT ? 'claim' : 'panning' },
  )
}

export type MoveCheck = { ok: true } | { ok: false; reason: MoveError }

/**
 * The switch rule. Switching is allowed between shakes while the answer is still in (after at
 * least one reveal, before the fifth), only to a different pool answer that fits every filter
 * revealed so far. It's free: the next filter pays the same as keeping.
 */
export function checkRepan(state: GameState, ctx: PuzzleContext, answerId: string): MoveCheck {
  if (state.status !== 'panning' || state.answerId === null) return { ok: false, reason: 'wrong-phase' }
  if (state.revealed === 0) return { ok: false, reason: 'nothing-revealed' }
  return checkSwitch(state, ctx, answerId)
}

/** Shared by switches and rescues: a different pool answer that fits the filters so far. */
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

export function repan(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  const check = checkRepan(state, ctx, answerId)
  if (!check.ok) fail(check.reason)
  return push(state, { type: 'repan', from: state.answerId!, to: answerId, afterReveal: state.revealed, gold: 0 }, { answerId, repans: state.repans + 1 })
}

/** Answers the player could switch to right now (pool order). Empty when a switch isn't allowed. */
export function repanOptions(state: GameState, ctx: PuzzleContext): Answer[] {
  return ctx.pool.filter((a) => checkRepan(state, ctx, a.id).ok)
}

/**
 * The rescue, open after every miss: a pool answer from the half that stayed in (one that fits
 * every filter revealed so far) stays in, and the missed filter pays half. A pool answer that
 * doesn't fit ends the pan. Throws (without using the try) for the wrong phase, an unknown answer,
 * or the same answer. `elapsedMs` (time taken to name the rescue) sets the pay on the pay clock.
 */
export function salvage(state: GameState, ctx: PuzzleContext, answerId: string, elapsedMs = 0): GameState {
  if (state.status !== 'salvage' || state.answerId === null) fail('wrong-phase')
  const check = checkSwitch(state, ctx, answerId)
  if (!check.ok && check.reason !== 'does-not-fit') fail(check.reason)
  const from = state.answerId!
  const filterIndex = state.revealed - 1
  const pace = paceFactor(elapsedMs)
  if (!check.ok) return push(state, { type: 'salvage', filterIndex, from, to: answerId, ok: false, pace, gold: 0 }, { status: 'done', end: 'busted' })
  return push(
    state,
    { type: 'salvage', filterIndex, from, to: answerId, ok: true, pace, gold: pacedPay(filterPay(filterIndex, true), elapsedMs) },
    { answerId, status: state.revealed === FILTER_COUNT ? 'claim' : 'panning' },
  )
}

/** After a miss, leave instead of naming a rescue: the pan ends and the gold so far is kept. */
export function giveUp(state: GameState): GameState {
  if (state.status !== 'salvage' || state.answerId === null) fail('wrong-phase')
  return push(state, { type: 'salvage', filterIndex: state.revealed - 1, from: state.answerId!, to: null, ok: false, pace: 1, gold: 0 }, { status: 'done', end: 'busted' })
}

/** At the Claim Jumper, walk away instead of challenging him: the pan ends with the gold so far. */
export function walkAway(state: GameState, ctx: PuzzleContext): GameState {
  if (state.status !== 'claim' || state.answerId === null) fail('wrong-phase')
  return push(state, { type: 'walk', answerId: state.answerId!, target: ctx.claimTarget, gold: 0 }, { status: 'done', end: 'walked' })
}

/** The claim may be any pool answer that fits all five filters (keeping the current one is fine). */
export function checkClaim(state: GameState, ctx: PuzzleContext, answerId: string): MoveCheck {
  if (state.status !== 'claim') return { ok: false, reason: 'wrong-phase' }
  if (!ctx.byId.has(answerId)) return { ok: false, reason: 'unknown-answer' }
  if (!fitsFirst(ctx, answerId, FILTER_COUNT)) return { ok: false, reason: 'does-not-fit' }
  return { ok: true }
}

/** What the Claim Jumper steals if he takes your claim: half your gold. */
export function jumpLoss(gold: number): number {
  return Math.floor(gold / 2)
}

/** Stakes the claim (free and untimed), then the Claim Jumper strikes the most-picked finalist. */
export function stakeClaim(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  const check = checkClaim(state, ctx, answerId)
  if (!check.ok) fail(check.reason)
  const jumped = answerId === ctx.claimTarget
  return push(
    state,
    { type: 'claim', from: state.answerId!, answerId, target: ctx.claimTarget, jumped, gold: jumped ? -jumpLoss(state.gold) : CLAIM_GOLD },
    { answerId, status: 'done', end: jumped ? 'jumped' : 'held' },
  )
}

export function isOver(state: GameState): boolean {
  return state.status === 'done'
}

/** The most gold still reachable from here, if every remaining step goes right. */
export function bestGold(state: GameState): number {
  if (state.status === 'done') return state.gold
  let best = state.gold + CLAIM_GOLD
  if (state.status === 'salvage') best += filterPay(state.revealed - 1, true)
  for (let k = state.revealed; k < FILTER_COUNT; k++) best += filterPay(k)
  return best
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
  salvaged: number
  repans: number
  /** 1-based number of the filter that ended the pan (a miss that wasn't rescued). */
  bustedAt: number | null
  bustedBy: Filter | null
  /** The answer the Claim Jumper took, once he has struck. */
  claimTarget: Answer | null
}

export function summarize(state: GameState, ctx: PuzzleContext): GameSummary {
  let passed = 0
  let salvaged = 0
  let bustedAt: number | null = null
  let claimTarget: Answer | null = null
  for (const e of state.log) {
    if (e.type === 'reveal' && e.survived) passed++
    else if (e.type === 'salvage') {
      if (e.ok) salvaged++
      else bustedAt = e.filterIndex + 1
    } else if ((e.type === 'claim' || e.type === 'walk') && e.target) claimTarget = ctx.byId.get(e.target) ?? null
  }
  return {
    tier: state.status === 'done' ? tierForGold(state.gold) : null,
    onTrackFor: tierForGold(bestGold(state)),
    gold: state.gold,
    end: state.end,
    answer: state.answerId ? (ctx.byId.get(state.answerId) ?? null) : null,
    passed,
    salvaged,
    repans: state.repans,
    bustedAt,
    bustedBy: bustedAt ? ctx.puzzle.filters[bustedAt - 1] : null,
    claimTarget,
  }
}
