import { useState } from 'react'
import { REPANS_PER_GAME, type Puzzle } from '../engine'
import { formatPanDate } from '../ui/format'
import { useNow } from '../ui/hooks'
import { Icon, type IconKind } from '../ui/Icon'
import { FONT, buttonReset, drop, key, ring, shadow } from '../ui/pixel'

// Ported from design/Main.dc.html.

export interface TitleProps {
  puzzle: Puzzle
  onStart: () => void
  /** For buttons whose features aren't in the demo. */
  onSoon: (feature: string) => void
}

function SquareButton({ label, kind, onClick }: { label: string; kind: IconKind; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', padding: 0, background: '#2a1a14', color: '#fbe8c0', boxShadow: ring(2, '#e8d3a8') }}
    >
      <Icon kind={kind} size={20} />
    </button>
  )
}

const smallButton = {
  height: 44,
  border: 'none',
  background: '#1a0f0b',
  color: '#fbe8c0',
  fontFamily: FONT.silk,
  fontSize: 11,
  letterSpacing: 1,
  boxShadow: ring(2, '#e8d3a8'),
} as const

export function Title({ puzzle, onStart, onSoon }: TitleProps) {
  const [howOpen, setHowOpen] = useState(false)
  const now = useNow()

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', top: 16, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <SquareButton label="Menu" kind="menu" onClick={() => onSoon('Menu')} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <SquareButton label="Sound" kind="sound" onClick={() => onSoon('Sound')} />
          <SquareButton label="Settings" kind="gear" onClick={() => onSoon('Settings')} />
          <SquareButton label="Your stats" kind="stats" onClick={() => onSoon('Stats')} />
        </div>
      </div>

      <div style={{ position: 'absolute', top: 74, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <h1
          style={{
            margin: 0,
            fontFamily: FONT.rye,
            fontWeight: 400,
            fontSize: 80,
            lineHeight: 1,
            letterSpacing: 4,
            color: '#ffd34d',
            textShadow: '-2px 0 0 #3a1a1e, 2px 0 0 #3a1a1e, 0 -2px 0 #3a1a1e, 0 2px 0 #3a1a1e, 4px 4px 0 #b8650a, 7px 7px 0 #3a1a1e',
          }}
        >
          SIEVE
        </h1>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '8px 16px', background: '#2a1a14', boxShadow: shadow(ring(3, '#f2b325'), drop('#1a0f0b', 7)) }}>
          <p style={{ margin: 0, fontSize: 14, letterSpacing: 6, color: '#ffd34d' }}>THE DAILY PAN</p>
          <p style={{ margin: 0, fontSize: 11, letterSpacing: 1, color: '#fbe8c0' }}>
            1 answer · {puzzle.filters.length} hidden filters · {REPANS_PER_GAME} re-pan
          </p>
        </div>
        <button
          type="button"
          onClick={() => setHowOpen(!howOpen)}
          aria-expanded={howOpen}
          aria-controls="how-to-pan"
          style={{ minHeight: 36, padding: '0 14px', border: 'none', background: '#1a0f0b', color: '#fbe8c0', fontFamily: FONT.silk, fontSize: 12, letterSpacing: 2, boxShadow: ring(2, '#e8d3a8') }}
        >
          {howOpen ? 'CLOSE' : 'HOW TO PLAY'}
        </button>
      </div>

      {howOpen && (
        <div id="how-to-pan" style={{ position: 'absolute', top: 316, left: 24, right: 24, zIndex: 3, padding: '16px 18px', background: '#f3dfb4', color: '#3a1a1e', boxShadow: shadow(ring(3, '#7a4c22'), drop()) }}>
          <p style={{ margin: '0 0 10px', fontSize: 12, letterSpacing: 3, color: '#7a4c22' }}>HOW TO PAN</p>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6, fontFamily: FONT.elite, fontSize: 15, lineHeight: 1.4 }}>
            <li>Name one thing. You lock it in before you see a single filter.</li>
            <li>Six filters shake the pan. Your answer survives every one it fits.</li>
            <li>Once per pan, re-pan to a new answer that fits every filter so far.</li>
            <li>The last shake is the Claim Jumper. It takes the most-picked survivor.</li>
            <li>Survive all six for a Golden Pan.</li>
          </ol>
        </div>
      )}

      <div style={{ position: 'absolute', top: 552, left: 24, right: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <button
          type="button"
          onClick={() => onSoon('Gold Rush Party')}
          style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12, padding: 16, border: 'none', textAlign: 'left', background: '#2a1a14', color: '#fbe8c0', fontFamily: FONT.silk, boxShadow: ring(3, '#2bb3a8') }}
        >
          <span style={{ position: 'absolute', top: -13, left: 12, padding: '2px 6px', background: '#2bb3a8', color: '#0a2a2f', fontSize: 11, letterSpacing: 1 }}>NEW · THIS WEEK</span>
          <Icon kind="coin" size={28} />
          <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontFamily: FONT.rye, fontSize: 20, color: '#ffd34d' }}>Gold Rush Party</span>
            <span style={{ fontSize: 11, color: '#bff5ea' }}>Pan live with friends</span>
          </span>
          <span style={{ fontSize: 12, letterSpacing: 1, color: '#bff5ea' }}>JOIN</span>
        </button>
        <button
          type="button"
          onClick={onStart}
          style={{
            ...buttonReset,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            height: 76,
            background: '#f2b325',
            color: '#2a1a14',
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: 3,
            boxShadow: shadow(ring(4, '#3a1a1e'), key('#c97a0e', 6)),
          }}
        >
          <Icon kind="claim" size={24} />
          START PANNING
        </button>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, letterSpacing: 1, color: '#bff5ea' }}>
          <span>PAN #{puzzle.number}</span>
          <span>{formatPanDate(now)}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
          <button type="button" style={smallButton} onClick={() => onSoon('Archive')}>
            ARCHIVE
          </button>
          <button type="button" style={smallButton} onClick={() => onSoon('Claim packs')}>
            CLAIM PACKS
          </button>
          <button type="button" style={smallButton} onClick={() => onSoon('Unlimited')}>
            UNLIMITED
          </button>
        </div>
      </div>
    </div>
  )
}
