import { isClaimFilter } from './filters'
import { TIER_NAME, tierForRepans } from './game'
import type { PuzzleContext } from './puzzle'
import { percent, poolFunnel, struckGoldShare } from './stats'
import type { GameState } from './types'

/** One mark per event: a survived filter, a re-pan, or the knockout (by a filter or the Claim Jumper). */
export type ShareMark = 'coin' | 'repan' | 'rock' | 'claim'

export const SHARE_EMOJI: Record<ShareMark, string> = {
  coin: '🪙',
  repan: '🔄',
  rock: '🪨',
  claim: '⛏️',
}

/** The claim-ticket row, in play order, with the re-pan inserted where it happened. */
export function shareMarks(state: GameState, ctx: PuzzleContext): ShareMark[] {
  return state.log.map((e): ShareMark => {
    if (e.type === 'repan') return 'repan'
    if (e.survived) return 'coin'
    return isClaimFilter(ctx.puzzle.filters[e.filterIndex]) ? 'claim' : 'rock'
  })
}

/**
 * The spoiler-free share text. Never includes the answer.
 *
 *   SIEVE #142 · Name an animal
 *   🪙🪙🪙🔄🪙🪙🪙 GOLDEN PAN
 *   64 → 3 · 7% struck gold
 */
export function shareText(state: GameState, ctx: PuzzleContext): string {
  const { puzzle } = ctx
  const row = shareMarks(state, ctx).map((m) => SHARE_EMOJI[m]).join('')
  const tier = TIER_NAME[state.status === 'survived' ? tierForRepans(state.repans) : 'fool'].toUpperCase()
  const funnel = poolFunnel(ctx)
  return [
    `SIEVE #${puzzle.number} · ${puzzle.prompt}`,
    `${row} ${tier}`,
    `${funnel[0]} → ${funnel[funnel.length - 1]} · ${percent(struckGoldShare(ctx))}% struck gold`,
  ].join('\n')
}
