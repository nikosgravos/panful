import { useEffect, useMemo, useState } from 'react'
import { evaluateTagTest, type Answer, type Filter, type TagScalar, type TagTest, type TagValue } from '../engine'
import { addDays, api, AREA_IDS, dayLabel, LEVELS, pct, type Draft, type Found, type PoolInfo, type Preview, type TagInfo } from './api'
import { fillCopy, opsFor, words } from './copy'
import { useEscape } from './useEscape'

/** Pans are made by Claude; the editor tweaks a draft or a scheduled pan, or sends it back to Claude. */
export type EditorMode = { kind: 'draft'; file: string } | { kind: 'scheduled'; key: string; date: string; round: number; number: number; released: boolean }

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

/** Whether an answer's tags pass a test, as the engine decides it (numbers typed as text count). */
const NUMERIC = ['<', '<=', '>', '>=']
const fits = (tags: Record<string, TagValue>, t: TagTest) => evaluateTagTest({ tags } as Answer, NUMERIC.includes(t.op) ? { ...t, value: Number(t.value) } : t)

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
  const previewDate = mode.kind === 'scheduled' ? mode.key : date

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
          <h2>{mode.kind === 'scheduled' ? `Day #${mode.number} · round ${mode.round} · ${dayLabel(mode.date)}` : `Draft · ${mode.file.replace('drafts/', '')}`}</h2>
          {mode.kind === 'scheduled' && mode.released && <span className="badge-warn">Released</span>}
          <button className="btn-icon ed-x" onClick={close} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="ed-body">
          <div className="ed-form">
            <div className="ed-ask">
              <span>✦</span>
              <input value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && revise()} placeholder="Ask Claude to change it: make it easier, swap sieve 3 for an award, clearer rules…" />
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
                Area
                <select value={draft.area ?? ''} onChange={(e) => change({ area: e.target.value as Draft['area'] })}>
                  {!draft.area && <option value="">—</option>}
                  {AREA_IDS.map((a) => (
                    <option key={a}>{a}</option>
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
            <button className="btn-gold" disabled={busy || !dirty} onClick={() => (!mode.released || confirm('Players have already seen this pan. Change it anyway?')) && run(async () => (await api.updatePuzzle(mode.key, draft), `Saved day #${mode.number}, round ${mode.round}`))}>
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
                {isTaken(date) && <em>full</em>}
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
        <input className="flt-label" value={f.rule} onChange={(e) => onChange({ ...f, rule: e.target.value })} placeholder={info ? `Rule, e.g. ${words(info.tag)}` : 'Rule'} aria-label="Rule" />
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
      <div className="row small">
        <label className="check">
          <input type="checkbox" checked={f.ifMissing === 'fails'} onChange={(e) => onChange({ ...f, ifMissing: e.target.checked ? 'fails' : undefined })} />
          No data means it's caught
        </label>
        <button className="btn-text" disabled={!f.test.tag || !!f.rule.trim()} onClick={() => onChange(fillCopy(f))} title="Write a rule from the test">
          Fill the rule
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

/** Look up answers in the pool: their tags, and which sieves they pass. */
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
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Look up an answer: which sieves does it pass?" />
      {q.trim() !== '' && (
        <div className="lookup-list">
          {found.map((a) => (
            <div key={a.id} className="lk">
              <span className="lk-name">{a.name}</span>
              <span className="lk-fits">
                {filters.map((f, k) => (
                  <i key={k} className={!f.test.tag ? 'na' : fits(a.tags, f.test) ? 'yes' : 'no'} title={f.rule || `sieve ${k + 1}`}>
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
    return (
      <aside className="pv">
        <div className="pv-slip">
          <div className="pv-cap">Not ready yet</div>
          <ul className="pv-problems">
            {p.problems.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </aside>
    )
  }
  const d = p.difficulty!
  const fr = p.freshness!
  const sh = p.shape!
  const off = (['vein', 'firstKeeps', 'notable', 'famous'] as const).find((k) => d[k].verdict !== 'on target')
  const why = p.repeats?.length ? 'Repeats a question' : !sh.allInBand ? 'Check a sieve' : !sh.broadFirst ? 'Broad first' : !sh.shortRules ? 'Shorter rules' : off ? d[off].verdict : 'Check it'
  const metric = (label: string, value: string, wants: string, ok: boolean) => (
    <div className={`pv-metric ${ok ? 'ok' : 'off'}`}>
      <b>{value}</b>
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
          {metric('first answers in the vein', pct(d.vein.value), `${pct(d.vein.min)}–${pct(d.vein.max)}`, d.vein.verdict === 'on target')}
          {metric('through sieve 1', pct(d.firstKeeps.value), `${pct(d.firstKeeps.min)}+`, d.firstKeeps.verdict === 'on target')}
          {metric('well-known in the vein', String(d.notable.value), `${d.notable.min}+`, d.notable.verdict === 'on target')}
          {metric('top 10 in the vein', String(d.famous.value), `≤ ${d.famous.max}`, d.famous.verdict === 'on target')}
        </div>
        <div className={`pv-balance ${sh.ok && !p.repeats?.length ? 'ok' : 'off'}`}>
          {sh.ok && !p.repeats?.length ? '✓ Broad first, narrowing steadily' : `⚠ ${[...(p.repeats ?? []), !sh.allInBand && 'a sieve lets through under 15% or over 85%', !sh.broadFirst && 'a broad sieve sits under a sharp one', !sh.shortRules && 'a rule is over 30 characters'].filter(Boolean).join('; ')}`}
        </div>
      </div>
      <div className="pv-slip">
        <div className="pv-cap">The sluice · share of first answers each sieve lets through</div>
        {p.steps!.map((s, k) => (
          <div key={k} className="pv-step">
            <div className="pv-row">
              <span className="pv-k">{k + 1}</span>
              <span className="pv-label">{s.rule}</span>
              <span className={`pv-split ${s.inBand ? 'ok' : 'off'}`}>{Math.round(s.keep * 100)}%</span>
            </div>
            <div className="pv-sides">
              <span className="pv-side pass" style={{ flexGrow: Math.max(0.08, s.keep) }}>
                ✓ through
              </span>
              <span className="pv-side fail" style={{ flexGrow: Math.max(0.08, 1 - s.keep) }}>
                ✗ caught
              </span>
            </div>
            <div className="pv-out">
              {s.before.toLocaleString()} → {s.after.toLocaleString()}
              {s.missing ? ` (${s.missing} lack it)` : ''} · {pct(s.stillIn)} still in
            </div>
            <div className="pv-out">
              <span className="pv-in">through: {s.kept.map((a) => a.name).join(', ')}</span> · caught: {s.out.slice(0, 4).map((a) => a.name).join(', ') || 'nobody'}
            </div>
          </div>
        ))}
        <div className="pv-end">
          <div>
            <span className="tag-trap">Favourite</span> {p.favourite ? p.favourite.name : 'no vein'}
          </div>
          <div>
            <span className="tag-gold">Vein {p.vein!.count}</span> {p.vein!.names.slice(0, 14).join(', ') || 'none'}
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
                  {f.k + 1}. {f.rule}: {f.verdict.toLowerCase()} ({f.where.join(', ')})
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
