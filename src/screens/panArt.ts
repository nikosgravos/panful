// Textures for the gold pan (GoldPan in Play.tsx), painted once on a canvas (on the title screen,
// while the browser is idle) in the canyon scene's own style (drawScene.ts): the riverbank's warm
// sand with its speckle of grains, outlined river pebbles, black sand in the middle, a pile of gold
// and a nugget. Each is a blob URL used as an SVG <image>. Without a canvas (old browsers, tests)
// there's no art and the pan falls back to plain fills.
//
// Each ring of sand (and the black sand in the middle) is its own picture, the bed already cut to the
// ring's uneven outline: drawn through an SVG mask instead, every pan made the browser re-mask the
// whole bed for each sandy ring, a long stall on a phone's GPU.

import { FILTER_COUNT } from '../engine'

export interface PanArt {
  /** The bed of sand, gravel and black sand over the whole floor, 744 px square (2 px per pan unit). */
  bed: string
  /** The vein once struck: a heap of gold dust and nuggets, 440 px square, GOLD_SPREAD times the vein's size. */
  gold: string
  /** The rolling nugget, 48 px. */
  nugget: string
  /** Each ring's sand (sieve 1 outermost), the bed cut to its outline with a dark edge, over RING_BOX. */
  rings: string[]
  /** The black sand in the middle, the bed cut to its outline, over VEIN_BOX. */
  vein: string
}

/** The pan's geometry, in pan units (the SVG is 400 wide): the floor's radius and the vein's. */
export const PAN_FLOOR = 185
export const PAN_VEIN = 52
/** The gold picture covers this many times the vein's radius (the heap itself stays inside the vein). */
export const GOLD_SPREAD = 1.3

/** The pan's centre in its SVG, and the width of each ring of sand. */
export const PAN_C = 200
export const PAN_BAND = (PAN_FLOOR - PAN_VEIN) / FILTER_COUNT
/** The middle of ring `k` (sieve 1 is ring 0, outermost). */
export const panRingMid = (k: number) => PAN_FLOOR - PAN_BAND * k - PAN_BAND / 2
/** Each ring's outline wobbles its own way. */
const ringSeed = (k: number) => k * 1.7 + 0.4
export const VEIN_SEED = 2.2

/** A ring's outline, a little uneven (as sand lies), as a closed SVG path round radius `r`. */
export function wobbleRingPath(r: number, seed: number): string {
  const pts: string[] = []
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2
    const rr = r + 1.4 * Math.sin(5 * a + seed) + 0.9 * Math.sin(11 * a + seed * 2.3) + 0.5 * Math.sin(19 * a + seed * 0.7)
    pts.push(`${(PAN_C + rr * Math.cos(a)).toFixed(1)} ${(PAN_C + rr * Math.sin(a)).toFixed(1)}`)
  }
  return `M ${pts[0]} L ${pts.slice(1).join(' ')} Z`
}

/** Areas in SVG units (x, y, width, height). The rings' reaches past the floor for the outer ring's dark edge. */
type Box = readonly [number, number, number, number]
const square = (r: number): Box => [PAN_C - r, PAN_C - r, r * 2, r * 2]
const BED_BOX = square(PAN_FLOOR + 1)
export const RING_BOX = square(PAN_FLOOR + 8)
export const VEIN_BOX = square(PAN_VEIN + 3)
/** The bed is painted 2 px per pan unit (744 px), and so is everything cut from it. */
const ART_U = 2

let cached: PanArt | null | undefined
const parts: Partial<Omit<PanArt, 'rings'>> & { rings: string[] } = { rings: [] }
/** The bed's canvas, kept until the rings and vein are cut from it. */
let bedCanvas: HTMLCanvasElement | null = null
/** Painted in this order, one step at a time while the browser is idle. */
const STEPS: (() => unknown)[] = [
  () => (parts.bed ??= paintBed()),
  () => (parts.gold ??= paintGold()),
  () => (parts.nugget ??= paintNugget()),
  ...Array.from({ length: FILTER_COUNT }, (_, k) => () => (parts.rings[k] ??= paintRing(k))),
  () => (parts.vein ??= paintVein()),
]
let next = 0

