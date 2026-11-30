import { useEffect, useMemo, useState } from 'react'
import type { Filter, TagScalar, TagTest, TagValue } from '../engine'
import { addDays, api, dayLabel, LEVELS, pct, type Draft, type Found, type PoolInfo, type Preview, type TagInfo } from './api'
import { fillCopy, opsFor, words } from './copy'
import { useEscape } from './useEscape'

/** Pans are made by Claude; the editor tweaks a draft or a scheduled pan, or sends it back to Claude. */
export type EditorMode = { kind: 'draft'; file: string } | { kind: 'scheduled'; date: string; number: number; released: boolean }

interface Props {
  initial: Draft
  mode: EditorMode
  pools: PoolInfo[]
  today: string
  isTaken: (date: string) => boolean
  onClose: () => void
  onDone: (msg: string) => void
  onRevise: (request: string) => void
}

/** Whether an answer's tags pass a test (as the engine decides it). */
function fits(tags: Record<string, TagValue>, t: TagTest) {
  const v = tags[t.tag]
  if (v === undefined) return false
  if (t.op === 'includes') return Array.isArray(v) && v.includes(String(t.value))
  if (t.op === 'excludes') return Array.isArray(v) && !v.includes(String(t.value))
  if (Array.isArray(v)) return false
  switch (t.op) {
    case '==':
      return v === t.value
    case '!=':
      return v !== t.value
    case '<':
      return typeof v === 'number' && v < Number(t.value)
    case '<=':
      return typeof v === 'number' && v <= Number(t.value)
    case '>':
      return typeof v === 'number' && v > Number(t.value)
    case '>=':
      return typeof v === 'number' && v >= Number(t.value)
    default:
      return false
  }
}

