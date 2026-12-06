// The things standing in the canyon: the mine and its track on the title, the prospector's camp by
// the river. All drawn once into a cached layer. The sun is low on the right, so right-hand faces
// are lit and shadows fall to the left; rock uses the canyon walls' own colours and strata.
import { INK, blob, curve, ellipse, glowExact, hash, lin, rad, rgba, rng, roundPoly, type G, type Pt } from './paint'

/** Where the campfire burns (design x). */
export const FIRE = 39.5

export interface Place {
  W: number
  u: number
  /** Design x (0–130) → canvas x. */
  X: (x: number) => number
  /** The horizon: where the sandbank starts. */
  hz: number
  /** Where the sand meets the water. */
  sand: number
  /** Outline width. */
  lw: number
}

const ROCK = ['#d9763f', '#c4562e', '#b24c2c', '#9a3e26']
const WOOD = ['#c08848', '#96622f', '#6a4020']

export function createProps(b: G, { W, u, X, hz, sand, lw }: Place) {
  const P = (x: number, dy: number): Pt => [X(x), hz + dy * u]
  const px = (pts: readonly (readonly [number, number])[]) => pts.map(([x, dy]) => P(x, dy))

  /** A soft shadow on the sand, falling left. */
  const shadow = (x: number, dy: number, rx: number, ry = 1) => {
    const cx = X(x - rx * 0.28), cy = hz + dy * u
    b.save(); b.translate(cx, cy); b.scale(1, ry / rx)
    b.fillStyle = rad(b, 0, 0, rx * u, [[0, 'rgba(70,30,20,0.42)'], [0.6, 'rgba(70,30,20,0.24)'], [1, 'rgba(70,30,20,0)']])
    b.fillRect(-rx * u, -rx * u, rx * 2 * u, rx * 2 * u); b.restore()
  }

  /** A beam between two points, `w` wide, with grain running along it. */
  const beam = (a: Pt, c: Pt, w: number, dark = 0) => {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = -(c[1] - a[1]) / L, ny = (c[0] - a[0]) / L, h = (w * u) / 2
    const pts: Pt[] = [[a[0] + nx * h, a[1] + ny * h], [c[0] + nx * h, c[1] + ny * h], [c[0] - nx * h, c[1] - ny * h], [a[0] - nx * h, a[1] - ny * h]]
    roundPoly(b, pts, 0.35 * u)
    b.fillStyle = lin(b, a[0] + nx * h, a[1] + ny * h, a[0] - nx * h, a[1] - ny * h, dark ? ['#6a4424', '#4a2c16', '#33200f'] : WOOD); b.fill()
    b.save(); b.clip()
    b.strokeStyle = 'rgba(58,32,14,0.45)'; b.lineWidth = 0.22 * u
    for (const k of [-0.55, 0.05, 0.6]) { b.beginPath(); b.moveTo(a[0] + nx * h * k, a[1] + ny * h * k); b.quadraticCurveTo((a[0] + c[0]) / 2 + nx * h * (k + 0.25), (a[1] + c[1]) / 2 + ny * h * (k + 0.25), c[0] + nx * h * k, c[1] + ny * h * k); b.stroke() }
    b.restore()
    roundPoly(b, pts, 0.35 * u); b.strokeStyle = INK; b.lineWidth = lw * 0.8; b.stroke()
  }
  const bolt = (x: number, dy: number, r = 0.42) => { ellipse(b, X(x), hz + dy * u, r * u, r * u); b.fillStyle = rad(b, X(x) + 0.15 * u, hz + (dy - 0.15) * u, 0.7 * u, [[0, '#d8dee2'], [1, '#4a5157']]); b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.4; b.stroke() }

  /** A boulder, shaded like the cliffs. */
  const boulder = (x: number, dy: number, r: number, seed: number, cols = ['#e08a54', '#b8552f', '#83371f']) => {
    const rr = rng(seed), pts: Pt[] = [], cx = X(x), cy = hz + dy * u
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + rr() * 0.4, q = r * u * (0.78 + rr() * 0.32); pts.push([cx + Math.cos(a) * q * 1.15, cy + Math.sin(a) * q * 0.8]) }
    roundPoly(b, pts, r * 0.3 * u)
    b.fillStyle = rad(b, cx + r * 0.45 * u, cy - r * 0.4 * u, r * 1.7 * u, [[0, cols[0]], [0.5, cols[1]], [1, cols[2]]]); b.fill()
    b.strokeStyle = 'rgba(58,26,30,0.85)'; b.lineWidth = lw * 0.6; b.stroke()
  }

  /** A clump of sagebrush. */
  const sage = (x: number, dy: number, s: number, seed: number) => {
    const rr = rng(seed), cx = X(x), cy = hz + dy * u
    for (let i = 0; i < 17; i++) {
      const a = -Math.PI / 2 + (rr() - 0.5) * 2.5, L = (1.3 + rr() * 1.5) * s * u
      const ex = cx + Math.cos(a) * L * 1.1, ey = cy + Math.sin(a) * L
      b.beginPath(); b.moveTo(cx + (rr() - 0.5) * s * 0.9 * u, cy); b.quadraticCurveTo(cx + Math.cos(a) * L * 0.4, cy + Math.sin(a) * L * 0.7, ex, ey)
      b.strokeStyle = ['#5f7048', '#7b8a58', '#94a06a', '#4b5a3a'][i % 4]; b.lineWidth = 0.42 * s * u; b.stroke()
    }
  }

  const barrelOf = (x: number, dy: number, w: number, h: number) => {
    const l = X(x - w / 2), r = X(x + w / 2), t = hz + (dy - h) * u, bt = hz + dy * u
    const shape = () => { b.beginPath(); b.moveTo(l + 0.4 * u, t); b.quadraticCurveTo(l - 0.5 * u, (t + bt) / 2, l + 0.4 * u, bt); b.quadraticCurveTo((l + r) / 2, bt + 0.9 * u, r - 0.4 * u, bt); b.quadraticCurveTo(r + 0.5 * u, (t + bt) / 2, r - 0.4 * u, t); b.closePath() }
    shape(); b.fillStyle = lin(b, l, 0, r, 0, ['#5a3618', '#8a5a2a', '#b5803f', '#9a6a34']); b.fill()
    b.save(); b.clip()
    b.strokeStyle = 'rgba(50,28,12,0.5)'; b.lineWidth = 0.22 * u
    for (let i = 1; i < 5; i++) { const sx = l + ((r - l) * i) / 5; b.beginPath(); b.moveTo(sx, t); b.lineTo(sx, bt + u); b.stroke() }
    for (const k of [0.16, 0.8]) { b.beginPath(); b.moveTo(l - u, t + (bt - t) * k); b.quadraticCurveTo((l + r) / 2, t + (bt - t) * k + 0.9 * u, r + u, t + (bt - t) * k); b.strokeStyle = '#3a3f44'; b.lineWidth = 0.8 * u; b.stroke(); b.strokeStyle = 'rgba(200,208,214,0.5)'; b.lineWidth = 0.2 * u; b.stroke() }
    b.restore(); shape(); b.strokeStyle = INK; b.lineWidth = lw * 0.8; b.stroke()
    ellipse(b, (l + r) / 2, t, (r - l) / 2 - 0.4 * u, 0.75 * u); b.fillStyle = '#6a4424'; b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.6; b.stroke()
  }

  const crate = (x: number, dy: number, w: number, h: number) => {
    const l = X(x), t = hz + (dy - h) * u, ww = w * u, hh = h * u
    b.beginPath(); b.roundRect(l, t, ww, hh, 0.3 * u); b.fillStyle = lin(b, l, 0, l + ww, 0, ['#7a4e26', '#a87440', '#bd8a4c']); b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.8; b.stroke()
    b.strokeStyle = 'rgba(50,28,12,0.55)'; b.lineWidth = 0.25 * u
    for (const k of [1 / 3, 2 / 3]) { b.beginPath(); b.moveTo(l, t + hh * k); b.lineTo(l + ww, t + hh * k); b.stroke() }
    for (const sx of [l + 0.15 * u, l + ww - 0.95 * u]) { b.beginPath(); b.rect(sx, t + 0.15 * u, 0.8 * u, hh - 0.3 * u); b.fillStyle = '#8a5a2a'; b.fill(); b.strokeStyle = 'rgba(30,18,10,0.7)'; b.lineWidth = lw * 0.5; b.stroke() }
  }

  /** The canyon floor: bushes, stones and a bleached skull, the same on every screen. */
  function floor(title: boolean) {
    const n = Math.round(W / (17 * u))
    for (let k = 0; k < n; k++) {
      const x = hash(k * 8.3 + 5) * W, dx = (x - X(0)) / u
      // Keep the working ground clear.
      if (title ? dx > -4 && dx < 114 : dx > 8 && dx < 110) continue
      sage(dx, 1.2 + hash(k * 2.7) * 1.6, 0.8 + hash(k) * 0.7, k * 31 + 7)
    }
    for (const [x, dy, s, seed] of title ? [[102.4, 0.8, 0.8, 3], [125.4, 2.2, 1.1, 5]] as const : [[3.6, 1.4, 0.9, 11], [90, 1, 0.7, 13], [121, 1.6, 1, 17]] as const) sage(x, dy, s, seed)
    for (let k = 0; k < n; k++) {
      const x = (hash(k * 5.1 + 9) * W - X(0)) / u
      if (title ? x > -4 && x < 112 : x > 8 && x < 108) continue
      boulder(x, 2.6 + hash(k * 4.9) * 2, 0.6 + hash(k * 6.1) * 0.8, k * 13 + 3, ['#e6b98a', '#b98a5c', '#86603c'])
    }
    // A cow skull, half sunk in the sand.
    const sx = title ? 118 : 114, cx = X(sx), cy = hz + 3.6 * u
    shadow(sx, 4.6, 2.6, 0.6)
    for (const d of [-1, 1]) { b.beginPath(); b.moveTo(cx + d * 0.9 * u, cy - 0.9 * u); b.quadraticCurveTo(cx + d * 2.8 * u, cy - 1.1 * u, cx + d * 3 * u, cy - 2.7 * u); b.strokeStyle = '#3a2414'; b.lineWidth = 0.95 * u; b.stroke(); b.strokeStyle = '#e9dcc0'; b.lineWidth = 0.5 * u; b.stroke() }
    blob(b, [[cx - 1.3 * u, cy - 1.2 * u], [cx + 1.3 * u, cy - 1.2 * u], [cx + 1.1 * u, cy + 0.1 * u], [cx + 0.6 * u, cy + 1.3 * u], [cx - 0.6 * u, cy + 1.3 * u], [cx - 1.1 * u, cy + 0.1 * u]]); b.fillStyle = lin(b, cx - 1.3 * u, 0, cx + 1.3 * u, 0, ['#c9b48c', '#f4ead0']); b.fill(); b.strokeStyle = '#3a2414'; b.lineWidth = lw * 0.7; b.stroke()
    for (const d of [-1, 1]) { ellipse(b, cx + d * 0.6 * u, cy - 0.4 * u, 0.34 * u, 0.42 * u); b.fillStyle = '#3a2414'; b.fill() }
  }

  /** The mine, its track, the ore cart and the tools. */
  function mineYard() {
    // ---- the outcrop the mine is dug into ----
    const shape: [number, number][] = [[-5, 1], [-3.5, -7], [-0.5, -10], [0.5, -17], [4.5, -20], [5.5, -26], [9.5, -28], [11.5, -32], [16.5, -33], [18.5, -36], [25, -36.5], [27.5, -33], [31, -32], [33, -26], [36.5, -24], [37.5, -16.5], [41, -13], [41.8, -6], [43.6, -2], [44, 1]]
    shadow(16, 1.4, 27, 2)
    roundPoly(b, px(shape), 1 * u)
    b.fillStyle = lin(b, X(0), hz - 36 * u, X(8), hz + 3 * u, ROCK); b.fill()
    b.save(); b.clip()
    // Shade on the side away from the sun, warm light on the near one.
    b.fillStyle = lin(b, X(-5), 0, X(46), 0, ['rgba(70,20,30,0.5)', 'rgba(70,20,30,0.18)', 'rgba(255,190,120,0.06)', 'rgba(255,196,128,0.3)']); b.fillRect(X(-6), hz - 38 * u, 54 * u, 43 * u)
    for (let y = -36, i = 0; y < 4; y += 2.3 + hash(i) * 1.3, i++) {
      b.strokeStyle = i % 3 === 0 ? 'rgba(240,160,100,0.4)' : 'rgba(96,32,26,0.3)'; b.lineWidth = (i % 3 === 0 ? 0.9 : 0.55) * u
      b.beginPath(); for (let x = -6; x <= 48; x += 2) b.lineTo(X(x), hz + (y + Math.sin(x / 5 + i * 1.7) * 0.5 + Math.sin(x / 2.1 + i) * 0.18) * u); b.stroke()
    }
    for (const [a, c] of [[[[18.5, -36], [25, -36.5], [24, -31.5], [19, -31]], 0.5], [[[27.5, -33], [31, -32], [33, -26], [28.6, -25.5]], 0.5], [[[33, -26], [36.5, -24], [37.5, -16.5], [33.6, -17.5]], 0.45], [[[37.5, -16.5], [41, -13], [41.8, -6], [38, -7.5]], 0.45], [[[41.8, -6], [43.6, -2], [44, 1], [41.4, 0.6]], 0.4], [[[11.5, -32], [16.5, -33], [15.6, -28.5]], 0.3], [[[4.5, -20], [8.6, -20.5], [7.4, -15]], 0.22]] as [[number, number][], number][]) { roundPoly(b, px(a), 0.7 * u); b.fillStyle = `rgba(246,172,108,${c})`; b.fill() }
    for (const a of [[[-3.5, -7], [-0.5, -10], [3, -3], [0, 3]], [[0.5, -17], [4.5, -20], [6.8, -12], [3, -9]], [[5.5, -26], [9.5, -28], [10, -21], [7.4, -19]], [[16.5, -33], [18.5, -36], [19, -31], [17.2, -29]]] as [number, number][][]) { roundPoly(b, px(a), 0.7 * u); b.fillStyle = 'rgba(84,28,30,0.42)'; b.fill() }
    b.strokeStyle = 'rgba(70,22,20,0.75)'; b.lineWidth = 0.45 * u
    for (const c of [[[8, -27], [9, -22], [7.6, -17], [8.6, -12]], [[33.4, -25], [32.6, -20], [33.8, -14]], [[38.4, -14], [37.4, -8], [38.6, -3]], [[23, -36], [22.2, -32], [23.2, -29]], [[1.6, -14], [2.6, -8], [1.4, -3]]] as [number, number][][]) { b.beginPath(); curve(b, px(c)); b.stroke() }
    b.restore()
    roundPoly(b, px(shape), 1 * u); b.strokeStyle = '#3a1a1e'; b.lineWidth = lw; b.stroke()
    // A few desert plants holding on.
    sage(10.4, -28, 0.55, 21); sage(37, -16.4, 0.5, 23); sage(0.6, -16.6, 0.45, 27)

    // ---- the mouth: cut into the rock, dark, with the tunnel's timbers running back ----
    const mouth: [number, number][] = [[10.4, 1], [10.4, -15], [12, -19.4], [16, -21.4], [25, -21.4], [29, -19.4], [30.6, -15], [30.6, 1]]
    roundPoly(b, px(mouth), 1.6 * u); b.fillStyle = '#4a1f18'; b.fill()
    const hole: [number, number][] = [[11.8, 1], [11.8, -14.6], [13.2, -18.6], [16.4, -20.2], [24.6, -20.2], [27.8, -18.6], [29.2, -14.6], [29.2, 1]]
    b.save(); roundPoly(b, px(hole), 1.4 * u); b.clip()
    b.fillStyle = rad(b, X(20.5), hz - 9 * u, 16 * u, [[0, '#080403'], [0.55, '#140a07'], [1, '#33180f']]); b.fillRect(X(10), hz - 22 * u, 22 * u, 26 * u)
    // Tunnel floor, narrowing into the dark.
    roundPoly(b, px([[11, 1.4], [30, 1.4], [23, -5.6], [18, -5.6]]), 0.4 * u); b.fillStyle = lin(b, 0, hz - 6 * u, 0, hz + 3 * u, ['#1a0d08', '#5a3620', '#9a6c40']); b.fill()
    // The next two sets of timber, smaller and darker.
    for (const [x0, x1, top, bot, w, a] of [[16.6, 24.4, -14.6, -3.2, 1.2, 0.55], [18.3, 22.7, -12.2, -4.9, 0.8, 0.3]] as const) {
      b.strokeStyle = rgba('#8a5a2a', a); b.lineWidth = w * u; b.lineCap = 'butt'
      b.beginPath(); b.moveTo(X(x0), hz + bot * u); b.lineTo(X(x0 + 0.3), hz + top * u); b.moveTo(X(x1), hz + bot * u); b.lineTo(X(x1 - 0.3), hz + top * u); b.stroke()
      b.beginPath(); b.moveTo(X(x0 - 0.7), hz + top * u); b.lineTo(X(x1 + 0.7), hz + top * u); b.stroke()
    }
    b.lineCap = 'round'
    // A lamp somewhere down there, and daylight on the right wall.
    glowExact(b, X(21.2), hz - 9 * u, 6 * u, '#ff9a40', 0.28)
    b.fillStyle = lin(b, X(29.2), 0, X(24), 0, ['rgba(226,140,84,0.34)', 'rgba(226,140,84,0)']); b.fillRect(X(24), hz - 21 * u, 6 * u, 24 * u)
    b.restore()

    // Behind the track, at the foot of the rock: ore brought out of the mine, with a little colour in
    // it, and a shovel standing in a mound of sand.
    shadow(36.6, 0.9, 4.6, 0.8)
    for (const [x, dy, r, sd] of [[34.5, 0.2, 1.15, 61], [38.7, 0.2, 1.15, 62], [36.6, 0.1, 1.35, 63], [35.5, -1, 1, 64], [37.7, -0.9, 1.05, 65], [36.6, -1.9, 0.95, 66]] as const) boulder(x, dy, r, sd, ['#b8a892', '#857462', '#54483c'])
    for (let k = 0; k < 9; k++) { const x = 34.4 + hash(k * 5.5) * 4.4, dy = -2 + hash(k * 9.1) * 2.4; ellipse(b, X(x), hz + dy * u, 0.34 * u, 0.26 * u); b.fillStyle = '#ffd34d'; b.fill() }
    shovel()

    // ---- the track: out through the middle of the mouth, round the bend in front of the frame, then
    // along the bank to a buffer stop. The posts stand behind it, on the rock's own footing. ----
    const bez = (p: readonly [number, number][]) => (k: number): Pt => {
      const q = 1 - k, w = [q * q * q, 3 * q * q * k, 3 * q * k * k, k * k * k]
      return P(p.reduce((a, [x], i) => a + x * w[i], 0), p.reduce((a, [, y], i) => a + y * w[i], 0))
    }
    const nearBend = bez([[19.5, -4.9], [17, -1], [17.4, 4.4], [30, 4.4]]), farBend = bez([[21.3, -4.9], [22, -0.6], [22.4, 2], [30, 2]])
    // Earth worn smooth where the carts come and go.
    b.fillStyle = rad(b, X(21), hz + 2.4 * u, 9 * u, [[0, 'rgba(122,76,40,0.5)'], [0.6, 'rgba(122,76,40,0.25)'], [1, 'rgba(122,76,40,0)']]); b.fillRect(X(12), hz + 1 * u, 18 * u, 5 * u)
    for (let i = 0; i <= 9; i++) {
      // Sleepers round the bend lie between the two rails, a little past each, closer and darker inside.
      const k = 0.06 + (i / 9) * 0.86, [ax, ay] = nearBend(k), [cx, cy] = farBend(k), L = Math.hypot(cx - ax, cy - ay), o = ((0.35 + k * 0.5) * u) / L
      b.beginPath(); b.moveTo(ax + (ax - cx) * o, ay + (ay - cy) * o); b.lineTo(cx + (cx - ax) * o, cy + (cy - ay) * o)
      b.strokeStyle = 'rgba(30,18,10,0.75)'; b.lineWidth = (0.6 + k * 1.1) * u + lw * 0.5; b.stroke(); b.strokeStyle = k < 0.35 ? '#2c180c' : '#54341a'; b.lineWidth = (0.6 + k * 1.1) * u; b.stroke()
    }
    for (let x = 29.6; x < 107; x += 3.1) {
      const jig = (hash(x) - 0.5) * 0.5
      b.beginPath(); b.roundRect(X(x + jig), hz + 1.5 * u, 1.8 * u, 3.7 * u, 0.3 * u); b.fillStyle = lin(b, 0, hz + 1.5 * u, 0, hz + 5.2 * u, ['#6a4424', '#54341a', '#3e2612']); b.fill(); b.strokeStyle = 'rgba(30,18,10,0.75)'; b.lineWidth = lw * 0.5; b.stroke()
    }
    for (let k = 0; k < 110; k++) { const x = 31 + hash(k * 3.3) * 76, dy = 1.7 + hash(k * 7.9) * 3.6; ellipse(b, X(x), hz + dy * u, 0.32 * u, 0.22 * u); b.fillStyle = k % 3 ? 'rgba(120,84,52,0.55)' : 'rgba(236,206,158,0.6)'; b.fill() }
    const rail = (pts: Pt[], w: number) => {
      for (const [c, lwk, dy] of [['rgba(60,28,16,0.45)', 1.2, 0.35], ['#33383d', 1, 0], ['#dfe5e9', 0.34, -0.22]] as const) { b.beginPath(); pts.forEach(([x, y], i) => b[i ? 'lineTo' : 'moveTo'](x, y + dy * u)); b.strokeStyle = c; b.lineWidth = w * lwk * u; b.stroke() }
    }
    for (const [at, dy, w] of [[farBend, 2, 0.65], [nearBend, 4.4, 0.8]] as const) rail([...Array.from({ length: 25 }, (_, i) => at(i / 24)), P(108.8, dy)], w)
    // The dark swallows the far end of the rails.
    b.save(); roundPoly(b, px(hole), 1.4 * u); b.clip()
    b.fillStyle = lin(b, 0, hz - 6 * u, 0, hz + 0.6 * u, ['rgba(12,6,3,1)', 'rgba(12,6,3,0.92)', 'rgba(12,6,3,0.5)', 'rgba(12,6,3,0.15)', 'rgba(12,6,3,0)']); b.fillRect(X(11), hz - 6 * u, 19 * u, 6.6 * u)
    b.restore()

    // ---- timber frame ----
    beam(P(12.4, 1), P(13, -19.4), 2.7); beam(P(28.6, 1), P(28, -19.4), 2.7)
    beam(P(13.4, -14.4), P(17.6, -18.8), 1.3); beam(P(27.6, -14.4), P(23.4, -18.8), 1.3)
    // Lagging boards holding back the rock above the cap.
    for (let i = 0; i < 8; i++) beam(P(12.6 + i * 2.25, -19.8), P(12.5 + i * 2.25, -23.6 - hash(i * 3.7) * 1.1), 1.9, i % 3 === 1 ? 1 : 0)
    beam(P(9, -20.6), P(32, -20.6), 3.1)
    for (const x of [12.8, 28.2]) { b.beginPath(); b.roundRect(X(x - 1.1), hz - 22 * u, 2.2 * u, 3.6 * u, 0.3 * u); b.fillStyle = lin(b, X(x - 1.1), 0, X(x + 1.1), 0, ['#3a3f44', '#6a7076']); b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.5; b.stroke(); bolt(x, -21.2); bolt(x, -19.4) }
    // The sign, hung on two chains, not quite level.
    b.save(); b.translate(X(20.5), hz - 16.2 * u); b.rotate(-0.035)
    b.strokeStyle = '#2a2420'; b.lineWidth = 0.3 * u
    for (const d of [-4.2, 4.2]) { b.beginPath(); b.moveTo(d * u, -3 * u); b.lineTo(d * u, -1.4 * u); b.stroke() }
    b.beginPath(); b.roundRect(-5.6 * u, -1.6 * u, 11.2 * u, 3.4 * u, 0.4 * u); b.fillStyle = lin(b, 0, -1.6 * u, 0, 1.8 * u, ['#b98a52', '#94662f', '#7a5026']); b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.8; b.stroke()
    b.strokeStyle = 'rgba(58,32,14,0.4)'; b.lineWidth = 0.2 * u; b.beginPath(); b.moveTo(-5 * u, 0.9 * u); b.lineTo(5 * u, 0.7 * u); b.stroke()
    b.fillStyle = '#3a2010'; b.font = `700 ${2.5 * u}px Rye, Georgia, serif`; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('MINE', 0, 0.2 * u)
    b.restore()
    // The lantern's bracket (the lantern itself flickers: drawn each frame).
    b.beginPath(); b.moveTo(...P(31.4, -21)); b.lineTo(...P(34.5, -21)); b.lineTo(...P(34.5, -19.8)); b.strokeStyle = INK; b.lineWidth = 0.75 * u; b.stroke(); b.strokeStyle = '#5a6066'; b.lineWidth = 0.4 * u; b.stroke()

    // ---- what's lying around ----
    for (const [x, dy, r, s] of [[-2.6, 2.4, 2.4, 41], [0.8, 3.4, 1.5, 43], [9, 3.5, 1, 45]] as const) { shadow(x, dy + r * 0.65, r * 1.2, r * 0.35); boulder(x, dy, r, s) }
    shadow(5.4, 3.4, 3.2, 0.8); barrelOf(5.4, 3.4, 4.8, 6.4)
    // Buffer stop: two braced posts and a beam.
    shadow(110.4, 4.8, 3.6, 0.8)
    beam(P(112.6, 4.8), P(109.6, 0.2), 0.9, 1); beam(P(109, 4.9), P(109, -1.4), 1.2); beam(P(110.6, 3.2), P(110.6, -2.4), 1.1, 1); beam(P(108.4, -0.2), P(111.2, -1.6), 1.6)

    cart()
    pick()
    glowExact(b, X(58), hz - 12 * u, 12 * u, '#ffe08a', 0.35)
  }

  /** A shovel stuck in a mound of sand. */
  function shovel() {
    const b0: Pt = [X(45.4), hz + 0.5 * u], t1: Pt = [X(43.6), hz - 15.3 * u]
    shadow(45.2, 0.9, 3.2, 0.6)
    b.beginPath(); b.moveTo(...b0); b.lineTo(...t1); b.strokeStyle = INK; b.lineWidth = 1.2 * u; b.stroke(); b.strokeStyle = '#8a5a2a'; b.lineWidth = 0.75 * u; b.stroke()
    b.beginPath(); b.ellipse(t1[0], t1[1] - 1.1 * u, 1.3 * u, 1.1 * u, -0.15, 0, Math.PI * 2); b.strokeStyle = INK; b.lineWidth = 0.95 * u; b.stroke(); b.strokeStyle = '#8a5a2a'; b.lineWidth = 0.5 * u; b.stroke()
    const bl: Pt[] = [[b0[0] - 2.3 * u, b0[1] - 5.6 * u], [b0[0] + 2.1 * u, b0[1] - 5.9 * u], [b0[0] + 2.3 * u, b0[1] - 2.2 * u], [b0[0] + 0.2 * u, b0[1] + 0.2 * u], [b0[0] - 2.3 * u, b0[1] - 1.9 * u]]
    roundPoly(b, bl, 0.7 * u); b.fillStyle = lin(b, b0[0] - 2.3 * u, 0, b0[0] + 2.3 * u, 0, ['#8a9298', '#b4bcc2', '#e0e6ea']); b.fill(); b.strokeStyle = '#24282c'; b.lineWidth = lw * 0.8; b.stroke()
    b.beginPath(); b.moveTo(b0[0] - 0.1 * u, b0[1] - 5.4 * u); b.lineTo(b0[0] + 0.1 * u, b0[1] - 1.6 * u); b.strokeStyle = 'rgba(50,56,60,0.6)'; b.lineWidth = 0.4 * u; b.stroke()
    ellipse(b, b0[0], hz + 0.5 * u, 3 * u, 0.85 * u); b.fillStyle = lin(b, 0, hz - 0.3 * u, 0, hz + 1.4 * u, ['#f0cc8a', '#c99a55']); b.fill()
  }

  /** The ore cart, heaped with gold (Nugs rides on top). */
  function cart() {
    shadow(59, 4.9, 13, 1.3)
    const body: Pt[] = px([[47.5, -8.5], [70.5, -8.5], [67.5, 1.2], [50.5, 1.2]])
    blob(b, px([[48.5, -8.6], [51, -11.8], [54.5, -12.6], [57.5, -14.6], [60.5, -14.8], [63.5, -13.4], [67, -12.4], [69.5, -9.8], [69.6, -8.4]]))
    b.fillStyle = rad(b, X(61), hz - 14 * u, 13 * u, [[0, '#fff3b0'], [0.35, '#ffd34d'], [0.75, '#f2b325'], [1, '#c97a0e']]); b.fill(); b.strokeStyle = '#5a3208'; b.lineWidth = lw * 0.8; b.stroke()
    const hr = rng(9)
    for (let k = 0; k < 18; k++) { const nx = 49.6 + hr() * 19, ny = -9.4 - hr() * (nx > 54 && nx < 65 ? 4.4 : 2.2), s = 0.6 + hr() * 0.5; ellipse(b, X(nx), hz + ny * u, 0.9 * s * u, 0.7 * s * u, hr()); b.fillStyle = rad(b, X(nx) + 0.3 * u, hz + (ny - 0.3) * u, 1.2 * u, [[0, '#fff3c4'], [0.4, '#f2b325'], [1, '#b8650a']]); b.fill(); b.strokeStyle = 'rgba(120,66,10,0.45)'; b.lineWidth = lw * 0.35; b.stroke() }
    roundPoly(b, body, 1.2 * u); b.fillStyle = lin(b, X(47), 0, X(71), 0, ['#54331a', '#7a4c22', '#9a6a3a', '#a87642']); b.fill()
    b.save(); b.clip()
    b.fillStyle = lin(b, 0, hz - 8.5 * u, 0, hz + 1.2 * u, ['rgba(255,220,150,0.12)', 'rgba(0,0,0,0)', 'rgba(30,14,4,0.4)']); b.fillRect(X(46), hz - 9 * u, 26 * u, 11 * u)
    b.strokeStyle = 'rgba(40,22,10,0.75)'; b.lineWidth = 0.4 * u
    for (const dy of [-5.5, -2.3]) { b.beginPath(); b.moveTo(X(47), hz + dy * u); b.lineTo(X(71), hz + dy * u); b.stroke() }
    b.strokeStyle = 'rgba(58,32,14,0.35)'; b.lineWidth = 0.2 * u
    for (let k = 0; k < 14; k++) { const x = 48 + hash(k * 4.3) * 20, dy = -7.8 + hash(k * 2.9) * 8; b.beginPath(); b.moveTo(X(x), hz + dy * u); b.lineTo(X(x + 1.4 + hash(k) * 1.6), hz + (dy + 0.1) * u); b.stroke() }
    for (const bx of [51.6, 65.8]) { b.beginPath(); b.roundRect(X(bx), hz - 8.5 * u, 1.5 * u, 10.5 * u, 0.3 * u); b.fillStyle = lin(b, X(bx), 0, X(bx + 1.5), 0, ['#6a7278', '#aab2b8', '#d8dee2']); b.fill(); for (const ry of [-7, -3.6, -0.4]) { ellipse(b, X(bx + 0.75), hz + ry * u, 0.32 * u, 0.32 * u); b.fillStyle = '#f0f4f6'; b.fill() } }
    b.restore()
    roundPoly(b, body, 1.2 * u); b.strokeStyle = INK; b.lineWidth = lw; b.stroke()
    b.beginPath(); b.roundRect(X(46.8), hz - 9.6 * u, 24.4 * u, 1.7 * u, 0.85 * u); b.fillStyle = lin(b, 0, hz - 9.6 * u, 0, hz - 7.9 * u, ['#eef2f4', '#8a9196', '#4a5157']); b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.8; b.stroke()
    // Undercarriage: an iron sill, then wheels standing on the near rail.
    b.beginPath(); b.roundRect(X(51), hz + 0.8 * u, 16 * u, 1.1 * u, 0.4 * u); b.fillStyle = '#33383d'; b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.6; b.stroke()
    for (const wx of [54, 64]) {
      const cx = X(wx), cy = hz + 1.7 * u
      ellipse(b, cx, cy, 2.8 * u, 2.8 * u); b.fillStyle = lin(b, cx - 2.8 * u, 0, cx + 2.8 * u, 0, ['#33383d', '#5c6268']); b.fill(); b.strokeStyle = INK; b.lineWidth = lw; b.stroke()
      ellipse(b, cx, cy, 2.1 * u, 2.1 * u); b.fillStyle = '#2a1a14'; b.fill()
      b.strokeStyle = '#6a7076'; b.lineWidth = 0.45 * u
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI + 0.2; b.beginPath(); b.moveTo(cx - Math.cos(a) * 2 * u, cy - Math.sin(a) * 2 * u); b.lineTo(cx + Math.cos(a) * 2 * u, cy + Math.sin(a) * 2 * u); b.stroke() }
      ellipse(b, cx, cy, 0.8 * u, 0.8 * u); b.fillStyle = rad(b, cx + 0.3 * u, cy - 0.3 * u, 1.1 * u, [[0, '#f0f4f6'], [1, '#6a7076']]); b.fill()
      b.beginPath(); b.arc(cx, cy, 2.5 * u, Math.PI * 1.45, Math.PI * 1.98); b.strokeStyle = 'rgba(226,232,236,0.8)'; b.lineWidth = 0.35 * u; b.stroke()
    }
  }

  /** The pickaxe: one point of its head in the sand, its handle leaning on the cart's rim. */
  function pick() {
    const foot: Pt = P(77.6, 3.9), top: Pt = P(70.1, -12.2)
    const L = Math.hypot(top[0] - foot[0], top[1] - foot[1]), ux = (top[0] - foot[0]) / L, uy = (top[1] - foot[1]) / L, nx = -uy, ny = ux
    shadow(76.4, 5.8, 5.4, 0.8)
    // Its shadow on the cart's side.
    b.save(); roundPoly(b, px([[47.5, -8.5], [70.5, -8.5], [67.5, 1.2], [50.5, 1.2]]), 1.2 * u); b.clip()
    b.beginPath(); b.moveTo(...P(69.4, -9)); b.lineTo(...P(66.4, 1.6)); b.strokeStyle = 'rgba(30,14,4,0.4)'; b.lineWidth = 1.3 * u; b.stroke(); b.restore()
    // Handle: thicker toward the head, worn smooth at the grip.
    const at = (k: number, w: number): [Pt, Pt] => [[foot[0] + ux * L * k + nx * w * u, foot[1] + uy * L * k + ny * w * u], [foot[0] + ux * L * k - nx * w * u, foot[1] + uy * L * k - ny * w * u]]
    const [a0, a1] = at(-0.04, 0.72), [m0, m1] = at(0.5, 0.5), [e0, e1] = at(1, 0.62)
    b.beginPath(); b.moveTo(...a0); b.quadraticCurveTo(m0[0], m0[1], e0[0], e0[1]); b.lineTo(...e1); b.quadraticCurveTo(m1[0], m1[1], a1[0], a1[1]); b.closePath()
    b.fillStyle = lin(b, m1[0], m1[1], m0[0], m0[1], ['#6a4020', '#a87440', '#c99a5c']); b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.8; b.stroke()
    // Head: a gentle curve tapering to two points, the near one buried.
    const head = (s: number, off: number): Pt => [foot[0] + nx * s * 6.2 * u + ux * (-(1 - s * s) * 1.1 + 0.5 + off) * u, foot[1] + ny * s * 6.2 * u + uy * (-(1 - s * s) * 1.1 + 0.5 + off) * u]
    const up: Pt[] = [], down: Pt[] = []
    for (let i = 0; i <= 16; i++) { const s = -1 + i / 8, th = (1 - Math.abs(s)) * 0.95 + 0.1; up.push(head(s, th)); down.push(head(s, -th)) }
    b.beginPath(); curve(b, up); b.lineTo(...down[16]); curve(b, [...down].reverse(), false, false); b.closePath()
    b.fillStyle = lin(b, foot[0] - ux * 1.5 * u, foot[1] - uy * 1.5 * u, foot[0] + ux * 1.6 * u, foot[1] + uy * 1.6 * u, ['#4a5157', '#8a9298', '#eef2f4']); b.fill(); b.strokeStyle = '#24282c'; b.lineWidth = lw * 0.8; b.stroke()
    roundPoly(b, [...at(0.055, 1), ...at(-0.055, 1).reverse()], 0.3 * u); b.fillStyle = '#5a6066'; b.fill(); b.strokeStyle = '#24282c'; b.lineWidth = lw * 0.7; b.stroke()
    // Sand heaped over the buried point.
    const [bx, by] = head(foot[0] + nx * 6 * u < foot[0] ? 0.82 : -0.82, 0)
    ellipse(b, bx, by + 0.45 * u, 1.9 * u, 0.62 * u); b.fillStyle = lin(b, 0, by - 0.3 * u, 0, by + 1.3 * u, ['#f0cc8a', '#c99a55']); b.fill()
  }

  /** The prospector's camp on the far bank: tent, fire ring and kettle, a sluice by the water. */
  function camp() {
    // Canvas tent: front flaps, a lit side, guy ropes.
    const tx = 20, base = 2.2
    shadow(tx, base + 0.5, 11, 1.3)
    b.strokeStyle = '#6a4a2a'; b.lineWidth = 0.28 * u
    for (const [x0, y0, x1, y1] of [[13.4, -2, 9.6, 2.8], [28.6, -6, 33, 2.6], [20, -8.2, 14, 3.2]] as const) { b.beginPath(); b.moveTo(...P(x0, y0)); b.lineTo(...P(x1, y1)); b.stroke() }
    roundPoly(b, px([[tx, -8.4], [28.8, -6.9], [31.6, 1.4], [27, base]]), 0.5 * u); b.fillStyle = lin(b, X(20), 0, X(32), 0, ['#cdb487', '#f2e2bb', '#fdf0d0']); b.fill(); b.strokeStyle = '#3a2414'; b.lineWidth = lw; b.stroke()
    b.strokeStyle = 'rgba(140,108,64,0.5)'; b.lineWidth = 0.3 * u
    for (const k of [0.35, 0.68]) { b.beginPath(); b.moveTo(...P(20 + 8.8 * k, -8.4 + 1.5 * k)); b.quadraticCurveTo(X(24 + 8 * k), hz - 3 * u, X(27 + 4.6 * k), hz + (2.2 - 0.8 * k) * u); b.stroke() }
    roundPoly(b, px([[13, base + 0.2], [tx, -8.4], [27, base + 0.2]]), 0.5 * u); b.fillStyle = lin(b, X(13), 0, X(27), 0, ['#b8a074', '#e0cda0', '#efdfb8']); b.fill(); b.strokeStyle = '#3a2414'; b.lineWidth = lw; b.stroke()
    b.beginPath(); b.moveTo(...P(17.6, base + 0.2)); b.quadraticCurveTo(X(19.4), hz - 2 * u, X(20), hz - 5.4 * u); b.quadraticCurveTo(X(20.6), hz - 1.6 * u, X(22.6), hz + (base + 0.2) * u); b.closePath(); b.fillStyle = lin(b, 0, hz - 5 * u, 0, hz + 2 * u, ['#1a0f08', '#3a2414']); b.fill()
    b.beginPath(); b.moveTo(...P(22.6, base + 0.2)); b.quadraticCurveTo(X(21.4), hz - 1.4 * u, X(20.2), hz - 5 * u); b.lineTo(X(23.8), hz + (base + 0.2) * u); b.closePath(); b.fillStyle = '#f7ead0'; b.fill(); b.strokeStyle = '#3a2414'; b.lineWidth = lw * 0.6; b.stroke()
    beam(P(20, -8), P(20, -10.4), 0.6)
    roundPoly(b, px([[15.2, -1.4], [17, -1.9], [17.4, -0.2], [15.4, 0.2]]), 0.2 * u); b.fillStyle = '#a0764a'; b.fill(); b.setLineDash([0.4 * u, 0.4 * u]); b.strokeStyle = '#3a2414'; b.lineWidth = 0.18 * u; b.stroke(); b.setLineDash([])
    crate(9.2, 3.4, 3.8, 2.8); wheel(8.2, 0.9, 2.9)

    // Fire ring, logs and a kettle on a tripod (the flames are drawn each frame).
    const fx = X(FIRE), fb = hz + 3 * u
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; ellipse(b, fx + Math.cos(a) * 3.5 * u, fb + 0.5 * u + Math.sin(a) * 1 * u, (0.75 + hash(k) * 0.25) * u, 0.58 * u); b.fillStyle = rad(b, fx + Math.cos(a) * 3.5 * u, fb + Math.sin(a) * u, 1.1 * u, [[0, k % 2 ? '#b0a490' : '#8f8474'], [1, '#4a4238']]); b.fill(); b.strokeStyle = '#2a2420'; b.lineWidth = lw * 0.5; b.stroke() }
    for (const [d, c] of [[1, '#5a3618'], [-1, '#7a4e26']] as const) { b.beginPath(); b.moveTo(fx - 2.4 * u, fb + d * 0.4 * u); b.lineTo(fx + 2.4 * u, fb - d * 0.4 * u); b.strokeStyle = INK; b.lineWidth = 1.2 * u; b.stroke(); b.strokeStyle = c; b.lineWidth = 0.8 * u; b.stroke() }
    for (const d of [-3.8, 3.8]) { b.beginPath(); b.moveTo(...P(FIRE + d, 3.2)); b.lineTo(...P(FIRE, -8.6)); b.strokeStyle = INK; b.lineWidth = 0.75 * u; b.stroke(); b.strokeStyle = '#7a4e26'; b.lineWidth = 0.42 * u; b.stroke() }
    b.beginPath(); b.moveTo(...P(FIRE, -8.4)); b.lineTo(...P(FIRE, -6.4)); b.strokeStyle = '#2a2420'; b.lineWidth = 0.25 * u; b.stroke()
    b.beginPath(); b.moveTo(...P(FIRE - 1.5, -6.2)); b.quadraticCurveTo(X(FIRE - 1.7), hz - 3.6 * u, X(FIRE), hz - 3.5 * u); b.quadraticCurveTo(X(FIRE + 1.7), hz - 3.6 * u, X(FIRE + 1.5), hz - 6.2 * u); b.closePath(); b.fillStyle = lin(b, X(FIRE - 1.6), 0, X(FIRE + 1.6), 0, ['#1c2024', '#3a4046', '#6a7076']); b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.6; b.stroke()
    // A log to sit on.
    shadow(50, 4.1, 4, 0.7); beam(P(46.6, 3.3), P(53.6, 3.5), 1.8, 1); ellipse(b, X(53.6), hz + 3.5 * u, 0.55 * u, 0.9 * u); b.fillStyle = '#c99a5c'; b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.5; b.stroke()

    // The sluice: a long trough stepping down to the river, gravel on its riffles.
    const s0 = P(63, -3.4), s1 = P(84, 4.4)
    shadow(74, 4.6, 12, 1)
    for (const [x, dy0, dy1] of [[66, -2.4, 3.4], [74, 0.4, 4.6], [81, 3, 5.6]] as const) { beam(P(x - 1.1, dy1), P(x, dy0), 0.7, 1); beam(P(x + 1.1, dy1), P(x, dy0), 0.7, 1) }
    beam([s0[0], s0[1] - 0.7 * u], [s1[0], s1[1] - 0.7 * u], 1.2, 1)
    b.beginPath(); b.moveTo(s0[0], s0[1] - 0.2 * u); b.lineTo(s1[0], s1[1] - 0.2 * u); b.strokeStyle = '#4fb8b4'; b.lineWidth = 0.9 * u; b.stroke()
    for (let i = 1; i < 9; i++) { const k = i / 9, x = s0[0] + (s1[0] - s0[0]) * k, y = s0[1] + (s1[1] - s0[1]) * k; b.beginPath(); b.moveTo(x, y - 1.1 * u); b.lineTo(x - 0.3 * u, y + 0.5 * u); b.strokeStyle = '#5e3a1c'; b.lineWidth = 0.45 * u; b.stroke() }
    beam([s0[0], s0[1] + 0.8 * u], [s1[0], s1[1] + 0.8 * u], 1.3)
    boulder(86.6, 5.6, 0.9, 71, ['#cfc4ae', '#9a8e78', '#5e554a']); boulder(61.6, 3.6, 1, 73, ['#cfc4ae', '#9a8e78', '#5e554a'])
  }

  function wheel(x: number, dy: number, r: number) {
    const cx = X(x), cy = hz + dy * u
    for (const [c, w] of [[INK, 1.05], ['#8a5a2a', 0.66]] as const) { ellipse(b, cx, cy, r * 0.92 * u, r * u); b.strokeStyle = c; b.lineWidth = w * u; b.stroke() }
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI + 0.3; b.beginPath(); b.moveTo(cx - Math.cos(a) * r * 0.9 * u, cy - Math.sin(a) * r * u); b.lineTo(cx + Math.cos(a) * r * 0.9 * u, cy + Math.sin(a) * r * u); b.strokeStyle = INK; b.lineWidth = 0.55 * u; b.stroke(); b.strokeStyle = '#a87440'; b.lineWidth = 0.32 * u; b.stroke() }
    ellipse(b, cx, cy, 0.7 * u, 0.75 * u); b.fillStyle = '#5a3618'; b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.6; b.stroke()
  }

  return { floor, mineYard, camp, shadow, sage, sand }
}