/** The pan's art, painting whatever isn't ready yet (null without a canvas). */
export function panArt(): PanArt | null {
  if (cached !== undefined) return cached
  try {
    if (typeof document === 'undefined') throw new Error('no document')
    while (next < STEPS.length) STEPS[next++]()
    cached = parts as PanArt
    bedCanvas = null
  } catch {
    cached = null
  }
  return cached
}

/** Paints the art one texture at a time while the browser is idle (on the title screen), so the first round doesn't wait. */
export function preparePanArt() {
  if (typeof window === 'undefined' || cached !== undefined) return
  const later = (fn: () => void) => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(fn, { timeout: 2000 }) : window.setTimeout(fn, 40))
  const step = () => {
    if (cached !== undefined) return
    if (next >= STEPS.length) return void panArt()
    try {
      STEPS[next++]()
    } catch {
      cached = null
      return
    }
    later(step)
  }
  later(step)
}

type G = CanvasRenderingContext2D
type Pt = [number, number]

function canvas(w: number, h = w): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) throw new Error('no canvas')
  g.lineCap = 'round'
  g.lineJoin = 'round'
  return [c, g]
}

/**
 * The canvas as a short blob: URL, not a data: URL. The pan uses the bed in six <image>s and every
 * round mounts them afresh; a data URL is a few hundred kilobytes of text that the page copies into
 * each attribute and decodes again, while a blob URL is a short name for one decoded picture.
 * Made once and never revoked (the art lives as long as the page).
 */
function imageURL(c: HTMLCanvasElement, type: string, quality?: number): string {
  const data = c.toDataURL(type, quality)
  if (typeof URL.createObjectURL !== 'function') return data
  const bin = atob(data.slice(data.indexOf(',') + 1))
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return URL.createObjectURL(new Blob([bytes], { type }))
}

/** A small seeded random generator (xorshift), so the art is the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

const TAU = Math.PI * 2

function linear(g: G, y0: number, y1: number, stops: string[]) {
  const l = g.createLinearGradient(0, y0, 0, y1)
  stops.forEach((s, i) => l.addColorStop(i / (stops.length - 1), s))
  return l
}

function radial(g: G, x: number, y: number, r: number, stops: [number, string][]) {
  const l = g.createRadialGradient(x, y, 0, x, y, r)
  stops.forEach(([o, s]) => l.addColorStop(o, s))
  return l
}

function ellipse(g: G, x: number, y: number, rx: number, ry: number, rot = 0) {
  g.beginPath()
  g.ellipse(x, y, rx, ry, rot, 0, TAU)
}

/** A smooth closed shape through the points (as the scene draws its pebbles). */
function blob(g: G, pts: Pt[]) {
  const n = pts.length
  const mid = (i: number): Pt => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2]
  g.beginPath()
  const m0 = mid(0)
  g.moveTo(m0[0], m0[1])
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n], m = mid(i)
    g.quadraticCurveTo(p[0], p[1], m[0], m[1])
  }
  g.closePath()
}

/** Points round (x, y), a little uneven. */
function lumpy(x: number, y: number, rx: number, ry: number, r: () => number, n = 7, rough = 0.25): Pt[] {
  const turn = r() * TAU, pts: Pt[] = []
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + turn + r() * 0.4, q = 1 - rough / 2 + r() * rough
    pts.push([x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q])
  }
  return pts
}

