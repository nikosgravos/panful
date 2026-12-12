import { useState } from 'react'
import { playableDays } from '../content'
import { TIER_NAME, formatGold, type Day } from '../engine'
import { dateMs, formatPanDate } from '../ui/format'
import { useNow } from '../ui/hooks'
import { loadResults } from '../ui/results'
import { TIER_COLOR } from '../ui/tiers'
import { darkButton } from '../ui/pixel'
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

  // No board: the days float over the scene in outlined lettering, like the title.
  return (
    <>
      <div className="layout-col layout-top">
        <section className="archive" aria-labelledby="archive-title">
          <div className="archive-head">
            <h1 id="archive-title">Previous pans</h1>
            <SoundButton size={28} />
          </div>
          <ol className="archive-list">
            {days.map((d, i) => {
              const r = results[d.id]
              return (
                <li key={d.id}>
                  <button type="button" className={`archive-day${i === 0 ? ' today' : ''}`} onClick={() => onChoose(d)}>
                    <span className="archive-date">
                      <span className="archive-num">#{d.number}</span> {i === 0 ? 'Today' : formatPanDate(dateMs(d.date))}
                    </span>
                    {r ? (
                      <span className="archive-result">
                        <span className="archive-gold">{formatGold(r.gold)}</span>
                        <span className="archive-tier" style={{ color: TIER_COLOR[r.tier] }}>
                          {TIER_NAME[r.tier]}
                        </span>
                      </span>
                    ) : (
                      <span className="archive-result archive-new">Not panned</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <button type="button" onClick={onBack} style={{ ...darkButton, height: 40, fontSize: 19 }}>
          Back
        </button>
      </div>
    </>
  )
}
