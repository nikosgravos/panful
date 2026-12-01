import type { DragEvent } from 'react'

/** What's being dragged: a scheduled puzzle (by date) or a draft (by file). */
export type Drag = { type: 'puzzle'; date: string } | { type: 'draft'; file: string }

const MIME = 'application/x-panful'

export function dragStart(e: DragEvent, drag: Drag) {
  e.dataTransfer.setData(MIME, JSON.stringify(drag))
  e.dataTransfer.effectAllowed = 'move'
}

export function dragData(e: DragEvent): Drag | null {
  const raw = e.dataTransfer.getData(MIME)
  return raw ? (JSON.parse(raw) as Drag) : null
}
