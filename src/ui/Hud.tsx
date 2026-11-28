import { TIER_NAME, tierForRepans } from '../engine'
import { FONT, inset, label } from './pixel'
import { TIER_COLOR } from './tiers'

export interface HudProps {
  total: number
  /** Filters revealed so far. */
  revealed: number
  /** Whether the last revealed filter knocked the answer out. */
  knockedOut: boolean
  repans: number
}

/** Progress through the six filters, and the tier you're on track for. */
export function Hud({ total, revealed, knockedOut, repans }: HudProps) {
  const tier = knockedOut ? 'fool' : tierForRepans(repans)
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 10px', background: '#1a0f0bd9', boxShadow: inset(2, '#5e3a1a') }}>
      <ol aria-label={`Filter ${Math.max(revealed, 1)} of ${total}`} style={{ display: 'flex', gap: 4, margin: 0, padding: 0, listStyle: 'none' }}>
        {Array.from({ length: total }, (_, i) => {
          const done = i < revealed
          const out = knockedOut && i === revealed - 1
          const next = i === revealed && !knockedOut
          return (
            <li
              key={i}
              style={{
                width: 24,
                height: 24,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: FONT.ui,
                fontSize: 13,
                fontWeight: 600,
                background: out ? '#a1301f' : done ? '#f2b325' : '#2a1a14',
                color: out ? '#fbe8c0' : done ? '#2a1a14' : next ? '#ffd34d' : '#8a7458',
                boxShadow: inset(2, out ? '#ffb3a6' : done ? '#3a1a1e' : next ? '#ffd34d' : '#5e3a1a'),
              }}
            >
              {i + 1}
            </li>
          )
        })}
      </ol>
      <span style={{ ...label(TIER_COLOR[tier], 12), textAlign: 'right' }}>{knockedOut ? 'Knocked out' : TIER_NAME[tier]}</span>
    </div>
  )
}
