import { TIER_NAME, tierForGold } from './game'
import type { PuzzleContext } from './puzzle'
import { percent, poolFunnel, struckGoldShare } from './stats'
import type { GameState } from './types'

/**
 * One mark per step: a passed filter, a switch before a filter, a rescued miss, a miss that
 * ended the pan, and the Claim Jumper (dodged, jumped, or walked away from).
 */
export type ShareMark = 'coin' | 'repan' | 'salvage' | 'rock' | 'held' | 'jumped' | 'walked'

export const SHARE_EMOJI: Record<ShareMark, string> = {
  coin: '🪙',
  repan: '🔄',
  salvage: '🛟',
  rock: '🪨',
  held: '💰',
  jumped: '⛏️',
  walked: '🏕️',
}

/** "2,350" */
export function formatGold(n: number): string {
  return Math.round(n).toLocaleString('en-US')
}

/** The five filters in play order (switches where they happened), and the Claim Jumper's mark, if reached. */
export function shareMarks(state: GameState): { filters: ShareMark[]; claim: ShareMark | null } {
  const filters: ShareMark[] = []
  let claim: ShareMark | null = null
  for (const e of state.log) {
    if (e.type === 'reveal' && e.survived) filters.push('coin')
    else if (e.type === 'repan') filters.push('repan')
    else if (e.type === 'salvage') filters.push(e.ok ? 'salvage' : 'rock')
    else if (e.type === 'claim') claim = e.jumped ? 'jumped' : 'held'
    else if (e.type === 'walk') claim = 'walked'
  }
  return { filters, claim }
}

/**
 * The spoiler-free share text. Never includes the answer.
 *
 *   PANFUL #1 · Name an animal
 *   🪙🔄🪙🪙🛟🪙 💰
 *   2,200 gold · GOLDEN PAN
 *   64 → 3 · 7% struck gold
 */
export function shareText(state: GameState, ctx: PuzzleContext): string {
  const { puzzle } = ctx
  const { filters, claim } = shareMarks(state)
  const row = filters.map((m) => SHARE_EMOJI[m]).join('') + (claim ? ` ${SHARE_EMOJI[claim]}` : '')
  const funnel = poolFunnel(ctx)
  return [
    `PANFUL #${puzzle.number} · ${puzzle.prompt}`,
    row,
    `${formatGold(state.gold)} gold · ${TIER_NAME[tierForGold(state.gold)].toUpperCase()}`,
    `${funnel[0]} → ${funnel[funnel.length - 1]} · ${percent(struckGoldShare(ctx))}% struck gold`,
  ].join('\n')
}