// The scene's river pebbles, plus a warmer stone and a red one now and then.
const PEBBLE_TONES: [number, string][][] = [
  [[0, '#cfc4ae'], [0.45, '#9a8e78'], [1, '#5e554a']],
  [[0, '#cfc4ae'], [0.45, '#9a8e78'], [1, '#5e554a']],
  [[0, '#d9c29a'], [0.45, '#a88a62'], [1, '#6a5238']],
  [[0, '#d4a088'], [0.45, '#a0644c'], [1, '#5e3426']],
  [[0, '#b8bcbe'], [0.45, '#80868a'], [1, '#474c50']],
]

/** A pebble as the scene draws them: a shaded, outlined lump with a soft shadow below it (the sun is behind, low). */
function pebble(g: G, x: number, y: number, s: number, r: () => number, line: number) {
  const pts = lumpy(x, y, s * 1.1, s * 0.9, r)
  ellipse(g, x + s * 0.1, y + s * 0.42, s * 1.12, s * 0.8)
  g.fillStyle = 'rgba(40,30,18,0.28)'
  g.fill()
  blob(g, pts)
  g.fillStyle = radial(g, x - s * 0.45, y - s * 0.4, s * 1.6, PEBBLE_TONES[Math.floor(r() * PEBBLE_TONES.length)])
  g.fill()
  g.strokeStyle = '#2a2420'
  g.lineWidth = line
  g.stroke()
  ellipse(g, x - s * 0.32, y - s * 0.38, s * 0.3, s * 0.15, -0.4)
  g.fillStyle = 'rgba(255,250,236,0.45)'
  g.fill()
}

/** A gold nugget in the scene's style: a lumpy, outlined blob, gold lit from above, with a bright highlight. */
function nugget(g: G, x: number, y: number, s: number, r: () => number) {
  const pts = lumpy(x, y, s, s * 0.82, r, 9, 0.32)
  g.save()
  g.translate(s * 0.12, s * 0.3)
  blob(g, pts)
  g.fillStyle = 'rgba(70,40,4,0.35)'
  g.fill()
  g.restore()
  blob(g, pts)
  g.fillStyle = radial(g, x - s * 0.35, y - s * 0.42, s * 1.55, [[0, '#fff3b0'], [0.4, '#ffd34d'], [0.8, '#e0a028'], [1, '#c97a0e']])
  g.fill()
  g.strokeStyle = '#6b3e06'
  g.lineWidth = Math.max(1.4, s * 0.13)
  g.stroke()
  // A dent or two, and the shine.
  g.beginPath()
  g.arc(x + s * 0.25, y + s * 0.15, s * 0.28, 0.3, 2.2)
  g.strokeStyle = 'rgba(150,90,8,0.55)'
  g.lineWidth = Math.max(1, s * 0.08)
  g.stroke()
  ellipse(g, x - s * 0.34, y - s * 0.36, s * 0.28, s * 0.15, -0.5)
  g.fillStyle = 'rgba(255,255,255,0.9)'
  g.fill()
}

/**
 * The bed of sand in the pan, as one picture of the whole floor (744 px for its 372 units), so the
 * rings show parts of one continuous bed. The same warm sand as the riverbank under Nugs, lit from
 * the far side where the sun sets: ripple marks the water left in it, the bank's speckle of grains,
 * pebbles banked against each riffle, black sand gathered in the middle, and gold flecks.
 */
