import { useState } from 'react'
import type { Puzzle } from '../engine'
import { formatPanDate } from '../ui/format'
import { useNow } from '../ui/hooks'
import { FONT, darkButton, drop, goldButton, label, parchment, ring, shadow } from '../ui/pixel'

export interface TitleProps {
  puzzle: Puzzle
  onStart: () => void
}

export function Title({ puzzle, onStart }: TitleProps) {
  const [howOpen, setHowOpen] = useState(false)
  const now = useNow()

  return (
    <>
      <div className="layout-col layout-top title-top">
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
        <div style={{ padding: '8px 18px', background: '#2a1a14', boxShadow: shadow(ring(3, '#f2b325'), drop('#1a0f0b', 7)) }}>
          <p style={{ ...label('#ffd34d', 15), margin: 0, letterSpacing: 6 }}>The daily pan</p>
        </div>
        <div id="how-to-pan" className="how-panel" data-open={howOpen} style={{ ...parchment, padding: '16px 18px' }}>
          <p style={{ ...label('#7a4c22'), margin: '0 0 10px' }}>How to pan</p>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6, fontFamily: FONT.elite, fontSize: 15, lineHeight: 1.4 }}>
            <li>Type one answer. You lock it in before you see a single filter.</li>
            <li>Six filters shake the pan, one at a time. Your answer survives every one it fits.</li>
            <li>Before each shake you get a hint of what's coming. Hold, or type a new answer that fits every filter so far.</li>
            <li>Re-pans cost you: none for a Golden Pan, 1–2 for Silver, 3+ for Copper.</li>
            <li>Every move is timed. Run out of time and you hold.</li>
            <li>The last shake is the Claim Jumper. It takes the most-picked survivor.</li>
          </ol>
        </div>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <button type="button" onClick={onStart} style={{ ...goldButton, height: 72, fontSize: 24, letterSpacing: 4 }}>
          Start panning
        </button>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'center' }}>
          <span style={{ ...label('#bff5ea'), padding: '4px 8px', background: '#0a2a2fcc' }}>
            Pan #{puzzle.number} · {formatPanDate(now)}
          </span>
          <button type="button" className="mobile-only" onClick={() => setHowOpen(!howOpen)} aria-expanded={howOpen} aria-controls="how-to-pan" style={{ ...darkButton, height: 40, padding: '0 14px', fontSize: 13 }}>
            {howOpen ? 'Close' : 'How to play'}
          </button>
        </div>
      </div>
    </>
  )
}
