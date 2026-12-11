import { useCallback, useEffect, useState } from 'react'
import { ROUND_COUNT } from '../engine'
import { api, dayLabel, type Scheduled, type State } from './api'
import { Calendar } from './Calendar'
import { Details } from './Details'

/** The schedule: drag rounds between days, open one to see how it plays out. */
export function App() {
  const [state, setState] = useState<State | null>(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const refresh = useCallback(
    () =>
      api.state().then(
        (s) => {
          setState(s)
          setError('')
        },
        (e: Error) => setError(`Can't reach the admin API: ${e.message}. Is it running with npm run admin?`),
      ),
    [],
  )
  // Picks up rounds added or changed from the command line.
  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 15000)
    return () => clearInterval(t)
  }, [refresh])

  const say = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast((t) => (t === msg ? '' : t)), 3500)
  }

  if (!state) return <div className="adm-loading">{error || 'Loading the schedule…'}</div>
  const { today, puzzles } = state
  const byDate = new Map<string, Scheduled[]>()
  for (const p of puzzles) byDate.set(p.date, [...(byDate.get(p.date) ?? []), p])
  const byKey = new Map(puzzles.map((p) => [p.key, p]))
  const released = (date: string) => date <= today

  /** `target` is a day (its first free round) or another round's key (the two swap). */
  const drop = async (key: string, target: string) => {
    const p = byKey.get(key)
    const date = target.slice(0, 10)
    if (!p || target === key || target === p.date) return
    const other = byKey.get(target)
    if (!other && (byDate.get(date)?.length ?? 0) >= ROUND_COUNT) return alert(`${dayLabel(date)} already has its ${ROUND_COUNT} rounds. Drop onto one of them to swap.`)
    const seen = [p.date, date].filter(released)
    if (seen.length && !confirm(`Players have already seen ${[...new Set(seen)].map(dayLabel).join(' and ')}. Move it anyway?`)) return
    try {
      await api.move(key, target)
      say(other ? `Swapped “${p.puzzle.prompt}” and “${other.puzzle.prompt}”` : `Moved “${p.puzzle.prompt}” to ${dayLabel(date)}`)
    } catch (e) {
      alert((e as Error).message)
    }
    await refresh()
  }

  return (
    <div className="adm">
      <header className="adm-head">
        <div className="adm-logo">
          PANFUL <span className="plate">Schedule</span>
        </div>
        <div className="adm-today">Today · {dayLabel(today)}</div>
      </header>
      {error && <div className="adm-error">{error}</div>}
      <main className="adm-main">
        <Calendar today={today} byDate={byDate} onDrop={drop} onOpen={(p) => setOpen(p.key)} />
      </main>
      {open && <Details roundKey={open} onClose={() => setOpen(null)} />}
      {toast && <div className="adm-toast">{toast}</div>}
    </div>
  )
}