function paintBed(): string {
  const S = 744, R = S / 2, U = R / (PAN_FLOOR + 1)
  const band = (PAN_FLOOR - PAN_VEIN) / FILTER_COUNT
  const vein = PAN_VEIN * U
  const [c, g] = canvas(S)
  const r = rng(11)
  const at = (rad: number, a: number): Pt => [R + Math.cos(a) * rad, R + Math.sin(a) * rad]
  // The sand: sunlit on the far side, darker and wetter toward you.
  g.fillStyle = linear(g, 0, S, ['#e6c07c', '#d4aa68', '#bc9056', '#a07a46'])
  g.fillRect(0, 0, S, S)
  // Damp hollows and sunlit humps, soft, so it reads as heaped sand and not one flat colour.
  g.save()
  g.filter = 'blur(10px)'
  for (let k = 0; k < 80; k++) {
    const [x, y] = [r() * S, r() * S]
    blob(g, lumpy(x, y, (14 + r() * 30) * U, (8 + r() * 16) * U, r, 7, 0.5))
    g.fillStyle = r() < 0.55 ? 'rgba(124,94,56,0.22)' : 'rgba(255,230,170,0.24)'
    g.fill()
  }
  g.restore()
  // Ripple marks along each ring: short curved crests, a dark edge with sun along the far side.
  for (let ring = 0; ring < FILTER_COUNT; ring++) {
    const mid = PAN_FLOOR - band * ring - band / 2
    for (let k = 0; k < 9 + ring; k++) {
      const rad = (mid + (r() - 0.5) * band * 0.55) * U, a0 = r() * TAU, len = (0.18 + r() * 0.28) * (150 / mid)
      const arc = (dy: number) => {
        g.beginPath()
        for (let s = 0; s <= 12; s++) {
          const a = a0 + (len * s) / 12, w = Math.sin((s / 12) * Math.PI * 3) * 1.2 * U
          const [x, y] = at(rad + w, a)
          g[s ? 'lineTo' : 'moveTo'](x, y + dy)
        }
      }
      arc(0)
      g.strokeStyle = 'rgba(90,60,30,0.38)'
      g.lineWidth = 1.3 * U
      g.stroke()
      arc(-1.1 * U)
      g.strokeStyle = 'rgba(255,238,196,0.5)'
      g.lineWidth = 0.8 * U
      g.stroke()
    }
  }
  // Black sand in the middle, streaking out into the inner rings.
  g.save()
  g.translate(R, R)
  for (let k = 0; k < 34; k++) {
    const a = r() * TAU, d = vein * (0.95 + r() ** 1.4 * 1.05), len = (6 + r() * 14) * U * (1.6 - d / vein / 2)
    g.save()
    g.rotate(a)
    blob(g, lumpy(d, 0, (2 + r() * 3.5) * U, len, r, 7, 0.4))
    g.fillStyle = 'rgba(52,44,38,0.72)'
    g.fill()
    g.restore()
  }
  g.restore()
  blob(g, lumpy(R, R, vein * 1.04, vein * 1.04, rng(7), 22, 0.06))
  g.fillStyle = linear(g, R - vein, R + vein, ['#544a40', '#3c342e', '#29231f'])
  g.fill()
  // Grains: the bank's own speckle, and glints of magnetite in the black sand.
  for (let k = 0; k < 2600; k++) {
    const [x, y] = [r() * S, r() * S], d = Math.hypot(x - R, y - R), sz = (0.45 + r() * 0.7) * U
    const black = d < vein * 1.02
    ellipse(g, x, y, sz * 1.3, sz, r() * 3)
    g.fillStyle = black
      ? k % 3 ? 'rgba(200,210,222,0.5)' : 'rgba(20,16,14,0.6)'
      : k % 3 === 0 ? 'rgba(70,50,30,0.5)' : k % 3 === 1 ? 'rgba(140,100,55,0.5)' : 'rgba(250,225,170,0.6)'
    g.fill()
  }
  // Pebbles: banked against the outer side of each riffle and the wall, and a few scattered.
  const stones: { p: Pt; s: number }[] = []
  for (let ring = 0; ring < FILTER_COUNT; ring++) {
    const ridge = PAN_FLOOR - band * (ring + 1)
    for (let k = 0; k < 8 - ring; k++) stones.push({ p: at((ridge + 3 + r() * 7) * U, r() * TAU), s: (3 + r() ** 1.5 * 3.5) * U })
  }
  for (let k = 0; k < 12; k++) stones.push({ p: at((PAN_FLOOR - 5 - r() * 5) * U, r() * TAU), s: (3.2 + r() ** 1.5 * 3.8) * U })
  for (let k = 0; k < 14; k++) stones.push({ p: at((PAN_VEIN + 12 + r() * (PAN_FLOOR - PAN_VEIN - 20)) * U, r() * TAU), s: (2.2 + r() ** 2 * 2.6) * U })
  stones.sort((a, b) => a.p[1] - b.p[1]).forEach(({ p, s }) => pebble(g, p[0], p[1], s, rng(Math.floor(p[0] * 7 + p[1] * 13)), 1.1 * U))
  // Gold: flecks in the sand, more in the black sand where it settles.
  const fleck = ([x, y]: Pt, s: number) => {
    ellipse(g, x, y, s * 1.3, s, r() * 3)
    g.fillStyle = '#ffd34d'
    g.fill()
    g.strokeStyle = 'rgba(122,76,6,0.7)'
    g.lineWidth = 0.4 * U
    g.stroke()
  }
  for (let k = 0; k < 26; k++) fleck(at((PAN_VEIN + 6 + r() * (PAN_FLOOR - PAN_VEIN - 10)) * U, r() * TAU), (0.8 + r() * 0.7) * U)
  for (let k = 0; k < 30; k++) fleck(at(r() ** 0.7 * vein, r() * TAU), (0.8 + r() * 0.9) * U)
  bedCanvas = c
  return imageURL(c, 'image/jpeg', 0.9)
}

