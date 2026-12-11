import { useState } from 'react'
import { AREAS, ROUND_COUNT } from '../engine'
import { addDays, pct, type Scheduled } from './api'
import { dragData, dragStart } from './drag'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** The Monday on or before the 1st of the month, and six weeks from there. */
function grid(year: number, month: number) {
  const first = new Date(Date.UTC(year, month, 1))
  const back = (first.getUTCDay() + 6) % 7
  const start = addDays(first.toISOString().slice(0, 10), -back)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}

interface Props {
  today: string
  byDate: Map<string, Scheduled[]>
  /** `target`: a day, or a round's key. */
  onDrop: (key: string, target: string) => void
  onOpen: (p: Scheduled) => void
}

export function Calendar({ today, byDate, onDrop, onOpen }: Props) {
  const thisMonth = () => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 })
  const [ym, setYm] = useState(thisMonth)
  const [over, setOver] = useState<string | null>(null)
  const shift = (n: number) => setYm(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }))
  const days = grid(ym.y, ym.m)
  const inMonth = (d: string) => Number(d.slice(5, 7)) - 1 === ym.m

  return (
    <section className="cal">
      <div className="cal-nav">
        <button className="btn-icon" onClick={() => shift(-1)} aria-label="Previous month">
          ‹
        </button>
        <h2>
          {MONTHS[ym.m]} <span>{ym.y}</span>
        </h2>
        <button className="btn-icon" onClick={() => shift(1)} aria-label="Next month">
          ›
        </button>
        <button className="btn" onClick={() => setYm(thisMonth)}>
          Today
        </button>
        <span className="cal-help">Drag a round onto a day to move it, onto another round to swap · click a round to see how it plays</span>
      </div>
      <div className="cal-grid">
        {WEEKDAYS.map((w) => (
          <div key={w} className="cal-wd">
            {w}
          </div>
        ))}
        {days.map((d) => {
          const rounds = byDate.get(d) ?? []
          const cls = ['cal-day', inMonth(d) ? '' : 'out', d < today ? 'past' : '', d === today ? 'today' : '', over === d ? 'over' : '', rounds.length >= ROUND_COUNT ? 'full' : ''].join(' ')
          return (
            <div
              key={d}
              className={cls}
              onDragOver={(e) => {
                e.preventDefault()
                setOver(d)
              }}
              onDragLeave={() => setOver((o) => (o === d ? null : o))}
              onDrop={(e) => {
                e.preventDefault()
                setOver(null)
                const key = dragData(e)
                if (key) onDrop(key, d)
              }}
            >
              <div className="cal-date">
                {Number(d.slice(8))}
                {d === today && <span className="cal-live">Today</span>}
                {rounds.length > 0 && rounds.length < ROUND_COUNT && <span className="cal-short">{rounds.length}/{ROUND_COUNT}</span>}
              </div>
              {rounds.map((p) => (
                <Slip
                  key={p.key}
                  p={p}
                  onOpen={() => onOpen(p)}
                  onDrop={(key) => {
                    setOver(null)
                    onDrop(key, p.key)
                  }}
                />
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Slip({ p, onOpen, onDrop }: { p: Scheduled; onOpen: () => void; onDrop: (key: string) => void }) {
  const s = p.summary
  return (
    <div
      className={`slip lvl-${p.puzzle.difficulty}`}
      draggable
      tabIndex={0}
      role="button"
      title={[`${p.round}. ${p.puzzle.prompt} (${p.puzzle.difficulty}, ${AREAS[p.puzzle.area]?.name ?? p.puzzle.area})`, s ? `${s.veinCount} vein answers · ${pct(s.vein)} of first answers strike` : '', ...p.warnings.map((w) => `⚠ ${w}`)].filter(Boolean).join('\n')}
      onDragStart={(e) => dragStart(e, p.key)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        e.stopPropagation()
        const key = dragData(e)
        if (key) onDrop(key)
      }}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
    >
      <span className="slip-num">{p.round}</span>
      <span className="slip-prompt">{p.puzzle.prompt.replace(/^Name (an?|the|some) /i, '')}</span>
      {p.status === 'live' ? <span className="slip-live">Live</span> : p.warnings.length > 0 && <span className="slip-warn">⚠{p.warnings.length}</span>}
    </div>
  )
}
