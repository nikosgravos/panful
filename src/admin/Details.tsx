import { useEffect, useState } from 'react'
import { AREAS, type TagTest, type TagValue } from '../engine'
import { api, dayLabel, pct, type Detail, type Found, type Played } from './api'
import { useEscape } from './useEscape'

const show = (v: TagValue | null) => (v === null ? '—' : Array.isArray(v) ? v.join(', ') : String(v))
const testText = (t: TagTest) => `${t.tag} ${t.op} ${show(t.value)}`

/** A round, read-only: its sieves, how the likeliest answers fare, and every answer in the vein. */
export function Details({ roundKey, onClose }: { roundKey: string; onClose: () => void }) {
  const [d, setD] = useState<Detail | null>(null)
  const [error, setError] = useState('')
  useEscape(onClose)
  useEffect(() => {
    api.round(roundKey).then(setD, (e: Error) => setError(e.message))
  }, [roundKey])

  return (
    <div className="dt-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dt" role="dialog" aria-modal="true" aria-label="Round details">
        <header className="dt-head">
          <h2>{d ? `Day #${d.number} · Round ${d.round} · ${dayLabel(d.date)}` : roundKey}</h2>
          {d && d.status !== 'queued' && <span className={`badge ${d.status}`}>{d.status === 'live' ? 'Live today' : 'Played'}</span>}
          <button className="btn-icon dt-x" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        {!d ? <div className="dt-wait">{error || 'Panning…'}</div> : <Body d={d} />}
      </div>
    </div>
  )
}

function Body({ d }: { d: Detail }) {
  const { puzzle: p, preview: pv } = d
  const rule = (k: number | null) => (k === null ? '' : p.filters[k].rule)
  return (
    <div className="dt-body">
      <section className="dt-hero">
        <div className="dt-prompt">{p.prompt}</div>
        <div className="dt-chips">
          <span className={`chip lvl-${p.difficulty}`}>{p.difficulty}</span>
          <span className="chip">{AREAS[p.area]?.name ?? p.area}</span>
          <span className="chip">
            {d.pool.title} · {d.pool.size} answers
          </span>
          {pv.difficulty && <span className={`chip ${pv.onTarget ? 'ok' : 'off'}`}>{pv.onTarget ? 'On target' : 'Off target'}</span>}
        </div>
        <div className="dt-vein">
          <span>Vein</span> {p.vein}
        </div>
        {pv.difficulty && (
          <div className="dt-stats">
            <Stat label="vein answers" value={String(pv.difficulty.size.value)} ok={pv.difficulty.size.verdict === 'on target'} />
            <Stat label="first answers strike" value={pct(pv.difficulty.vein.value)} ok={pv.difficulty.vein.verdict === 'on target'} />
            <Stat label="through sieve 1" value={pct(pv.difficulty.firstKeeps.value)} ok={pv.difficulty.firstKeeps.verdict === 'on target'} />
            <Stat label="well-known in vein" value={String(pv.difficulty.notable.value)} ok={pv.difficulty.notable.verdict === 'on target'} />
          </div>
        )}
        {d.warnings.length > 0 && (
          <ul className="dt-warn">
            {d.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="dt-col">
        <h3>The five sieves</h3>
        {p.filters.map((f, k) => {
          const s = pv.steps?.[k]
          return (
            <div key={k} className="sv">
              <div className="sv-top">
                <span className="sv-k">{k + 1}</span>
                <span className="sv-rule">{f.rule}</span>
                {s && <span className={`sv-keep ${s.inBand ? '' : 'off'}`}>{Math.round(s.keep * 100)}%</span>}
              </div>
              <div className="sv-test">
                {testText(f.test)}
                {f.ifMissing === 'fails' ? ' · blanks are caught' : ''}
              </div>
              {s && (
                <>
                  <div className="sv-bar">
                    <i style={{ width: `${Math.round(s.keep * 100)}%` }} />
                  </div>
                  <div className="sv-line">
                    {s.before} → {s.after} answers · {pct(s.stillIn)} of first answers still in
                  </div>
                  <div className="sv-line">
                    <b className="yes">through</b> {s.kept.map((a) => a.name).join(', ') || 'nobody'}
                  </div>
                  <div className="sv-line">
                    <b className="no">caught</b> {s.out.slice(0, 5).map((a) => a.name).join(', ') || 'nobody'}
                  </div>
                </>
              )}
            </div>
          )
        })}
        {pv.problems.length > 0 && (
          <ul className="dt-warn">
            {pv.problems.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="dt-col">
        <h3>
          The vein <span>{d.vein.length} answers</span>
        </h3>
        <div className="vein">
          {d.vein.map((a) => (
            <span key={a.name} className="nug" title={`${pct(a.share)} of first answers`}>
              {a.name}
            </span>
          ))}
          {!d.vein.length && <em>Nothing passes all five.</em>}
        </div>
        <Lookup roundKey={d.key} rules={p.filters.map((f) => f.rule)} />
        <h3>
          First answers <span>most picked, and where each is caught</span>
        </h3>
        <ol className="picks">
          {d.picks.map((a) => (
            <Pick key={a.name} a={a} rule={rule(a.caught)} />
          ))}
        </ol>
      </section>
    </div>
  )
}

function Stat({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className={`stat ${ok ? '' : 'off'}`}>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  )
}

function Pick({ a, rule }: { a: Played; rule: string }) {
  return (
    <li className={a.caught === null ? 'gold' : ''}>
      <span className="pk-name">{a.name}</span>
      <span className="pk-share">{pct(a.share)}</span>
      <span className="pk-fate">{a.caught === null ? '★ strikes the vein' : `✗ ${a.caught + 1} · ${rule}`}</span>
    </li>
  )
}

/** Any answer: which sieves it passes, and the facts they test. */
function Lookup({ roundKey, rules }: { roundKey: string; rules: string[] }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found[]>([])
  useEffect(() => {
    const t = setTimeout(() => {
      if (q.trim()) api.find(roundKey, q).then(setFound, () => setFound([]))
      else setFound([])
    }, 200)
    return () => clearTimeout(t)
  }, [q, roundKey])
  return (
    <div className="lookup">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try an answer…" aria-label="Try an answer" />
      {q.trim() !== '' && (
        <div className="lookup-list">
          {found.map((a) => (
            <div key={a.name} className="lk">
              <span className="lk-name">{a.name}</span>
              <span className="lk-fits">
                {a.passes.map((ok, k) => (
                  <i key={k} className={ok ? 'yes' : 'no'} title={`${rules[k]}: ${show(a.values[k])}`}>
                    {k + 1}
                  </i>
                ))}
              </span>
              <span className="lk-fate">{a.caught === null ? '★ vein' : `caught at ${a.caught + 1}`}</span>
            </div>
          ))}
          {!found.length && <div className="lk-none">Not on the list: “{q}” wouldn't count.</div>}
        </div>
      )}
    </div>
  )
}
