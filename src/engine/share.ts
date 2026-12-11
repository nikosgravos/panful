import { PAN_COUNT, TIER_NAME, summarizeDay, tierForGold } from './game'
import { FILTER_COUNT } from './puzzle'
import type { GameState, Pan } from './types'

/** One cell per sieve: passed, caught there, or never reached. */
export type Cell = 'pass' | 'caught' | 'mud'

/**
 * A pan as one plain mark, no colours: a bar taller the more rules it got through (▁ caught by the
 * first rule … ▅ caught by the last), and ★ for the vein. Text characters, not emoji, so they look
 * the same wherever they're pasted.
 */
export const DEPTH_MARK: readonly string[] = ['▁', '▂', '▃', '▄', '▅', '★']

/** One formatter, made once (toLocaleString builds a new one on every call). */
const GOLD = new Intl.NumberFormat('en-US')

/** "2,350" */
export function formatGold(n: number): string {
  return GOLD.format(Math.round(n))
}

/** A pan whose time ran out, in the share text. */
export const TIMED_OUT_MARK = '·'

/** A pan's five cells, top sieve first (all mud when its time ran out). */
export function panCells(pan: Pan): Cell[] {
  return Array.from({ length: FILTER_COUNT }, (_, k) => (pan.timedOut ? 'mud' : k < pan.passed ? 'pass' : k === pan.passed ? 'caught' : 'mud'))
}

/** A pan as one mark, taller the deeper it got. */
export function panMark(pan: Pan): string {
  return pan.timedOut ? TIMED_OUT_MARK : DEPTH_MARK[Math.min(pan.passed, FILTER_COUNT)]
}

/** A round as one line: its number, then a mark per pan. */
export function roundLine(state: Pick<GameState, 'pans'>, round = 1): string {
  return `${round} ${state.pans.map(panMark).join('')}`
}

/**
 * The spoiler-free share text: a line per round. Never includes an answer.
 *
 *   PANFUL #10 · 1,940 gold · Golden Pan
 *   1 ▂▄★
 *   2 ▃▅▅▄▅★
 *   3 ▃▁▄▅▅▅
 */
export function shareText(games: readonly Pick<GameState, 'pans' | 'status' | 'end' | 'gold'>[], day: { number: number }): string {
  const { gold } = summarizeDay(games)
  return [`PANFUL #${day.number} · ${formatGold(gold)} gold · ${TIER_NAME[tierForGold(gold)]}`, ...games.map((g, i) => roundLine(g, i + 1))].join('\n')
}

/** "3/6", or "X/6" for a dry round. */
export function roundScoreLine(state: Pick<GameState, 'pans' | 'end'>): string {
  return `${state.end === 'struck' ? state.pans.length : 'X'}/${PAN_COUNT}`
}