/** A transparent canvas over `box`, drawn on in pan units. */
function boxCanvas([x, y, w, h]: Box): [HTMLCanvasElement, G] {
  const [c, g] = canvas(w * ART_U, h * ART_U)
  g.setTransform(ART_U, 0, 0, ART_U, -x * ART_U, -y * ART_U)
  return [c, g]
}

/** Paints the bed into whatever has been drawn so far. */
function fillWithBed(g: G) {
  if (!bedCanvas) throw new Error('no bed')
  const [x, y, w, h] = BED_BOX
  g.globalCompositeOperation = 'source-in'
  g.drawImage(bedCanvas, x, y, w, h)
}

/** Ring `k`'s sand: a band of the bed along its uneven outline, on a slightly wider dark edge. */
function paintRing(k: number): string {
  const ring = new Path2D(wobbleRingPath(panRingMid(k), ringSeed(k)))
  const [c, g] = boxCanvas(RING_BOX)
  g.lineWidth = PAN_BAND + 3
  g.stroke(ring)
  fillWithBed(g)
  g.globalCompositeOperation = 'destination-over'
  g.lineWidth = PAN_BAND + 6
  g.strokeStyle = 'rgba(90, 60, 30, 0.6)'
  g.stroke(ring)
  return imageURL(c, 'image/png')
}

/** The black sand in the middle of the bed, cut to its uneven outline. */
function paintVein(): string {
  const [c, g] = boxCanvas(VEIN_BOX)
  g.fill(new Path2D(wobbleRingPath(PAN_VEIN - 1, VEIN_SEED)))
  fillWithBed(g)
  return imageURL(c, 'image/png')
}

/**
 * The vein struck: a heap of gold dust as it settles in a real pan, centred on the vein and lumpy
 * (never a circle), thinning into loose grains at its foot, with nuggets settled in it. Everything
 * stays inside the innermost ring's edge. Transparent round the heap (the black sand under it washes
 * away as it lands: Play.tsx). Painted GOLD_SPREAD times the vein's radius, for its shadow and the
 * strike's swell.
 */
