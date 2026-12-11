import { useState } from 'react'
import { playableDays } from '../content'
import { TIER_NAME, formatGold, type Day } from '../engine'
import { dateMs, formatPanDate } from '../ui/format'
import { useNow } from '../ui/hooks'
import { FONT, SLATE, buttonReset, darkButton, inset, label, panel } from '../ui/pixel'
import { loadResults } from '../ui/results'
import { TIER_COLOR } from '../ui/tiers'
import { SoundButton } from '../ui/SoundButton'

export interface ArchiveProps {
  onChoose: (day: Day) => void
  onBack: () => void
}

/** Every day up to today, newest first, with how each went in this browser. */
export function Archive({ onChoose, onBack }: ArchiveProps) {
  const now = useNow()
  const [results] = useState(loadResults)
  const days = playableDays(now)

  return (
    <>
      <div className="layout-col layout-top">
        <section aria-labelledby="archive-title" style={{ ...panel(), display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 14px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <h1 id="archive-title" style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 28, color: '#ffd34d' }}>
              Previous pans
            </h1>
            <SoundButton size={30} />
          </div>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {days.map((d, i) => {
              const r = results[d.id]
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => onChoose(d)}
                    style={{ ...buttonReset, width: '100%', display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 10, padding: '9px 12px', textAlign: 'left', textTransform: 'none', background: SLATE.well, color: SLATE.cream, boxShadow: inset(2, SLATE.line) }}
                  >
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                      <span style={{ fontFamily: FONT.rye, fontSize: 17, lineHeight: 1.2 }}>
                        #{d.number} · {i === 0 ? 'Today' : formatPanDate(dateMs(d.date))}
                      </span>
                    </span>
                    <span style={{ ...label(r ? SLATE.cream : '#7f9a9f', 11), textAlign: 'right' }}>
                      {r ? (
                        <>
                          <span style={{ display: 'block', fontFamily: FONT.rye, fontSize: 16, letterSpacing: 0, textTransform: 'none', color: '#ffd34d' }}>{formatGold(r.gold)}</span>
                          <span style={{ color: '#c9d6d2' }}>
                            <span aria-hidden style={{ display: 'inline-block', width: 8, height: 8, marginRight: 4, background: TIER_COLOR[r.tier], boxShadow: `inset 0 0 0 1px ${SLATE.edge}` }} />
                            {TIER_NAME[r.tier]}
                          </span>
                        </>
                      ) : (
                        '—'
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
