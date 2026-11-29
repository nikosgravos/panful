import { DIFFICULTY, type Difficulty } from '../engine'
import { label } from './pixel'

/** Difficulty colours, on dark and on parchment backgrounds. */
const COLOR: Record<Difficulty, { dark: string; light: string }> = {
  easy: { dark: '#9be3a0', light: '#1f5a2a' },
  medium: { dark: '#ffd34d', light: '#7a5a0a' },
  hard: { dark: '#ff9a7a', light: '#a1301f' },
  expert: { dark: '#d9a6ff', light: '#5a2a8a' },
}

/** A small tag naming a puzzle's difficulty ("Easy"), with that many filled pips out of four. */
export function DifficultyTag({ level = 'medium', on = 'dark' }: { level?: Difficulty; on?: 'dark' | 'light' }) {
  const color = COLOR[level][on]
  const filled = (['easy', 'medium', 'hard', 'expert'] as const).indexOf(level) + 1
  return (
    <span aria-label={`Difficulty: ${DIFFICULTY[level].label}`} style={{ ...label(color, 10), display: 'inline-flex', alignItems: 'center', gap: 5, letterSpacing: 1, whiteSpace: 'nowrap' }}>
      <span aria-hidden style={{ display: 'inline-flex', gap: 2 }}>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} style={{ width: 6, height: 6, background: i <= filled ? color : 'transparent', boxShadow: `inset 0 0 0 1px ${color}` }} />
        ))}
      </span>
      {DIFFICULTY[level].label}
    </span>
  )
}