function paintGold(): string {
  const S = 440, R = S / 2, V = R / GOLD_SPREAD
  const [c, g] = canvas(S)
  const r = rng(91)
  /** Nothing reaches past this, in vein radii: the pile stays inside the innermost ring's edge. */
  const REACH = 0.9
  // The heap: centred on the vein, its outline lumpy and lopsided (a main mound with a couple of
  // smaller ones slumped against it, as gold dust settles), its shadow, then the dust lit from above.
  const mounds = [
    lumpy(R, R, V * 0.66, V * 0.62, r, 13, 0.36),
    lumpy(R + V * 0.24, R + V * 0.2, V * 0.42, V * 0.36, r, 9, 0.4),
    lumpy(R - V * 0.26, R + V * 0.14, V * 0.36, V * 0.32, r, 9, 0.4),
  ].map((pts) => pts.map(([x, y]): Pt => {
    // Pulled back inside the reach where a lump would poke past it.
    const dx = x - R, dy = y - R, d = Math.hypot(dx, dy), max = V * (REACH - 0.08)
    return d > max ? [R + (dx / d) * max, R + (dy / d) * max] : [x, y]
  }))
  const fillHeap = () => mounds.forEach((m) => {
    blob(g, m)
    g.fill()
  })
  g.save()
  g.translate(V * 0.03, V * 0.06)
  g.fillStyle = 'rgba(30,18,4,0.38)'
  g.filter = `blur(${V * 0.05}px)`
  fillHeap()
  g.restore()
  g.filter = 'none'
  // Lit from the far side's sunset, top left; the dust darker where it slopes away at the foot.
  g.fillStyle = radial(g, R - V * 0.22, R - V * 0.26, V * 0.95, [[0, '#fff3b0'], [0.35, '#ffd34d'], [0.75, '#e0a028'], [1, '#b8700c']])
  fillHeap()
  // Grains in the dust, kept inside each mound.
  mounds.forEach((m) => {
    g.save()
    blob(g, m)
    g.clip()
    for (let k = 0; k < 260; k++) {
      const x = R + (r() - 0.5) * 2 * V, y = R + (r() - 0.5) * 2 * V, s = 0.8 + r() * 1.6
      ellipse(g, x, y, s * 1.3, s, r() * 3)
      g.fillStyle = k % 3 ? 'rgba(255,246,200,0.7)' : 'rgba(160,96,10,0.45)'
      g.fill()
    }
    g.restore()
  })
  // The heap thins out at its foot: loose grains just round its edge, never past the reach.
  for (let k = 0; k < 360; k++) {
    const a = r() * TAU, d = V * (0.56 + r() ** 1.6 * (REACH - 0.6)), s = 0.7 + r() * 1.4
    ellipse(g, R + Math.cos(a) * d, R + Math.sin(a) * d, s * 1.2, s, r() * 3)
    g.fillStyle = k % 4 ? 'rgba(255,214,90,0.85)' : 'rgba(255,246,200,0.9)'
    g.fill()
  }
  // Nuggets, settled in the heap: a loose ring round its middle (clear of the answer's name there),
  // at uneven distances and sizes, bunched more on the near side where the heap slumps.
  const lumps: { x: number; y: number; s: number }[] = []
  for (let k = 0; k < 14; k++) {
    const s = 7 + r() * 10
    const a = (k / 14) * TAU + (r() - 0.5) * 0.6, d = Math.min(V * (0.44 + r() * 0.3), V * REACH - s * 1.1)
    lumps.push({ x: R + Math.cos(a) * d, y: R + Math.sin(a) * d * 0.94 + V * 0.03, s })
  }
  for (let k = 0; k < 4; k++) {
    const s = 5 + r() * 4
    const a = TAU * (0.1 + r() * 0.3), d = V * (0.3 + r() * 0.2)
    lumps.push({ x: R + Math.cos(a) * d, y: R + Math.sin(a) * d, s })
  }
  lumps.sort((p, q) => p.y - q.y).forEach(({ x, y, s }) => nugget(g, x, y, s, r))
  return imageURL(c, 'image/png')
}

function paintNugget(): string {
  const [c, g] = canvas(48)
  nugget(g, 22, 21, 14, rng(5))
  return imageURL(c, 'image/png')
}

