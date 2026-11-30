import { FILTER_COUNT, MAX_GOLD, TIER_NAME, formatGold, summarize, type GameState, type PuzzleContext } from '../engine'
import { FONT, inset, label } from './pixel'
import { TIER_COLOR } from './tiers'

type Pip = 'passed' | 'salvaged' | 'missed' | 'next' | 'hidden'

const PIP: Record<Pip, { bg: string; fg: string; edge: string }> = {
  passed: { bg: '#f2b325', fg: '#2a1a14', edge: '#3a1a1e' },
  salvaged: { bg: '#2bb3a8', fg: '#0a2a2f', edge: '#0a2a2f' },
  missed: { bg: '#a1301f', fg: '#fbe8c0', edge: '#ffb3a6' },
  next: { bg: '#2a1a14', fg: '#ffd34d', edge: '#ffd34d' },
  hidden: { bg: '#2a1a14', fg: '#8a7458', edge: '#5e3a1a' },
}

function pips(game: GameState): Pip[] {
  const out: Pip[] = Array.from({ length: FILTER_COUNT }, () => 'hidden')
  for (const e of game.log) {
    if (e.type === 'reveal') out[e.filterIndex] = e.survived ? 'passed' : 'missed'
    else if (e.type === 'salvage' && e.ok) out[e.filterIndex] = 'salvaged'
  }
  if (game.status === 'panning' || game.status === 'commit') out[game.revealed] = 'next'
  return out
}

/**
 * The slim top bar: five filter pips, then the Claim Jumper as a marker of its own, and the gold
 * so far with the best finish still in reach. The last change in gold pops up beside it, unless `pop` is off.
 */
export function Hud({ ctx, game, pop = true }: { ctx: PuzzleContext; game: GameState; pop?: boolean }) {
  const sum = summarize(game, ctx)
  const tier = sum.tier ?? sum.onTrackFor
  const claim = game.end === 'held' ? 'held' : game.end === 'jumped' ? 'jumped' : game.end === 'walked' ? 'walked away' : game.status === 'claim' ? 'next' : 'hidden'
  const claimLook = claim === 'held' ? PIP.passed : claim === 'jumped' ? PIP.missed : claim === 'next' ? { bg: '#5a1d14', fg: '#ffd34d', edge: '#ffd34d' } : claim === 'walked away' ? { bg: '#2a1a14', fg: '#f3dfb4', edge: '#a8916c' } : { bg: '#2a1a14', fg: '#c98a6a', edge: '#7a3a22' }
  const last = game.log.at(-1)
  const delta = last?.gold ?? 0

  return (
    <div className="hud" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', background: '#1a0f0be6', boxShadow: inset(2, '#5e3a1a') }}>
      <ol aria-label="Five filters" style={{ display: 'flex', gap: 3, margin: 0, padding: 0, listStyle: 'none' }}>
        {pips(game).map((p, i) => (
          <li key={i} aria-label={`Filter ${i + 1}: ${p}`} style={{ width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT.ui, fontSize: 12, fontWeight: 600, background: PIP[p].bg, color: PIP[p].fg, boxShadow: inset(2, PIP[p].edge) }}>
            {i + 1}
          </li>
        ))}
      </ol>
      <span aria-hidden style={{ width: 2, height: 18, background: '#5e3a1a' }} />
      <span aria-label={`Claim Jumper: ${claim}`} style={{ ...label(claimLook.fg, 10), height: 22, display: 'flex', alignItems: 'center', padding: '0 7px', letterSpacing: 1, background: claimLook.bg, boxShadow: inset(2, claimLook.edge), whiteSpace: 'nowrap' }}>
        Claim
      </span>
      <div style={{ position: 'relative', marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }} aria-label={`${formatGold(game.gold)} of ${formatGold(MAX_GOLD)} gold. ${sum.tier ? TIER_NAME[sum.tier] : `On pace for ${TIER_NAME[tier]}`}`} role="status">
        <span className="coin" aria-hidden />
        <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
          <span style={{ fontFamily: FONT.rye, fontSize: 19, color: TIER_COLOR[tier] }}>
            {formatGold(game.gold)}
          </span>
          <span style={{ ...label(TIER_COLOR[tier], 9), letterSpacing: 1, marginTop: 2, whiteSpace: 'nowrap' }}>{sum.tier ? TIER_NAME[tier] : `${TIER_NAME[tier].split(' ')[0]} pace`}</span>
        </span>
        {pop && delta !== 0 && (
          <span key={game.log.length} className="gold-pop" aria-hidden style={{ ...label(delta > 0 ? '#ffd34d' : '#ffb3a6', 13), position: 'absolute', right: 'calc(100% + 8px)', top: 4, fontWeight: 600, whiteSpace: 'nowrap' }}>
            {delta > 0 ? `+${formatGold(delta)}` : `−${formatGold(-delta)}`}
          </span>
        )}
      </div>
    </div>
  )
}
