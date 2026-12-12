import type { CSSProperties } from 'react'

// Shared look-and-feel tokens.

export const FONT = {
  /** Logo, headings, tier names. */
  rye: "'Rye', serif",
  /** Numbers and the answers caught on the pan. */
  ui: "'Oswald', 'Arial Narrow', sans-serif",
  /** Buttons and small labels: VT323, a terminal face (set about 1.4× larger than other faces: see VT). */
  label: "'VT323', 'Oswald', monospace",
  /** Prompts, slips, inputs. */
  elite: "'Special Elite', monospace",
} as const

/** VT323 is small for its size: label sizes are scaled by this, so callers give the visual size. */
export const VT = 1.4

/** A border made of four zero-blur shadows (top, bottom, left, right), so the corners stay notched. */
export const ring = (w: number, color: string) => `0 -${w}px 0 ${color}, 0 ${w}px 0 ${color}, -${w}px 0 0 ${color}, ${w}px 0 0 ${color}`

/** The hard drop shadow under panels. */
export const drop = (color = '#1a0f0b', y = 8) => `0 ${y}px 0 -3px ${color}`

/** The inset bottom edge that gives buttons their pressed-key look. */
export const key = (color: string, h: number) => `inset 0 -${h}px 0 ${color}`

/** A flat inner outline. */
export const inset = (w: number, color: string) => `inset 0 0 0 ${w}px ${color}`

export const shadow = (...parts: string[]) => parts.join(', ')

/** Small uppercase label. */
export const label = (color: string, size = 12): CSSProperties => ({ fontFamily: FONT.label, fontSize: Math.round(size * VT), fontWeight: 400, letterSpacing: 1.5, textTransform: 'uppercase', color })

export const buttonReset: CSSProperties = { border: 'none', padding: 0, margin: 0, fontFamily: FONT.label, textTransform: 'uppercase' }

/** Gold primary button: a thin (2 px) notched dark outline, in the manner of Wonderhop, and a darker bottom edge. */
export const goldButton: CSSProperties = {
  ...buttonReset,
  height: 52,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#f2b325',
  color: '#2a1a14',
  fontSize: 24,
  fontWeight: 400,
  letterSpacing: 2,
  boxShadow: shadow(ring(2, '#3a1a1e'), key('#c97a0e', 4)),
}

/** Dark secondary button: a thin (2 px) notched cream outline. */
export const darkButton: CSSProperties = {
  ...buttonReset,
  height: 52,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#1a0f0b',
  color: '#fbe8c0',
  fontSize: 21,
  fontWeight: 400,
  letterSpacing: 2,
  boxShadow: ring(2, '#e8d3a8'),
}

/** Parchment card (slips, tickets). */
export const parchment: CSSProperties = { background: 'var(--parchment, #f3dfb4)', color: '#3a1a1e', boxShadow: shadow(ring(2, '#7a4c22'), drop()) }

/** Walnut card (prompt, moves, result). */
export const walnut = (border = '#f2b325'): CSSProperties => ({ background: 'var(--grain-dark) 0 0 / 240px 44px, var(--walnut, #2a1a14)', boxShadow: shadow(ring(2, border), drop()) })

/** `hex` (#rrggbb) mixed toward `to` by `t` (0–1): a colour lit or shaded. */
export function mix(hex: string, to: string, t: number): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const a = rgb(hex)
  const b = rgb(to)
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('')}`
}

/** A primary button in another colour than gold (the result's Share, in the tier's colour). */
export const tintButton = (color: string): CSSProperties => ({
  ...goldButton,
  background: color,
  color: mix(color, '#1a0f0b', 0.82),
  boxShadow: shadow(ring(2, '#3a1a1e'), key(mix(color, '#3a1a1e', 0.35), 4)),
})

/** A bare icon button: just the pixel art (SoundButton, SettingsButton). */
export const iconButton = (size: number): CSSProperties => ({
  ...buttonReset,
  flex: 'none',
  position: 'relative',
  width: size,
  height: size,
  display: 'grid',
  placeItems: 'center',
  background: 'none',
  cursor: 'pointer',
})

/** A 9 × 9 pixel icon at whole pixels: 2 or 3 screen pixels each. */
export const iconSize = (size: number) => Math.max(2, Math.round((size * 0.7) / 9)) * 9

export const srOnly: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
}
