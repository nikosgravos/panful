import type { DragEvent } from 'react'

/** A scheduled round being dragged, by its key. */
const MIME = 'application/x-panful-round'

export function dragStart(e: DragEvent, key: string) {
  e.dataTransfer.setData(MIME, key)
  e.dataTransfer.effectAllowed = 'move'
}

export function dragData(e: DragEvent): string | null {
  return e.dataTransfer.getData(MIME) || null
}
