import type { FilterCategory } from '../engine'
import { Icon } from './Icon'
import { inset, ring } from './pixel'

export type PipState = 'done' | 'next' | 'ahead' | 'out'

export interface Pip {
  kind: FilterCategory
  state: PipState
}

const PIP_STYLE: Record<PipState, { bg: string; fg: string; ring: string }> = {
  done: { bg: '#f2b325', fg: '#2a1a14', ring: '#3a1a1e' },
  next: { bg: '#2a1a14', fg: '#ffd34d', ring: '#ffd34d' },
  ahead: { bg: '#1a0f0b', fg: '#b9a07a', ring: '#5e3a1a' },
  out: { bg: '#3a1a1e', fg: '#ffb3a6', ring: '#ffb3a6' },
}

const PIP_WORD: Record<PipState, string> = { done: 'survived', next: 'next', ahead: 'hidden', out: 'knocked out' }

export interface HudProps {
  gold: number
  total: number
  pips: readonly Pip[]
  label: string
  repans: number
}

/** Top bar shared by the Pan and Shake screens: gold count, six filter pips, re-pans left. */
export function Hud({ gold, total, pips, label, repans }: HudProps) {
  const pipSummary = pips.map((p, i) => `filter ${i + 1} ${p.kind}: ${PIP_WORD[p.state]}`).join(', ')
  return (
    <div style={{ position: 'absolute', top: 14, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
      <div style={{ width: 78, display: 'flex', flexDirection: 'column', gap: 2, padding: '6px 8px', boxSizing: 'border-box', background: '#2a1a14', boxShadow: ring(2, '#f2b325') }}>
        <span style={{ fontSize: 11, letterSpacing: 2, color: '#e8d3a8' }}>GOLD</span>
        <span style={{ fontSize: 22, fontWeight: 700, color: '#ffd34d' }}>
          {gold}/{total}
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, paddingTop: 4 }}>
        <div role="img" aria-label={pipSummary} style={{ display: 'flex', gap: 3 }}>
          {pips.map((p, i) => {
            const s = PIP_STYLE[p.state]
            return (
              <span key={i} style={{ width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', background: s.bg, color: s.fg, boxShadow: inset(2, s.ring) }}>
                <Icon kind={p.kind} size={14} />
              </span>
            )
          })}
        </div>
        <span style={{ padding: '2px 6px', background: '#2a1a14', fontSize: 11, letterSpacing: 1, color: '#fbe8c0' }}>{label}</span>
      </div>
      <div style={{ width: 78, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, padding: '6px 8px', boxSizing: 'border-box', background: '#2a1a14', boxShadow: ring(2, '#2bb3a8') }}>
        <span style={{ fontSize: 11, letterSpacing: 1, color: '#e8d3a8', whiteSpace: 'nowrap' }}>RE-PANS</span>
        <span style={{ fontSize: 22, fontWeight: 700, color: '#bff5ea' }}>{repans}</span>
      </div>
    </div>
  )
}
