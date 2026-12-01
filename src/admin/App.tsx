import { useCallback, useEffect, useState } from 'react'
import { api, dayLabel, type Draft, type PoolInfo, type State } from './api'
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
  const byDate = new Map(puzzles.map((p) => [p.date, p]))
  const released = (date: string) => date <= today

  /** Drop handling: the rules of the calendar. */
  const drop = (drag: Drag, target: string | 'tray') => {
    if (drag.type === 'puzzle') {
      const p = byDate.get(drag.date)
      if (!p) return
      if (target === 'tray') {
        if (!confirm(`Take #${p.number} "${p.puzzle.prompt}" off ${p.date}? It goes back to the drafts.${released(p.date) ? '\n\nPlayers have already seen this pan, and the pans after it will be renumbered.' : ''}`)) return
        return act(() => api.unschedule(p.date), `#${p.number} is back in the drafts`)
      }
      if (target === drag.date) return
      const other = byDate.get(target)
      if ((released(drag.date) || released(target)) && !confirm(`This changes a day players have already seen (${[drag.date, target].filter(released).join(' and ')}). Continue?`)) return
      return act(() => api.move(drag.date, target), other ? `Swapped “${p.puzzle.prompt}” and “${other.puzzle.prompt}”` : `Moved “${p.puzzle.prompt}” to ${dayLabel(target)}`)
    }
    if (target === 'tray') return
    const d = drafts.find((x) => x.file === drag.file)
    if (!d?.draft) return
    if (byDate.has(target)) return alert(`${target} already has a pan. Drop the draft on a free day, or move that pan first.`)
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
            ✦ New pan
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
          onOpen={(p) => setOpen({ draft: p.puzzle, mode: { kind: 'scheduled', date: p.date, number: p.number, released: released(p.date) } })}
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
          isTaken={(date) => byDate.has(date)}
          onClose={() => setOpen(null)}
          onDone={async (msg) => {
            setOpen(null)
            say(msg)
            await refresh()
          }}
          onRevise={(request) => {
            const target = open.mode.kind === 'draft' ? { file: open.mode.file } : { date: open.mode.date }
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
