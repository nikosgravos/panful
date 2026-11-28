import type { CSSProperties } from 'react'

// Shared look-and-feel tokens from the design files.

export const FONT = {
  /** Logo, headings, tier names. */
  rye: "'Rye', serif",
  /** Labels, HUD, buttons. */
  silk: "'Silkscreen', monospace",
  /** Prompts, slips, chips, inputs. */
  elite: "'Special Elite', monospace",
} as const

/**
 * A pixel border: four zero-blur shadows (top, bottom, left, right), so the corners stay notched.
 * Combine with `drop()` and `key()` via `shadow()`.
 */
export const ring = (w: number, color: string) => `0 -${w}px 0 ${color}, 0 ${w}px 0 ${color}, -${w}px 0 0 ${color}, ${w}px 0 0 ${color}`

/** The hard drop shadow under panels. */
export const drop = (color = '#1a0f0b', y = 8) => `0 ${y}px 0 -3px ${color}`

/** The inset bottom edge that gives buttons their pressed-key look. */
export const key = (color: string, h: number) => `inset 0 -${h}px 0 ${color}`

/** A flat inner outline. */
export const inset = (w: number, color: string) => `inset 0 0 0 ${w}px ${color}`

export const shadow = (...parts: string[]) => parts.join(', ')

/** Resets for <button>s that replace the design's <a> links. */
export const buttonReset: CSSProperties = { border: 'none', padding: 0, margin: 0, fontFamily: FONT.silk }

/** Gold primary button (HOLD, SHARE, SEE RESULT). */
export const goldButton: CSSProperties = {
  ...buttonReset,
  height: 52,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#f2b325',
  color: '#2a1a14',
  fontSize: 15,
  fontWeight: 700,
  letterSpacing: 2,
  boxShadow: shadow(ring(3, '#3a1a1e'), key('#c97a0e', 5)),
}

export const srOnly: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
}
