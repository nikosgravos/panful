import type { CSSProperties } from 'react'

// Shared look-and-feel tokens. Panels are flat dark slate and buttons flat colour with a darker
// bottom edge, in the manner of Wonderhop: pixel-notched corners, but thin (2 px) borders, and a
// soft pixel font for buttons and small labels.

export const FONT = {
  /** Logo, headings, tier names. */
  rye: "'Rye', serif",
  /** Narrow sans for numbers and the answers caught on the pan. */
  ui: "'Oswald', 'Arial Narrow', sans-serif",
  /** Buttons and small labels: a soft pixel face. */
  pixel: "'Pixelify Sans', 'Oswald', 'Arial Narrow', sans-serif",
  /** Prompts, slips, inputs. */
  elite: "'Special Elite', monospace",
} as const

/** The slate the panels are made of, and its edges. */
export const SLATE = {
  /** A panel's face. */
  face: '#15262c',
  /** Wells set into a panel (the answer box, the round tokens). */
  well: '#0c181c',
  /** The dark edge round panels and wells. */
  edge: '#081114',
  /** The lit top edge of a panel. */
  lit: '#2c4950',
  /** Lines and outlines inside a panel. */
  line: '#3b5a61',
  /** Cream text and outlines (the dark buttons' border). */
  cream: '#efe2c4',
} as const

/** A border made of four zero-blur shadows (top, bottom, left, right), so the corners stay notched. */
export const ring = (w: number, color: string) => `0 -${w}px 0 ${color}, 0 ${w}px 0 ${color}, -${w}px 0 0 ${color}, ${w}px 0 0 ${color}`

/** The hard drop shadow under panels. */
export const drop = (color: string = SLATE.edge, y = 6) => `0 ${y}px 0 -2px ${color}`

/** The inset bottom edge that gives buttons their pressed-key look. */
export const key = (color: string, h: number) => `inset 0 -${h}px 0 ${color}`

/** A flat inner outline. */
export const inset = (w: number, color: string) => `inset 0 0 0 ${w}px ${color}`

export const shadow = (...parts: string[]) => parts.join(', ')

/** Small uppercase label, in the pixel face. */
export const label = (color: string, size = 12): CSSProperties => ({ fontFamily: FONT.pixel, fontSize: size, fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase', color })

export const buttonReset: CSSProperties = { border: 'none', padding: 0, margin: 0, fontFamily: FONT.pixel, textTransform: 'uppercase' }

/** Gold primary button: flat gold, a thin dark border and a darker bottom edge. */
export const goldButton: CSSProperties = {
  ...buttonReset,
  height: 52,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#f2b325',
  color: '#2a1a14',
  fontSize: 17,
  fontWeight: 600,
  letterSpacing: 1.5,
  boxShadow: shadow(ring(2, '#2a1a14'), key('#c98712', 4), 'inset 0 2px 0 #ffd76a'),
}

/** Dark secondary button: slate, a thin cream border and a darker bottom edge. */
export const darkButton: CSSProperties = {
  ...buttonReset,
  height: 52,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: SLATE.face,
  color: SLATE.cream,
  fontSize: 15,
  fontWeight: 500,
  letterSpacing: 1.5,
  boxShadow: shadow(ring(2, SLATE.cream), key(SLATE.edge, 3)),
}

/** A slate panel (the archive, the result), its border in `border`. */
export const panel = (border: string = SLATE.edge): CSSProperties => ({
  background: `var(--panel, ${SLATE.face})`,
  boxShadow: shadow(ring(2, border), `inset 0 2px 0 ${SLATE.lit}`, drop()),
})

export const srOnly: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
}
