import { useState } from 'react'
import type { DraftFile } from './api'
import { dragData, dragStart, type Drag } from './drag'

/** Drafts waiting to be scheduled. Drag one onto a day; drag a pan here to unschedule it. */
export function Tray({ drafts, onDrop, onOpen }: { drafts: DraftFile[]; onDrop: (drag: Drag) => void; onOpen: (d: DraftFile) => void }) {
  const [over, setOver] = useState(false)
  return (
    <section
      className={`panel tray ${over ? 'over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const drag = dragData(e)
        if (drag) onDrop(drag)
      }}
    >
      <h3>
        Drafts <span>{drafts.length}</span>
      </h3>
      {!drafts.length && <p className="tray-empty">Empty. Ask Claude for a new pan, or drag a pan here to unschedule it.</p>}
      {drafts.map((d) => (
        <div key={d.file} className={`slip lvl-${d.draft?.difficulty ?? 'none'}`} draggable={!!d.draft} onDragStart={(e) => dragStart(e, { type: 'draft', file: d.file })} onClick={() => onOpen(d)} title={d.problems.join('\n') || 'Ready: drag it onto a day'}>
          <div className="slip-top">
            <span className="lvl-dot" />
            <span className="slip-lvl">{d.draft?.difficulty ?? '?'}</span>
            {d.problems.length > 0 ? <span className="slip-warn">unfinished</span> : <span className="slip-ok">ready</span>}
          </div>
          <div className="slip-prompt">{d.draft?.prompt || '(no prompt yet)'}</div>
          <div className="slip-meta">{d.draft?.vein || d.file.replace('drafts/', '')}</div>
        </div>
      ))}
    </section>
  )
}
