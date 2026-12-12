import { useEffect, useRef, useState } from 'react'
import { DAYS, todaysDay } from '../content'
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

/** Every day, past and future, in order, with how each went in this browser; today's is in view. */
export function Archive({ onChoose, onBack }: ArchiveProps) {
  const now = useNow()
  const [results] = useState(loadResults)
  const today = todaysDay(now)
  const todayRef = useRef<HTMLButtonElement>(null)
  // Scroll only the column (never the page or the fixed layout around it) so today's day is centred.
  useEffect(() => {
    const day = todayRef.current
    const column = day?.closest('.layout-ui')
    if (!day || !column) return
    const d = day.getBoundingClientRect()
    const c = column.getBoundingClientRect()
    column.scrollTop += d.top - c.top - (c.height - d.height) / 2
  }, [])

  // No board: the days float over the scene in outlined lettering, like the title.
  return (
    <>
      <div className="layout-col layout-top">
        <section className="archive" aria-labelledby="archive-title">
          <div className="archive-head">
            <h1 id="archive-title">All pans</h1>
            <SoundButton size={28} />
          </div>
          <ol className="archive-list">
            {DAYS.map((d) => {
              const r = results[d.id]
              const isToday = d.id === today.id
              return (
                <li key={d.id}>
                  <button type="button" ref={isToday ? todayRef : undefined} className={`archive-day${isToday ? ' today' : ''}`} onClick={() => onChoose(d)}>
                    <span className="archive-date">
                      <span className="archive-num">#{d.number}</span> {isToday ? 'Today' : formatPanDate(dateMs(d.date))}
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
