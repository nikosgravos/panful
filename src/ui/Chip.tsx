import type { ReactNode } from 'react'
import { FONT, ring } from './pixel'

export interface ChipProps {
  children: ReactNode
  onClick: () => void
  /** Selected state in the re-pan picker. Omit for plain autocomplete chips. */
  selected?: boolean
}

/** Parchment answer chip (autocomplete and the re-pan picker). */
export function Chip({ children, onClick, selected }: ChipProps) {
  const on = selected === true
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected === undefined ? undefined : on}
      style={{
        minHeight: 40,
        padding: '0 12px',
        border: 'none',
        background: on ? '#ffd34d' : '#f3dfb4',
        color: '#3a1a1e',
        fontFamily: FONT.elite,
        fontSize: 16,
        boxShadow: ring(2, on ? '#3a1a1e' : '#7a4c22'),
      }}
    >
      {children}
    </button>
  )
}
