import { TIER_NAME, tierForRepans, type Tier } from '../engine'

export const TIER_COLOR: Record<Tier, string> = {
  golden: '#ffd34d',
  silver: '#dfe5e8',
  copper: '#e8955a',
  fool: '#d8d27a',
}

/** One line that spells out what another re-pan would cost. */
export function repanStakes(repans: number): string {
  const now = tierForRepans(repans)
  const next = tierForRepans(repans + 1)
  if (now === next) return `Another re-pan keeps you on ${TIER_NAME[now]}.`
  return `Re-panning drops you to ${TIER_NAME[next]}.`
}
