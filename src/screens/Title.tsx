import { useState } from 'react'
import { CLAIM_GOLD, FILTER_COUNT, FILTER_GOLD, formatGold, MAX_GOLD, PACE, TIER_GOLD, TIER_NAME, type Puzzle } from '../engine'
import { dateMs, formatPanDate } from '../ui/format'
import { FONT, darkButton, drop, goldButton, label, parchment, ring, shadow, walnut } from '../ui/pixel'
import { sound } from '../audio/sound'
import { SoundButton } from '../ui/SoundButton'
import { TIER_COLOR } from '../ui/tiers'
import { DifficultyTag } from '../ui/Difficulty'
import { loadResults, streakOn } from '../ui/results'

export interface TitleProps {
  puzzle: Puzzle
  /** Today's pan, or one picked from the archive. */
  isToday: boolean
  /** The answer pool has loaded. */
  ready: boolean
  loadError: string | null
  onStart: () => void
  onArchive: () => void
  onToday: () => void
}

// One idea throughout: you hold one answer; each filter shows both halves of its cutoff, and one
// half stays in the pan. Kept to one short line each.
const RULES: { title: string; text: string }[] = [
  { title: 'Answer', text: "Name anything that fits today's theme." },
  { title: `${FILTER_COUNT} filters`, text: `Each shows two halves; one stays in. Stay in to earn ${FILTER_GOLD[0]} up to ${FILTER_GOLD[FILTER_GOLD.length - 1]} gold.` },
  { title: 'Keep or re-pan', text: `Before each filter, keep your answer or re-pan with another, same pay. Quick answers (under ${PACE.fullMs / 1000}s) earn full pay, slower ones half.` },
  { title: 'Missed?', text: 'Name one from the half that stayed in for half pay, or leave with your gold.' },
  { title: 'Claim Jumper', text: `He grabs the most popular answer left. Yours? He steals half. Not yours? +${formatGold(CLAIM_GOLD)}. Or walk away.` },
]

export function Title({ puzzle, isToday, ready, loadError, onStart, onArchive, onToday }: TitleProps) {
  const [howOpen, setHowOpen] = useState(false)
  const day = formatPanDate(dateMs(puzzle.date!))
  // Read once per visit to the title screen: your best on this pan, and your daily streak.
  const [{ best, streak }] = useState(() => ({ best: loadResults()[puzzle.id], streak: puzzle.date ? streakOn(puzzle.date) : 0 }))

  return (
    <>
      <div className="sound-corner">
        <SoundButton size={36} />
      </div>
      <div className={`layout-col layout-top title-top${howOpen ? ' how-open' : ''}`}>
        <h1
          style={{
            margin: 0,
            fontFamily: FONT.rye,
            fontWeight: 400,
            // Six letters: shrink on narrow phones so the title never overflows.
            fontSize: 'clamp(52px, 17vw, 76px)',
            lineHeight: 1,
            letterSpacing: 4,
            color: '#ffd34d',
            textShadow: '-2px 0 0 #3a1a1e, 2px 0 0 #3a1a1e, 0 -2px 0 #3a1a1e, 0 2px 0 #3a1a1e, 4px 4px 0 #b8650a, 7px 7px 0 #3a1a1e',
          }}
        >
          PANFUL
        </h1>
        <div style={{ padding: '7px 16px', background: '#2a1a14', boxShadow: shadow(ring(3, '#f2b325'), drop('#1a0f0b', 7)) }}>
          <p style={{ ...label('#ffd34d', 14), margin: 0, letterSpacing: 6 }}>The daily pan</p>
        </div>
        {howOpen && <div className="how-backdrop" onClick={() => setHowOpen(false)} aria-hidden />}
        <div id="how-to-pan" className="how-panel" data-open={howOpen} role="region" aria-label="How to play" style={{ ...parchment, padding: '14px 16px' }}>
          <p style={{ ...label('#7a4c22'), margin: '0 0 8px' }}>How to play</p>
          <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
            {RULES.map((r, i) => (
              <li key={r.title} style={{ display: 'grid', gridTemplateColumns: '20px 1fr', gap: 8, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35 }}>
                <span style={{ ...label('#7a4c22', 12), fontWeight: 600 }}>{i + 1}</span>
                <span>
                  <b style={{ ...label('#3a1a1e', 12), fontWeight: 600, letterSpacing: 1 }}>{r.title}{/[.?!]$/.test(r.title) ? '' : '.'}</b> {r.text}
                </span>
              </li>
            ))}
          </ol>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: 10, paddingTop: 8, borderTop: '2px dashed #c9a46a', alignItems: 'baseline' }}>
            <span style={label('#7a4c22', 11)}>Out of {formatGold(MAX_GOLD)}:</span>
            {TIER_GOLD.map((t) => (
              <span key={t.tier} style={{ ...label('#3a1a1e', 11), fontWeight: 600, letterSpacing: 1 }}>
                <span style={{ display: 'inline-block', width: 9, height: 9, marginRight: 5, background: TIER_COLOR[t.tier], boxShadow: 'inset 0 0 0 1px #3a1a1e' }} />
                {TIER_NAME[t.tier].split(' ')[0]} {t.tier === 'diamond' ? 'perfect' : `${formatGold(t.min)}+`}
              </span>
            ))}
          </div>
          <button type="button" onClick={() => setHowOpen(false)} style={{ ...goldButton, width: '100%', height: 44, marginTop: 12, fontSize: 15 }}>
            Got it
          </button>
        </div>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section aria-labelledby="theme" style={{ ...walnut(), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '12px 14px 14px', textAlign: 'center' }}>
          <span style={label('#2bb3a8', 11)}>
            {isToday ? "Today's theme" : 'From the archive'} · Pan #{puzzle.number} · {day}
          </span>
          <h2 id="theme" style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 32, lineHeight: 1.1, color: '#fbe8c0' }}>
            {puzzle.prompt}
          </h2>
          <p style={{ margin: '2px 0 4px', fontFamily: FONT.elite, fontSize: 14, color: '#c9b48c', textWrap: 'balance' }}>Name one. Survive {FILTER_COUNT} filters. Keep your gold.</p>
          <DifficultyTag level={puzzle.difficulty} />
          {best && (
            <span style={{ ...label(TIER_COLOR[best.tier], 11), marginTop: 2 }}>
              Your best: {formatGold(best.gold)} · {TIER_NAME[best.tier]}
            </span>
          )}
        </section>
        <button type="button" onClick={onStart} disabled={!ready} aria-busy={!ready} style={{ ...goldButton, height: 60, fontSize: 21, letterSpacing: 4, opacity: ready ? 1 : 0.7 }}>
          {loadError ? "Couldn't load the answers" : ready ? (best ? 'Pan again' : 'Start panning') : 'Loading answers…'}
        </button>
        {isToday && streak > 0 && (
          <p style={{ ...label('#ffd34d', 12), margin: 0, alignSelf: 'center', padding: '3px 10px', background: '#1a0f0bcc' }}>
            🔥 {streak}-day streak{best ? '' : ' · play today to keep it'}
          </p>
        )}
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" onClick={isToday ? onArchive : onToday} style={{ ...darkButton, flex: 1, height: 40, fontSize: 13 }}>
            {isToday ? 'Previous pans' : "Back to today's pan"}
          </button>
          <button type="button" onClick={() => {
              sound.cue({ cue: 'page' })
              setHowOpen(true)
            }} aria-expanded={howOpen} aria-controls="how-to-pan" style={{ ...darkButton, flex: 1, height: 40, fontSize: 13 }}>
            How to play
          </button>
        </div>
      </div>
    </>
  )
}
