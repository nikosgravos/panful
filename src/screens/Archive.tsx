import { useState } from 'react'
import { playablePuzzles } from '../content'
import { TIER_NAME, formatGold, type Puzzle } from '../engine'
import { dateMs, formatPanDate } from '../ui/format'
import { useNow } from '../ui/hooks'
import { FONT, buttonReset, darkButton, inset, label, walnut } from '../ui/pixel'
import { loadResults } from '../ui/results'
import { TIER_COLOR } from '../ui/tiers'
import { DifficultyTag } from '../ui/Difficulty'
import { SoundButton } from '../ui/SoundButton'

export interface ArchiveProps {
  onChoose: (puzzle: Puzzle) => void
  onBack: () => void
}

/** Every pan up to today, newest first, with how each went in this browser. */
export function Archive({ onChoose, onBack }: ArchiveProps) {
  const now = useNow()
  const [results] = useState(loadResults)
  const puzzles = playablePuzzles(now)

  return (
    <>
      <div className="layout-col layout-top">
        <section aria-labelledby="archive-title" style={{ ...walnut(), display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 14px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <h1 id="archive-title" style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 28, color: '#ffd34d' }}>
              Previous pans
            </h1>
            <SoundButton size={30} />
          </div>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {puzzles.map((p, i) => {
              const r = results[p.id]
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onChoose(p)}
                    style={{ ...buttonReset, width: '100%', display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 10, padding: '9px 12px', textAlign: 'left', textTransform: 'none', background: '#f3dfb4', color: '#3a1a1e', boxShadow: inset(2, '#7a4c22') }}
                  >
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                      <span style={label('#7a4c22', 11)}>
                        Pan #{p.number} · {i === 0 ? 'Today' : formatPanDate(dateMs(p.date!))}
                      </span>
                      <span style={{ fontFamily: FONT.elite, fontSize: 18, lineHeight: 1.2 }}>{p.prompt}</span>
                      <DifficultyTag level={p.difficulty} on="light" />
                      {r && p.vein && <span style={{ fontFamily: FONT.elite, fontSize: 12, color: '#7a4c22' }}>Vein: {p.vein}</span>}
                    </span>
                    <span style={{ ...label(r ? '#3a1a1e' : '#9a7a52', 11), textAlign: 'right' }}>
                      {r ? (
                        <>
                          <span style={{ display: 'block', fontFamily: FONT.rye, fontSize: 16, letterSpacing: 0, textTransform: 'none' }}>{formatGold(r.gold)}</span>
                          <span style={{ color: r.tier === 'fool' ? '#7a6a2a' : '#7a4c22' }}>
                            <span aria-hidden style={{ display: 'inline-block', width: 8, height: 8, marginRight: 4, background: TIER_COLOR[r.tier], boxShadow: 'inset 0 0 0 1px #3a1a1e' }} />
                            {TIER_NAME[r.tier]}
                          </span>
                        </>
                      ) : (
                        'Not played'
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <button type="button" onClick={onBack} style={{ ...darkButton, height: 48 }}>
          Back
        </button>
      </div>
    </>
  )
}
