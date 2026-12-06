import { useCallback, useEffect, useState } from 'react'
import { api, dayLabel, type Draft, type PoolInfo, type Scheduled, type State } from './api'
import { Calendar } from './Calendar'
import type { Drag } from './drag'
import { Editor, type EditorMode } from './Editor'
import { AskClaude, Jobs, Publish } from './Jobs'
import { Tray } from './Tray'

interface Open {
  draft: Draft
  mode: EditorMode
}

/** New pans only come from Claude; the admin schedules, tweaks and publishes them. */
export function App() {
  const [state, setState] = useState<State | null>(null)
  const [pools, setPools] = useState<PoolInfo[]>([])
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [open, setOpen] = useState<Open | null>(null)
  const [dialog, setDialog] = useState<{ kind: 'claude'; forDate?: string } | { kind: 'publish' } | null>(null)

  const failed = useCallback((e: Error) => setError(`Can't reach the admin API: ${e.message}. Is it running with npm run admin?`), [])
  const refresh = useCallback(
    () =>
      api.state().then((s) => {
        setState(s)
        setError('')
      }, failed),
    [failed],
  )
  const loadPools = useCallback(() => api.pools().then(setPools, (e: Error) => setError(e.message)), [])

  // Poll: quickly while a job runs (to stream its log), slowly otherwise (to pick up changes made
  // from the command line). Pools reload when jobs finish (Claude may have built a new one).
  const running = state?.jobs.some((j) => j.status === 'running') ?? false
  useEffect(() => {
    const t = setInterval(refresh, running ? 1500 : 15000)
    return () => clearInterval(t)
  }, [running, refresh])
  useEffect(() => {
    if (!running) {
      api.state().then(setState, failed)
      loadPools()
    }
  }, [running, loadPools, failed])

  const say = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast((t) => (t === msg ? '' : t)), 3500)
  }
  const act = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn()
      say(msg)
    } catch (e) {
      alert((e as Error).message)
    }
    await refresh()
  }
  const started = async (msg: string) => {
    setDialog(null)
    setOpen(null)
    say(msg)
    await refresh()
  }

  if (!state) return <div className="adm-loading">{error || 'Loading the schedule…'}</div>
  const { today, puzzles, drafts } = state
  const byDate = new Map<string, Scheduled[]>()
  for (const p of puzzles) byDate.set(p.date, [...(byDate.get(p.date) ?? []), p])
  const byKey = new Map(puzzles.map((p) => [p.key, p]))
  const released = (date: string) => date <= today
  const full = (date: string) => (byDate.get(date)?.length ?? 0) >= 3

  /** Drop handling: the rules of the calendar. `target` is a day, a round's key, or the drafts tray. */
  const drop = (drag: Drag, target: string | 'tray') => {
    const targetDate = target.slice(0, 10)
    if (drag.type === 'puzzle') {
      const p = byKey.get(drag.key)
      if (!p) return
      if (target === 'tray') {
        if (!confirm(`Take "${p.puzzle.prompt}" off day #${p.number} (${p.date})? It goes back to the drafts.${released(p.date) ? '\n\nPlayers have already seen this day.' : ''}`)) return
        return act(() => api.unschedule(p.key), `“${p.puzzle.prompt}” is back in the drafts`)
      }
      if (target === drag.key || target === p.date) return
      const other = byKey.get(target)
      if (!other && full(targetDate)) return alert(`${targetDate} already has its five rounds. Drop onto one of them to swap.`)
      if ((released(p.date) || released(targetDate)) && !confirm(`This changes a day players have already seen (${[p.date, targetDate].filter(released).join(' and ')}). Continue?`)) return
      return act(() => api.move(drag.key, target), other ? `Swapped “${p.puzzle.prompt}” and “${other.puzzle.prompt}”` : `Moved “${p.puzzle.prompt}” to ${dayLabel(targetDate)}`)
    }
    if (target === 'tray') return
    const d = drafts.find((x) => x.file === drag.file)
    if (!d?.draft) return
    target = targetDate
    if (full(target)) return alert(`${target} already has its five rounds. Drop the draft on a day with room.`)
    if (d.problems.length) {
      alert(`This draft isn't finished yet:\n- ${d.problems.join('\n- ')}`)
      return setOpen({ draft: d.draft, mode: { kind: 'draft', file: d.file } })
    }
    if (target < today && !confirm(`${target} is in the past: the pans after it will be renumbered. Continue?`)) return
    return act(() => api.scheduleFile(d.file, target), `Scheduled “${d.draft.prompt}” for ${dayLabel(target)}`)
  }

  return (
    <div className="adm">
      <header className="adm-head">
        <div className="adm-logo">
          PANFUL
          <span className="plate">Admin</span>
        </div>
        <div className="adm-today">Today · {dayLabel(today)}</div>
        <div className="adm-actions">
          <button className="btn-gold" onClick={() => setDialog({ kind: 'claude' })}>
            ✦ New round
          </button>
          <button className="btn-dark" onClick={() => setDialog({ kind: 'publish' })}>
            Publish
          </button>
        </div>
      </header>
      {error && <div className="adm-error">{error}</div>}
      <main className="adm-main">
        <Calendar
          today={today}
          byDate={byDate}
          onDrop={drop}
          onOpen={(p) => setOpen({ draft: p.puzzle, mode: { kind: 'scheduled', key: p.key, date: p.date, round: p.round, number: p.number, released: released(p.date) } })}
          onAsk={(date) => setDialog({ kind: 'claude', forDate: date })}
        />
        <aside className="adm-side">
          <Tray drafts={drafts} onDrop={(drag) => drop(drag, 'tray')} onOpen={(d) => d.draft && setOpen({ draft: d.draft, mode: { kind: 'draft', file: d.file } })} />
          <Jobs jobs={state.jobs} />
        </aside>
      </main>
      {open && (
        <Editor
          key={JSON.stringify(open.mode)}
          initial={open.draft}
          mode={open.mode}
          pools={pools}
          today={today}
          isTaken={full}
          onClose={() => setOpen(null)}
          onDone={async (msg) => {
            setOpen(null)
            say(msg)
            await refresh()
          }}
          onRevise={(request) => {
            const target = open.mode.kind === 'draft' ? { file: open.mode.file } : { key: open.mode.key }
            api.claude(request, { target }).then(() => started('Claude is revising it: follow along under Jobs'), (e: Error) => alert(e.message))
          }}
        />
      )}
      {dialog?.kind === 'claude' && <AskClaude forDate={dialog.forDate} onClose={() => setDialog(null)} onStarted={() => started('Claude is designing a pan: follow along under Jobs')} />}
      {dialog?.kind === 'publish' && <Publish puzzles={puzzles} today={today} onClose={() => setDialog(null)} onStarted={() => started('Publishing: follow along under Jobs')} />}
      {toast && <div className="adm-toast">{toast}</div>}
    </div>
  )
}
