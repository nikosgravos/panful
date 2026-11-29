import { useState } from 'react'
import { CLAIM_GOLD, FILTER_COUNT, FILTER_GOLD, TIER_GOLD, TIER_NAME, formatGold, MAX_GOLD, type Puzzle } from '../engine'
import { formatPanDate } from '../ui/format'
import { useNow } from '../ui/hooks'
import { FONT, darkButton, drop, goldButton, label, parchment, ring, shadow } from '../ui/pixel'
import { TIER_COLOR } from '../ui/tiers'

export interface TitleProps {
  puzzle: Puzzle
  onStart: () => void
}

const RULES: { title: string; text: string }[] = [
  { title: 'Pan', text: 'Type one answer to the prompt. The filters are hidden.' },
  { title: `${FILTER_COUNT} filters`, text: `They shake the pan one at a time. Each one your answer fits pays gold, and deeper filters pay more: ${FILTER_GOLD.join(', ')}.` },
  { title: 'Hold or re-pan', text: 'Before each shake you get a hint. Keep your answer, or switch to one that fits every filter so far. Switching makes that filter pay half.' },
  { title: 'Salvage', text: 'Missed a filter? Swap in an answer that fits every filter so far and you stay in, at half pay. A wrong answer, or running out of time, ends the pan. You keep your gold.' },
  { title: 'Claim Jumper', text: `Last, with no timer: he takes the most-picked answer that fits all five. Dodge him for +${formatGold(CLAIM_GOLD)}. If he takes yours, he steals half your gold.` },
]

export function Title({ puzzle, onStart }: TitleProps) {
  const [howOpen, setHowOpen] = useState(false)
  const now = useNow()

  return (
    <>
      <div className={`layout-col layout-top title-top${howOpen ? ' how-open' : ''}`}>
        <h1
          style={{
            margin: 0,
            fontFamily: FONT.rye,
            fontWeight: 400,
            fontSize: 76,
            lineHeight: 1,
            letterSpacing: 4,
            color: '#ffd34d',
            textShadow: '-2px 0 0 #3a1a1e, 2px 0 0 #3a1a1e, 0 -2px 0 #3a1a1e, 0 2px 0 #3a1a1e, 4px 4px 0 #b8650a, 7px 7px 0 #3a1a1e',
          }}
        >
          SIEVE
        </h1>
        <div style={{ padding: '7px 16px', background: '#2a1a14', boxShadow: shadow(ring(3, '#f2b325'), drop('#1a0f0b', 7)) }}>
          <p style={{ ...label('#ffd34d', 14), margin: 0, letterSpacing: 6 }}>The daily pan</p>
        </div>
        {howOpen && <div className="how-backdrop mobile-only" onClick={() => setHowOpen(false)} aria-hidden />}
        <div id="how-to-pan" className="how-panel" data-open={howOpen} role="region" aria-label="How to pan" style={{ ...parchment, padding: '14px 16px' }}>
          <p style={{ ...label('#7a4c22'), margin: '0 0 8px' }}>How to pan</p>
          <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
            {RULES.map((r, i) => (
              <li key={r.title} style={{ display: 'grid', gridTemplateColumns: '20px 1fr', gap: 8, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35 }}>
                <span style={{ ...label('#7a4c22', 12), fontWeight: 600 }}>{i + 1}</span>
                <span>
                  <b style={{ ...label('#3a1a1e', 12), fontWeight: 600, letterSpacing: 1 }}>{r.title}.</b> {r.text}
                </span>
              </li>
            ))}
          </ol>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: 10, paddingTop: 8, borderTop: '2px dashed #c9a46a', alignItems: 'baseline' }}>
            <span style={label('#7a4c22', 11)}>Out of {formatGold(MAX_GOLD)}:</span>
            {TIER_GOLD.map((t) => (
              <span key={t.tier} style={{ ...label('#3a1a1e', 11), fontWeight: 600, letterSpacing: 1 }}>
                <span style={{ display: 'inline-block', width: 9, height: 9, marginRight: 5, background: TIER_COLOR[t.tier], boxShadow: 'inset 0 0 0 1px #3a1a1e' }} />
                {TIER_NAME[t.tier].split(' ')[0]} {formatGold(t.min)}+
              </span>
            ))}
          </div>
          <button type="button" className="mobile-only" onClick={() => setHowOpen(false)} style={{ ...goldButton, width: '100%', height: 44, marginTop: 12, fontSize: 15 }}>
            Got it
          </button>
        </div>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <button type="button" onClick={onStart} style={{ ...goldButton, height: 64, fontSize: 22, letterSpacing: 4 }}>
          Start panning
        </button>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'center' }}>
          <span style={{ ...label('#bff5ea'), padding: '4px 8px', background: '#0a2a2fcc' }}>
            Pan #{puzzle.number} · {formatPanDate(now)}
          </span>
          <button type="button" className="mobile-only" onClick={() => setHowOpen(true)} aria-expanded={howOpen} aria-controls="how-to-pan" style={{ ...darkButton, height: 40, padding: '0 14px', fontSize: 13 }}>
            How to play
          </button>
        </div>
      </div>
    </>
  )
}
