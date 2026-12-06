// Drawing helpers shared by the scene: shapes, gradients, light.

export type Pt = [number, number]
export type G = CanvasRenderingContext2D

export const INK = '#1e120a'


export const makeCanvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c }
export const hash = (n: number) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s) }
export const rng = (a: number) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296 }
export const smooth = (e0: number, e1: number, v: number) => { const k = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return k * k * (3 - 2 * k) }

/** '#rrggbb' → 'r,g,b', parsed once per colour. */
const channels = new Map<string, string>()
const rgbOf = (hex: string) => {
  let c = channels.get(hex)
  if (c === undefined) channels.set(hex, (c = `${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)}`))
  return c
}
/** '#rrggbb' + alpha → rgba() string. */
export const rgba = (hex: string, a: number) => `rgba(${rgbOf(hex)},${a})`

// ---- path helpers ---------------------------------------------------------------------------
/** Closed polygon with corners rounded to radius r. */
export function roundPoly(g: G, pts: Pt[], r: number) {
  const n = pts.length
  g.beginPath()
  g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2)
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; g.arcTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, r) }
  g.closePath()
}
/** Smooth curve through points (Catmull-Rom as Béziers); `closed` makes a blob. */
export function curve(g: G, pts: Pt[], closed = false, move = true) {
  const n = pts.length, at = (i: number) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]
  if (move) g.moveTo(pts[0][0], pts[0][1])
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
    g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1])
  }
  if (closed) g.closePath()
}
export function blob(g: G, pts: Pt[]) { g.beginPath(); curve(g, pts, true) }
export function ellipse(g: G, cx: number, cy: number, rx: number, ry: number, rot = 0) { g.beginPath(); g.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2) }
/** Linear gradient from a list of colors, evenly spaced. */
export function lin(g: G, x0: number, y0: number, x1: number, y1: number, cols: string[]) { const gr = g.createLinearGradient(x0, y0, x1, y1); cols.forEach((c, i) => gr.addColorStop(i / Math.max(1, cols.length - 1), c)); return gr }
export function rad(g: G, x: number, y: number, r: number, cols: [number, string][]) { const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(0.1, r)); cols.forEach(([s, c]) => gr.addColorStop(s, c)); return gr }
/** The glow's falloff, as a share of its strength at the centre. */
const GLOW_STOPS: [number, number][] = [[0, 1], [0.35, 0.55], [0.7, 0.18], [1, 0]]
/** A soft light: radial falloff, drawn with 'screen' so it brightens. Painted with a gradient each time: for pictures drawn once and kept. */
export function glowExact(g: G, x: number, y: number, r: number, hex: string, a: number, mode: GlobalCompositeOperation = 'screen') {
  g.save(); g.globalCompositeOperation = mode
  g.fillStyle = rad(g, x, y, r, GLOW_STOPS.map(([s, k]) => [s, rgba(hex, a * k)]))
  g.fillRect(x - r, y - r, r * 2, r * 2)
  g.restore()
}

/**
 * Radial falloffs painted once at full strength (256 px across) and stretched over each light,
 * faded by globalAlpha: the same picture as a gradient built every frame (its stops all scale with
 * the strength), without building one. Keyed by colour and falloff.
 */
const sprites = new Map<string, CanvasImageSource>()
export function falloff(stops: readonly (readonly [number, string, number])[]): CanvasImageSource {
  const key = stops.join(';')
  let s = sprites.get(key)
  if (!s) {
    const N = 256, c = makeCanvas(N, N), b = c.getContext('2d')!
    b.fillStyle = rad(b, N / 2, N / 2, N / 2, stops.map(([at, hex, k]) => [at, rgba(hex, k)]))
    b.fillRect(0, 0, N, N)
    sprites.set(key, (s = c))
  }
  return s
}
/** Draws a falloff sprite over the square of radius r round (x, y), at strength a, with `mode`. */
export function light(g: G, sprite: CanvasImageSource, x: number, y: number, r: number, a: number, mode: GlobalCompositeOperation = 'source-over') {
  if (!(a > 0) || !(r > 0)) return
  const op = g.globalCompositeOperation, alpha = g.globalAlpha
  g.globalCompositeOperation = mode; g.globalAlpha = alpha * Math.min(1, a)
  g.drawImage(sprite, x - r, y - r, r * 2, r * 2)
  g.globalCompositeOperation = op; g.globalAlpha = alpha
}
const glows = new Map<string, CanvasImageSource>()
/** A soft light: radial falloff, drawn with 'screen' so it brightens. For things drawn every frame. */
export function glow(g: G, x: number, y: number, r: number, hex: string, a: number, mode: GlobalCompositeOperation = 'screen') {
  let s = glows.get(hex)
  if (!s) glows.set(hex, (s = falloff(GLOW_STOPS.map(([at, k]) => [at, hex, k] as const))))
  light(g, s, x, y, r, a, mode)
}
/** A four-point star with a soft halo; `ph` 0–1 through its cycle, visible for the first fifth. */
export function sparkle(g: G, x: number, y: number, ph: number, size: number) {
  if (ph > 0.2) return
  const k = Math.sin(ph / 0.2 * Math.PI), r = size * k
  glow(g, x, y, r * 2.2, '#fff3c4', 0.6 * k)
  g.save(); g.fillStyle = '#ffffff'; g.beginPath()
  g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r * 0.9, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r * 0.9, y); g.quadraticCurveTo(x, y, x, y - r)
  g.fill(); g.restore()
}
