import { MAX_GOLD, formatGold, shareBelow, summarize, type GameState, type PuzzleContext, type ScoreDistribution } from '../engine'

/** The whole-number share of panners you beat (0–99), or `null` for a perfect pan (the top score). Never 100: someone else may have tied. */
export function beatPercent(d: ScoreDistribution, gold: number): number | null {
  return gold >= MAX_GOLD ? null : Math.min(99, Math.max(0, Math.floor(shareBelow(d, gold) * 100)))
}

/** "Beat 72% of panners", or "Top score" for a perfect pan. */
export function standingText(d: ScoreDistribution, gold: number): string {
  const p = beatPercent(d, gold)
  return p === null ? 'Top score' : `Beat ${p}% of panners`
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/**
 * One short line on how your pan went, from what actually happened: where it ended, or, for a held
 * claim, what kept it from perfect (slow answers, rescues). Never about other players: the score
 * curve shows that.
 */
export function verdictLine(state: GameState, ctx: PuzzleContext): string {
  const sum = summarize(state, ctx)
  const name = (id: string | null | undefined) => (id ? (ctx.byId.get(id)?.name ?? id) : '')
  switch (sum.end) {
    case 'busted': {
      const last = state.log.at(-1)
      const missed = last?.type === 'salvage' && last.to !== null
      return missed ? `Out at filter ${sum.bustedAt}: the rescue missed too.` : `Left at filter ${sum.bustedAt} with your gold.`
    }
    case 'walked':
      return `Walked away safe. He'd have taken ${sum.claimTarget?.name}.`
    case 'jumped':
      return `He jumped your ${name(state.answerId)} and took half your gold.`
    case 'held': {
      if (state.gold >= MAX_GOLD) return 'Perfect pan: full pay on all five, claim held.'
      const slow = state.log.filter((e) => ((e.type === 'reveal' && e.survived) || (e.type === 'salvage' && e.ok)) && e.pace < 1).length
      const why = [slow && count(slow, 'slow answer'), sum.salvaged && count(sum.salvaged, 'rescue')].filter(Boolean).join(' and ')
      return `Claim held, ${formatGold(MAX_GOLD - state.gold)} short of perfect${why ? `: ${why}` : ''}.`
    }
    default:
      return ''
  }
}
