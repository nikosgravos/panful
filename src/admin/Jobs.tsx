import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api, dayLabel, LEVELS, type Job, type Scheduled } from './api'
import { useEscape } from './useEscape'

/** Background jobs: Claude designing or revising pans, and publishing. Newest first. */
export function Jobs({ jobs }: { jobs: Job[] }) {
  const [openId, setOpenId] = useState<string | null>(null)
  if (!jobs.length) return null
  return (
    <section className="panel jobs">
      <h3>Jobs</h3>
      {jobs.map((j) => (
        <div key={j.id} className={`job ${j.status}`}>
          <button className="job-head" onClick={() => setOpenId(openId === j.id ? null : j.id)}>
            <span className="job-kind">{j.kind === 'claude' ? '✦' : '⇪'}</span>
            <span className="job-title">{j.title}</span>
            <span className="job-status">{j.status === 'running' ? 'working…' : j.status}</span>
          </button>
          {(openId === j.id || j.status === 'running') && <Log job={j} />}
          {j.result && j.status !== 'running' && openId === j.id && <pre className="job-result">{j.result}</pre>}
        </div>
      ))}
    </section>
  )
}

function Log({ job }: { job: Job }) {
  const ref = useRef<HTMLPreElement>(null)
  useEffect(() => {
    ref.current?.scrollTo(0, ref.current.scrollHeight)
  }, [job.log.length])
  return (
    <pre ref={ref} className="job-log">
      {job.log.join('\n')}
    </pre>
  )
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  useEscape(onClose)
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}

/** Ask Claude Code (headless, with the panful-puzzle skill) to design a new pan. */
export function AskClaude({ forDate, onClose, onStarted }: { forDate?: string; onClose: () => void; onStarted: () => void }) {
  const [theme, setTheme] = useState('')
  const [level, setLevel] = useState('medium')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const start = async () => {
    setBusy(true)
    try {
      await api.claude(`${theme.trim()} (${level})${notes.trim() ? `. ${notes.trim()}` : ''}`, { forDate })
      onStarted()
    } catch (e) {
      alert((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <Modal title={forDate ? `✦ New pan for ${dayLabel(forDate)}` : '✦ New pan'} onClose={onClose}>
      <p className="modal-note">Claude builds the answer list if needed, designs and checks the pan, and leaves it in Drafts{forDate ? ' for you to drag onto the day' : ''}. Takes a few minutes.</p>
      <div className="row">
        <label className="grow">
          Theme
          <input autoFocus value={theme} onChange={(e) => setTheme(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && theme.trim() && !busy && start()} placeholder="volcanoes, 80s movies, Premier League clubs…" />
        </label>
        <label>
          Difficulty
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Guidance · optional
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="make Vesuvius a gold answer; no name-form filters" rows={2} />
      </label>
      <div className="modal-actions">
        <button className="btn-dark" onClick={onClose}>
          Cancel
        </button>
        <button className="btn-gold" disabled={!theme.trim() || busy} onClick={start}>
          Start panning
        </button>
      </div>
    </Modal>
  )
}

/** Lint, test, build, then commit the content and push (the site redeploys). */
export function Publish({ puzzles, today, onClose, onStarted }: { puzzles: Scheduled[]; today: string; onClose: () => void; onStarted: () => void }) {
  const [changes, setChanges] = useState<string[] | null>(null)
  const [message, setMessage] = useState('Update the puzzle schedule')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api.git().then((r) => setChanges(r.changes), (e: Error) => setChanges([`(git status failed: ${e.message})`]))
  }, [])
  const queued = puzzles.filter((p) => p.date > today).length
  const warned = puzzles.filter((p) => p.date >= today && p.warnings.length)
  const start = async () => {
    setBusy(true)
    try {
      await api.publish(message)
      onStarted()
    } catch (e) {
      alert((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <Modal title="Publish" onClose={onClose}>
      <p className="modal-note">
        Checks everything (lint, tests, fairness audit, build), then commits the pans and answer lists and pushes. The site updates in a minute or two. {queued} round{queued === 1 ? '' : 's'} queued after today.
      </p>
      {warned.length > 0 && (
        <div className="modal-warn">
          ⚠ {warned.map((p) => `#${p.number}`).join(', ')} {warned.length === 1 ? 'has' : 'have'} warnings (hover the pan to see them). They don't block publishing.
        </div>
      )}
      <pre className="modal-changes">{changes === null ? 'Checking…' : changes.length ? changes.join('\n') : 'Nothing to publish.'}</pre>
      <label>
        Commit message
        <input value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>
      <div className="modal-actions">
        <button className="btn-dark" onClick={onClose}>
          Cancel
        </button>
        <button className="btn-gold" disabled={busy || !changes?.length} onClick={start}>
          Publish
        </button>
      </div>
    </Modal>
  )
}
