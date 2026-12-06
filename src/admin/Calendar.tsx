import { useState } from 'react'
import { AREAS } from '../engine'
import { addDays, pct, type Scheduled } from './api'
import { dragData, dragStart, type Drag } from './drag'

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
  onDrop: (drag: Drag, date: string) => void
  onOpen: (p: Scheduled) => void
  onAsk: (date: string) => void
}

export function Calendar({ today, byDate, onDrop, onOpen, onAsk }: Props) {
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }))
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
        <button className="btn-dark sm" onClick={() => setYm({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 })}>
          Today
        </button>
        <span className="cal-help">Five rounds a day · drag a round onto a day to move it, onto another round to swap · drag drafts onto a day with room · double-click a day with room to ask Claude for a round</span>
      </div>
      <div className="cal-grid">
        {WEEKDAYS.map((w) => (
          <div key={w} className="cal-wd">
            {w}
          </div>
        ))}
        {days.map((d) => {
          const rounds = byDate.get(d) ?? []
          const room = rounds.length < 3
          const cls = ['cal-day', inMonth(d) ? '' : 'out', d < today ? 'past' : '', d === today ? 'today' : '', over === d ? 'over' : '', room ? '' : 'full'].join(' ')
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
                const drag = dragData(e)
                if (drag) onDrop(drag, d)
              }}
              onDoubleClick={() => room && d > today && onAsk(d)}
              title={room && d > today ? 'Double-click to ask Claude for a round on this day' : undefined}
            >
              <div className="cal-date">
                {Number(d.slice(8))}
                {d === today && <span className="cal-live">Today</span>}
              </div>
              {rounds.map((p) => (
                <Card
                  key={p.key}
                  p={p}
                  onOpen={() => onOpen(p)}
                  onDrop={(drag) => {
                    setOver(null)
                    onDrop(drag, p.key)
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

function Card({ p, onOpen, onDrop }: { p: Scheduled; onOpen: () => void; onDrop: (drag: Drag) => void }) {
  const s = p.summary
  return (
    <div
      className={`slip lvl-${p.puzzle.difficulty}`}
      draggable
      tabIndex={0}
      role="button"
      aria-label={`Day #${p.number} round ${p.round}, ${p.puzzle.prompt}, ${p.puzzle.difficulty}${p.warnings.length ? `, ${p.warnings.length} warnings` : ''}`}
      onDragStart={(e) => dragStart(e, { type: 'puzzle', key: p.key })}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        e.stopPropagation()
        const drag = dragData(e)
        if (drag) onDrop(drag)
      }}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
    >
      {p.warnings.length > 0 && (
        <div className="tip" role="tooltip">
          <b>{p.warnings.length} to look at</b>
          <ul>
            {p.warnings.slice(0, 6).map((w) => (
              <li key={w}>{w}</li>
            ))}
            {p.warnings.length > 6 && <li>… and {p.warnings.length - 6} more (open the pan)</li>}
          </ul>
        </div>
      )}
      <div className="slip-top">
        <span className="slip-num">{p.round}. {p.puzzle.area ? AREAS[p.puzzle.area].name : '?'}</span>
        <span className="lvl-dot" />
        <span className="slip-lvl">{p.puzzle.difficulty}</span>
        {p.status === 'live' ? <span className="stamp">Live</span> : p.warnings.length > 0 && <span className="slip-warn">⚠{p.warnings.length}</span>}
      </div>
      <div className="slip-prompt">{p.puzzle.prompt.replace(/^Name an? (\w)/, (_, c: string) => c.toUpperCase())}</div>
      <div className="slip-meta">{s ? `${pct(s.vein)} in the vein · ${s.veinCount} answers` : p.puzzle.poolId}</div>
    </div>
  )
}