export function Editor({ initial, mode, pools, today, isTaken, onClose, onDone, onRevise }: Props) {
  const [draft, setDraft] = useState<Draft>(initial)
  const [dirty, setDirty] = useState(false)
  const [date, setDate] = useState(() => {
    let d = addDays(today, 1)
    while (isTaken(d)) d = addDays(d, 1)
    return d
  })
  const [preview, setPreview] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState('')
  const pool = pools.find((p) => p.id === draft.poolId)
  const previewDate = mode.kind === 'scheduled' ? mode.date : date

  const change = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }))
    setDirty(true)
  }
  const setFilter = (k: number, f: Filter) => change({ filters: draft.filters.map((g, i) => (i === k ? f : g)) })
  const moveFilter = (k: number, by: number) => {
    const fs = [...draft.filters]
    ;[fs[k], fs[k + by]] = [fs[k + by], fs[k]]
    change({ filters: fs })
  }

  // Live preview, a moment after the last change.
  useEffect(() => {
    const t = setTimeout(() => {
      api.preview(draft, previewDate).then(setPreview, (e: Error) => setPreview({ problems: [e.message] }))
    }, 350)
    return () => clearTimeout(t)
  }, [draft, previewDate])

  const close = () => (!dirty || confirm('Close without saving?')) && onClose()
  useEscape(close)
  const run = async (fn: () => Promise<string>) => {
    setBusy(true)
    try {
      onDone(await fn())
    } catch (e) {
      alert((e as Error).message)
      setBusy(false)
    }
  }
  const revise = () => {
    if (!ask.trim()) return
    if (dirty && !confirm('Your unsaved edits will be lost: Claude works from the saved file. Continue?')) return
    if (mode.kind === 'scheduled' && mode.released && !confirm('Players have already seen this pan. Let Claude change it anyway?')) return
    onRevise(ask.trim())
  }

  return (
    <div className="ed-back">
      <div className="ed" role="dialog" aria-modal="true" aria-label="Edit pan">
        <header className="ed-head">
          <h2>{mode.kind === 'scheduled' ? `Pan #${mode.number} · ${dayLabel(mode.date)}` : `Draft · ${mode.file.replace('drafts/', '')}`}</h2>
          {mode.kind === 'scheduled' && mode.released && <span className="badge-warn">Released</span>}
          <button className="btn-icon ed-x" onClick={close} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="ed-body">
          <div className="ed-form">
            <div className="ed-ask">
              <span>✦</span>
              <input value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && revise()} placeholder="Ask Claude to change it: make it easier, swap filter 3 for an award, new ending…" />
              <button className="btn-gold sm" disabled={!ask.trim()} onClick={revise}>
                Revise
              </button>
            </div>
            <div className="row">
              <label className="grow">
                Prompt
                <input value={draft.prompt} onChange={(e) => change({ prompt: e.target.value })} />
              </label>
              <label>
                List
                <select value={draft.poolId} onChange={(e) => change({ poolId: e.target.value })}>
                  {!pool && <option value={draft.poolId}>{draft.poolId}</option>}
                  {pools.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Level
                <select value={draft.difficulty} onChange={(e) => change({ difficulty: e.target.value as Draft['difficulty'] })}>
                  {LEVELS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="row">
              <label className="grow">
                Vein
                <input value={draft.vein} onChange={(e) => change({ vein: e.target.value })} />
              </label>
              <label className="w-xs" title="How concentrated picks are on famous answers (default 3)">
                Pick power
                <input type="number" step="0.25" value={draft.popPower ?? ''} placeholder="3" onChange={(e) => change({ popPower: e.target.value ? Number(e.target.value) : undefined })} />
              </label>
            </div>
            {pool && <Lookup poolId={pool.id} filters={draft.filters} />}
            {draft.filters.map((f, k) => (
              <FilterForm key={k} k={k} f={f} tags={pool?.tags ?? []} onChange={(g) => setFilter(k, g)} onMove={(by) => moveFilter(k, by)} />
            ))}
            {pool && (
              <details className="ed-pool">
                <summary>
                  {pool.title} · {pool.size.toLocaleString()} answers · built {pool.built}
                </summary>
                <p>{pool.rules}</p>
              </details>
            )}
          </div>
          <PreviewPanel p={preview} />
        </div>
        <footer className="ed-foot">
          {mode.kind === 'scheduled' ? (
            <button className="btn-gold" disabled={busy || !dirty} onClick={() => (!mode.released || confirm('Players have already seen this pan. Change it anyway?')) && run(async () => (await api.updatePuzzle(mode.date, draft), `Saved pan #${mode.number}`))}>
              Save changes
            </button>
          ) : (
            <>
              <button className="btn-text danger" disabled={busy} onClick={() => confirm('Delete this draft?') && run(async () => (await api.deleteDraft(mode.file), 'Draft deleted'))}>
                Delete draft
              </button>
              <button className="btn-dark" disabled={busy || !dirty} onClick={() => run(async () => `Saved ${(await api.saveDraft(draft, mode.file)).file}`)}>
                Save
              </button>
              <span className="ed-on">
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                {isTaken(date) && <em>taken</em>}
              </span>
              <button
                className="btn-gold"
                disabled={busy || !!preview?.problems.length || isTaken(date)}
                onClick={() =>
                  run(async () => {
                    await api.saveDraft(draft, mode.file)
                    await api.scheduleFile(mode.file, date)
                    return `Scheduled “${draft.prompt}” for ${dayLabel(date)}`
                  })
                }
              >
                Schedule
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  )
}

function FilterForm({ k, f, tags, onChange, onMove }: { k: number; f: Filter; tags: TagInfo[]; onChange: (f: Filter) => void; onMove: (by: number) => void }) {
  const info = tags.find((t) => t.tag === f.test.tag)
  const ops = opsFor(info?.kind)
  const setTest = (t: Partial<TagTest>) => onChange({ ...f, test: { ...f.test, ...t } })
  const pickTag = (tag: string) => {
    const i = tags.find((t) => t.tag === tag)
    const value: TagScalar = i?.kind === 'boolean' ? true : i?.kind === 'number' ? (i.median ?? 0) : String(i?.values?.[0]?.value ?? '')
    onChange({ ...f, test: { tag, op: opsFor(i?.kind)[0], value } })
  }
  const hint = !info
    ? ''
    : info.kind === 'number'
      ? `${info.min}–${info.max} · median ${info.median}`
      : (info.values ?? [])
          .slice(0, 6)
          .map((v) => `${v.value} ${v.count}`)
          .join(' · ')
  return (
    <fieldset className="flt">
      <div className="flt-head">
        <span className="flt-k">{k + 1}</span>
        <input className="flt-label" value={f.label} onChange={(e) => onChange({ ...f, label: e.target.value })} placeholder={info ? words(info.tag) : 'Label'} aria-label="Label" />
        <span className="flt-pay">+{(k + 1) * 100}</span>
        <button className="btn-icon xs" disabled={k === 0} onClick={() => onMove(-1)} title="Move up">
          ↑
        </button>
        <button className="btn-icon xs" disabled={k === 4} onClick={() => onMove(1)} title="Move down">
          ↓
        </button>
      </div>
      <div className="row">
        <select className="grow" value={f.test.tag} onChange={(e) => pickTag(e.target.value)} aria-label="Fact">
          <option value="">fact…</option>
          {tags.map((t) => (
            <option key={t.tag} value={t.tag}>
              {t.tag} ({Math.round(t.coverage * 100)}%)
            </option>
          ))}
        </select>
        <select className="w-xs" value={f.test.op} onChange={(e) => setTest({ op: e.target.value as TagTest['op'] })} aria-label="Operator">
          {ops.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <ValueInput info={info} value={f.test.value} onChange={(value) => setTest({ value })} />
        <span className="flt-hint" title={hint}>
          {hint}
        </span>
      </div>
      <div className="row sides">
        <label className="grow pass">
          Stays in
          <input value={f.sides.pass} onChange={(e) => onChange({ ...f, sides: { ...f.sides, pass: e.target.value } })} />
        </label>
        <label className="grow fail">
          Knocked out
          <input value={f.sides.fail} onChange={(e) => onChange({ ...f, sides: { ...f.sides, fail: e.target.value } })} />
        </label>
      </div>
      <div className="row">
        <label className="grow">
          History
          <input value={f.text} onChange={(e) => onChange({ ...f, text: e.target.value })} />
        </label>
        <label className="grow">
          Receipt
          <input value={f.receipt} onChange={(e) => onChange({ ...f, receipt: e.target.value })} />
        </label>
      </div>
      <div className="row small">
        <label className="check">
          <input type="checkbox" checked={f.ifMissing === 'fails'} onChange={(e) => onChange({ ...f, ifMissing: e.target.checked ? 'fails' : undefined, missingReceipt: e.target.checked ? f.missingReceipt : undefined })} />
          No data means it fails
        </label>
        {f.ifMissing === 'fails' && <input className="grow" value={f.missingReceipt ?? ''} onChange={(e) => onChange({ ...f, missingReceipt: e.target.value || undefined })} placeholder="Receipt for those, e.g. {answer} is still alive." />}
        <button className="btn-text" disabled={!f.test.tag} onClick={() => onChange(fillCopy(f))} title="Fill the empty text fields from the test">
          Fill empty copy
        </button>
      </div>
    </fieldset>
  )
}

function ValueInput({ info, value, onChange }: { info?: TagInfo; value: TagScalar; onChange: (v: TagScalar) => void }) {
  if (info?.kind === 'boolean' || typeof value === 'boolean')
    return (
      <select className="w-sm" value={String(value)} onChange={(e) => onChange(e.target.value === 'true')} aria-label="Value">
        <option value="true">true</option>
        <option value="false">false</option>
      </select>
    )
  if (info?.kind === 'number') return <input className="w-sm" type="number" value={Number(value)} onChange={(e) => onChange(Number(e.target.value))} aria-label="Value" />
  const id = `vals-${info?.tag ?? 'x'}`
  return (
    <>
      <input className="w-sm" list={id} value={String(value)} onChange={(e) => onChange(e.target.value)} aria-label="Value" />
      <datalist id={id}>
        {(info?.values ?? []).map((v) => (
          <option key={String(v.value)} value={String(v.value)}>
            {v.count} answers
          </option>
        ))}
      </datalist>
    </>
  )
}

/** Look up answers in the pool: their tags, and which filters they pass. */
function Lookup({ poolId, filters }: { poolId: string; filters: Filter[] }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found[]>([])
  useEffect(() => {
    const t = setTimeout(() => {
      if (q.trim()) api.find(poolId, q).then(setFound, () => setFound([]))
      else setFound([])
    }, 250)
    return () => clearTimeout(t)
  }, [q, poolId])
  const used = useMemo(() => new Set(filters.map((f) => f.test.tag).filter(Boolean)), [filters])
  return (
    <div className="lookup">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Look up an answer: which filters does it pass?" />
      {q.trim() !== '' && (
        <div className="lookup-list">
          {found.map((a) => (
            <div key={a.id} className="lk">
              <span className="lk-name">{a.name}</span>
              <span className="lk-fits">
                {filters.map((f, k) => (
                  <i key={k} className={!f.test.tag ? 'na' : fits(a.tags, f.test) ? 'yes' : 'no'} title={f.label || `filter ${k + 1}`}>
                    {k + 1}
                  </i>
                ))}
              </span>
              <span className="lk-tags">
                {Object.entries(a.tags)
                  .filter(([t]) => used.has(t))
                  .map(([t, v]) => `${t} ${Array.isArray(v) ? v.join('/') : String(v)}`)
                  .join(' · ')}
              </span>
            </div>
          ))}
          {!found.length && <div className="lk-none">No match: “{q}” would be “not in today's pool”.</div>}
        </div>
      )}
    </div>
  )
}

function PreviewPanel({ p }: { p: Preview | null }) {
  if (!p) return <aside className="pv">Panning…</aside>
  if (p.problems.length) {
    // "filter 2: missing "label"" ×5 → "Filter 2 needs: label, text, …"
    const missing = new Map<string, string[]>()
    const other: string[] = []
    for (const x of p.problems) {
      const m = /^filter (\d+): missing "?([\w.]+)"?/.exec(x)
      if (m) missing.set(m[1], [...(missing.get(m[1]) ?? []), m[2].replace('test.tag', 'a fact to test').replace('sides.', '')])
      else other.push(x)
    }
    return (
      <aside className="pv">
        <div className="pv-slip">
          <div className="pv-cap">Not ready yet</div>
          <ul className="pv-problems">
            {other.map((x) => (
              <li key={x}>{x}</li>
            ))}
            {[...missing].map(([k, fields]) => (
              <li key={k}>
                Filter {k} needs: {fields.join(', ')}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    )
  }
  const d = p.difficulty!
  const fr = p.freshness!
  const b = p.balance!
  const why = !b.allInBand ? 'Lopsided' : !b.mixed ? 'Predictable' : !b.wordingOk ? 'Fix wording' : d.strike.verdict !== 'on target' ? d.strike.verdict : d.atClaim.verdict !== 'on target' ? 'Too easy' : 'Check filter 1'
  const metric = (label: string, value: number, wants: string, ok: boolean) => (
    <div className={`pv-metric ${ok ? 'ok' : 'off'}`}>
      <b>{pct(value)}</b>
      <span>{label}</span>
      <small>wants {wants}</small>
    </div>
  )
  return (
    <aside className="pv">
      <div className={`pv-verdict ${p.onTarget ? 'ok' : 'off'}`}>
        <div className="pv-verdict-top">
          <span className="pv-level">{d.level}</span>
          <span className="stamp-big">{p.onTarget ? 'On target' : why}</span>
        </div>
        <div className="pv-metrics">
          {metric('strike gold', d.strike.value, `${pct(d.strike.min)}–${pct(d.strike.max)}`, d.strike.verdict === 'on target')}
          {metric('survive filter 1', d.firstKeeps.value, `${pct(d.firstKeeps.min)}+`, d.firstKeeps.verdict === 'on target')}
          {metric('reach the Jumper', d.atClaim.value, `≤ ${pct(d.atClaim.max)}`, d.atClaim.verdict === 'on target')}
        </div>
        <div className={`pv-balance ${b.ok ? 'ok' : 'off'}`}>
          {b.ok ? '✓ Coin flips: ' : '⚠ '}
          {!b.allInBand ? 'some splits are lopsided (aim 35–65%)' : !b.mixed ? `the bigger side stays at ${b.bigger}/5 filters; mix it` : !b.wordingOk ? 'a side is worded as "not X"' : `every split is even, bigger side stays ${b.bigger}/5`}
        </div>
      </div>
      <div className="pv-slip">
        <div className="pv-cap">The sieve · split of the panners still in</div>
        {p.steps!.map((s, k) => (
          <div key={k} className="pv-step">
            <div className="pv-row">
              <span className="pv-k">{k + 1}</span>
              <span className="pv-label">{s.label}</span>
              <span className={`pv-split ${s.balanced ? 'ok' : 'off'}`}>
                {Math.round(s.keep * 100)} / {Math.round((1 - s.keep) * 100)}
              </span>
            </div>
            <div className="pv-sides">
              <span className="pv-side pass" style={{ flexGrow: Math.max(0.08, s.keep) }} title={s.sides.pass}>
                ✓ {s.sides.pass}
              </span>
              <span className="pv-side fail" style={{ flexGrow: Math.max(0.08, 1 - s.keep) }} title={s.sides.fail}>
                ✗ {s.sides.fail}
              </span>
            </div>
            <div className="pv-out">
              {s.keep >= 0.5 ? 'bigger' : 'smaller'} side stays · {s.before.toLocaleString()} → {s.after.toLocaleString()}
              {s.missing ? ` (${s.missing} lack it)` : ''} · {pct(s.stillIn)} still in
            </div>
            <div className="pv-out">
              <span className="pv-in">in: {s.kept.map((a) => a.name).join(', ')}</span> · out: {s.out.slice(0, 4).map((a) => a.name).join(', ') || 'nobody'}
            </div>
            {s.wording.map((w) => (
              <div key={w} className="pv-warn">
                ⚠ {w}
              </div>
            ))}
          </div>
        ))}
        <div className="pv-end">
          <div>
            <span className="tag-trap">Claim Jumper</span> {p.trap ? p.trap.name : 'nobody fits all five'}
          </div>
          <div>
            <span className="tag-gold">Gold {p.gold!.count}</span> {p.gold!.names.slice(0, 14).join(', ') || 'none'}
          </div>
        </div>
      </div>
      <div className={`pv-fresh ${fr.ok ? 'ok' : 'off'}`}>
        <b>{fr.ok ? 'Fresh' : 'Needs a refresh'}</b> · {fr.fresh}/5 new · {fr.kinds.length} kinds · {fr.timePlace} dates/places
        {(fr.notes.length > 0 || fr.filters.some((f) => f.verdict !== 'fresh')) && (
          <ul>
            {fr.filters
              .filter((f) => f.verdict !== 'fresh')
              .map((f) => (
                <li key={f.k}>
                  {f.k + 1}. {f.label}: {f.verdict.toLowerCase()} ({f.where.join(', ')})
                </li>
              ))}
            {fr.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </div>
      {p.verify && p.verify.length > 0 && (
        <details className="pv-verify">
          <summary>Verify online · {p.verify.length} deciding facts</summary>
          <ul>
            {p.verify.map((v) => (
              <li key={v.name}>
                <b>{v.name}</b> {v.why}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="pv-picked">Most picked: {p.mostPicked!.map((a) => `${a.name} ${pct(a.share)}`).join(' · ')}</div>
    </aside>
  )
}
