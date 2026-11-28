import { FILTER_COUNT, REPANS_PER_GAME, fitsFilter, fitsFirst, type PuzzleContext } from './puzzle'
import type { Answer, Filter, GameEvent, GameState } from './types'

// The game is a sequence of pure state transitions:
//   startGame → commitAnswer → revealNext → (repan?) → revealNext → … → knocked-out | golden

export type MoveError =
  | 'wrong-phase'
  | 'unknown-answer'
  | 'no-repans-left'
  | 'nothing-revealed'
  | 'same-answer'
  | 'does-not-fit'

export class GameRuleError extends Error {
  readonly reason: MoveError
  constructor(reason: MoveError, message: string) {
    super(message)
    this.name = 'GameRuleError'
    this.reason = reason
  }
}

export function startGame(ctx: PuzzleContext): GameState {
  return {
    puzzleId: ctx.puzzle.id,
    status: 'commit',
    answerId: null,
    revealed: 0,
    repansLeft: REPANS_PER_GAME,
    log: [],
  }
}

/** Locks in the first answer. Only possible before any filter is seen. */
export function commitAnswer(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  if (state.status !== 'commit') throw new GameRuleError('wrong-phase', 'An answer is already in the pan')
  if (!ctx.byId.has(answerId)) throw new GameRuleError('unknown-answer', `"${answerId}" is not in the pool`)
  return { ...state, status: 'panning', answerId }
}

/** Reveals the next filter and applies it to the answer in the pan. */
export function revealNext(state: GameState, ctx: PuzzleContext): GameState {
  if (state.status !== 'panning' || state.answerId === null || state.revealed >= FILTER_COUNT) {
    throw new GameRuleError('wrong-phase', 'There is no filter left to reveal')
  }
  const k = state.revealed
  const survived = fitsFilter(ctx, state.answerId, k)
  const event: GameEvent = { type: 'reveal', filterIndex: k, answerId: state.answerId, survived }
  const revealed = k + 1
  return {
    ...state,
    revealed,
    status: !survived ? 'knocked-out' : revealed === FILTER_COUNT ? 'golden' : 'panning',
    log: [...state.log, event],
  }
}

export type RepanCheck = { ok: true } | { ok: false; reason: MoveError }

/**
 * The re-pan rule. A re-pan is allowed only:
 * - while still panning: after a survived reveal and before the next one (never after a knockout
 *   or once all six are done), and not before the first filter (that would just be a new commit);
 * - once per game;
 * - to a different pool answer that fits every filter revealed so far.
 */
export function checkRepan(state: GameState, ctx: PuzzleContext, answerId: string): RepanCheck {
  if (state.status !== 'panning' || state.answerId === null) return { ok: false, reason: 'wrong-phase' }
  if (state.revealed === 0) return { ok: false, reason: 'nothing-revealed' }
  if (state.repansLeft <= 0) return { ok: false, reason: 'no-repans-left' }
  if (!ctx.byId.has(answerId)) return { ok: false, reason: 'unknown-answer' }
  if (answerId === state.answerId) return { ok: false, reason: 'same-answer' }
  if (!fitsFirst(ctx, answerId, state.revealed)) return { ok: false, reason: 'does-not-fit' }
  return { ok: true }
}

const REPAN_MESSAGES: Record<MoveError, string> = {
  'wrong-phase': 'You can only re-pan between shakes, while your answer is still in',
  'nothing-revealed': 'Nothing has been revealed yet',
  'no-repans-left': 'No re-pans left',
  'unknown-answer': 'That answer is not in the pool',
  'same-answer': 'That answer is already in the pan',
  'does-not-fit': 'A re-pan must fit every filter revealed so far',
}

export function repan(state: GameState, ctx: PuzzleContext, answerId: string): GameState {
  const check = checkRepan(state, ctx, answerId)
  if (!check.ok) throw new GameRuleError(check.reason, REPAN_MESSAGES[check.reason])
  const event: GameEvent = { type: 'repan', from: state.answerId!, to: answerId, afterReveal: state.revealed }
  return {
    ...state,
    answerId,
    repansLeft: state.repansLeft - 1,
    log: [...state.log, event],
  }
}

/** Answers the player could re-pan to right now (pool order). Empty when a re-pan isn't allowed. */
export function repanOptions(state: GameState, ctx: PuzzleContext): Answer[] {
  return ctx.pool.filter((a) => checkRepan(state, ctx, a.id).ok)
}

export function isOver(state: GameState): boolean {
  return state.status === 'knocked-out' || state.status === 'golden'
}

export interface GameSummary {
  outcome: 'gold' | 'fool' | null
  /** Filters survived so far ("GOLD 3/6"). */
  gold: number
  repansUsed: number
  answer: Answer | null
  /** 1-based number of the filter that knocked the answer out. */
  knockedOutAt: number | null
  knockedOutBy: Filter | null
}

export function summarize(state: GameState, ctx: PuzzleContext): GameSummary {
  let gold = 0
  let knockedOutAt: number | null = null
  for (const e of state.log) {
    if (e.type !== 'reveal') continue
    if (e.survived) gold++
    else knockedOutAt = e.filterIndex + 1
  }
  return {
    outcome: state.status === 'golden' ? 'gold' : state.status === 'knocked-out' ? 'fool' : null,
    gold,
    repansUsed: REPANS_PER_GAME - state.repansLeft,
    answer: state.answerId ? (ctx.byId.get(state.answerId) ?? null) : null,
    knockedOutAt,
    knockedOutBy: knockedOutAt ? ctx.puzzle.filters[knockedOutAt - 1] : null,
  }
}
