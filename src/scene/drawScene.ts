// Pixel-art scene renderer: a gold-rush canyon at sunset, with Nugs the nugget.
//
// Everything is placed in 130×281 design units and mapped to the buffer with a uniform scale
// `u`, so detail grows with the screen. Endless layers (sky, mesas, river, clouds) and the
// canyon walls stretch to the full width. Shading uses 4×4 Bayer dithering throughout.
// The static background is cached per variant and size; animated parts are drawn each frame.

export type SceneVariant = 'title' | 'pan' | 'shake' | 'result'
export type SceneOutcome = 'gold' | 'fool'

export interface SceneOptions {
  variant: SceneVariant
  /** gold: still in (or struck gold). fool: knocked out. */
  outcome: SceneOutcome
  /** prefers-reduced-motion: no rocking pan, no coin rain, slower water. */
  reducedMotion: boolean
}

type Pt = [number, number]
interface Mask {
  x0: number
  y0: number
  w: number
  h: number
  m: Uint8Array
}
type Mood = 'happy' | 'wave' | 'nervous' | 'joy' | 'sad'

const SLOW_WATER = 0.25
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const SKY = ['#4a2350', '#7a2c5c', '#b83d5a', '#d4505a', '#ea7352', '#f59a58', '#fbbf6a', '#ffdf8c']
const RIVER = ['#2aa7a8', '#1f8f97', '#187a86', '#126673', '#0d5460', '#0a4450', '#083a45']
const GOLD_PAL = { light: '#ffe98a', mid: '#f2b325', dark: '#c97a0e', deep: '#9a5a08', line: '#3a2008', shine: '#fffbe0' }
const FOOL_PAL = { light: '#e6e09a', mid: '#bdb45a', dark: '#8a8230', deep: '#6f6a22', line: '#2a2a10', shine: '#f4f1c8' }

export function sceneLabel(variant: SceneVariant): string {
  return variant === 'title'
    ? 'Pixel-art sunset canyon: Nugs the gold nugget waves from a cart of gold beside a mine and a river'
    : 'Pixel-art sunset river: Nugs the gold nugget sits in a gold pan'
}

export function createSceneRenderer() {
  const t0 = performance.now()
  let img: ImageData | null = null
  let buf = new Uint32Array(0)
  let bg = new Uint32Array(0)
  let sk = new Uint8Array(0)
  let bgKey = ''
  const C: Record<string, number> = {}

  function draw(cv: HTMLCanvasElement, { variant: v, outcome: out, reducedMotion }: SceneOptions) {
    const W = cv.width, H = cv.height
    if (W < 4 || H < 4) return
    const ctx = cv.getContext('2d'); if (!ctx) return
    if (!img || img.width !== W || img.height !== H) { img = ctx.createImageData(W, H); buf = new Uint32Array(img.data.buffer); bgKey = '' }
    const t = (performance.now() - t0) / 1000
    const tw = reducedMotion ? t * SLOW_WATER : t

    // Design space → buffer: uniform scale, centered horizontally, anchored to the bottom.
    const u = Math.min(W / 130, H / 281)
    const ox = W / 2 - 65 * u, oy = H - 281 * u
    const X = (x: number) => ox + x * u
    const Y = (y: number) => oy + y * u
    const line = Math.max(1, Math.round(u * 0.6))

    // ---- drawing primitives ------------------------------------------------------------
    const col = (h: string) => { if (C[h] === undefined) C[h] = (0xff000000 | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16)) >>> 0; return C[h] }
    const dith = (x: number, y: number, f: number) => f * 16 > BAYER[((y & 3) * 4) + (x & 3)]
    const hash = (n: number) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s) }
    const rng = (a: number) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296 }
    let tgt = buf
    const px = (x: number, y: number, c: number) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H) tgt[y * W + x] = c }
    const rect = (x: number, y: number, w: number, h: number, c: string) => {
      const cc = col(c), x0 = Math.round(x), y0 = Math.round(y), x1 = Math.max(x0 + 1, Math.round(x + w)), y1 = Math.max(y0 + 1, Math.round(y + h))
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) px(i, j, cc)
    }
    /** A line of thickness `w` buffer pixels. */
    const seg = (x0: number, y0: number, x1: number, y1: number, c: string, w = line) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
      for (let i = 0; i <= n; i++) rect(x0 + (x1 - x0) * i / n - w / 2, y0 + (y1 - y0) * i / n - w / 2, w, w, c)
    }
    /** Filled circle. */
    const disc = (cx: number, cy: number, r: number, c: string) => {
      const cc = col(c), R = Math.max(0.5, r)
      for (let j = Math.floor(-R); j <= R; j++) for (let i = Math.floor(-R); i <= R; i++) if (i * i + j * j <= R * R + 0.25) px(cx + i, cy + j, cc)
    }
    /** Round-capped stroke along a polyline; the radius tapers linearly from r0 to r1. */
    const brush = (pts: Pt[], r0: number, c: string, r1 = r0) => {
      let total = 0
      for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
      let d = 0
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L * 2))
        for (let k = 0; k <= n; k++) { const f = k / n; disc(ax + (bx - ax) * f, ay + (by - ay) * f, r0 + (r1 - r0) * ((d + L * f) / (total || 1)), c) }
        d += L
      }
      if (pts.length === 1) disc(pts[0][0], pts[0][1], r0, c)
    }
    /** An outlined stroke: the outline goes down first so overlapping strokes join seamlessly. */
    const stroke = (pts: Pt[], r: number, fill: string, ink: string, r1 = r) => { brush(pts, r + line, ink, r1 + line); brush(pts, r, fill, r1) }
    const inPoly = (P: Pt[], x: number, y: number) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) s = !s } return s }
    const mask = (P: Pt[]): Mask => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
      P.forEach((p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]) })
      x0 = Math.max(-1, Math.floor(x0) - 1); y0 = Math.max(-1, Math.floor(y0) - 1); x1 = Math.min(W, Math.ceil(x1) + 1); y1 = Math.min(H, Math.ceil(y1) + 1)
      const w = Math.max(0, x1 - x0 + 1), h = Math.max(0, y1 - y0 + 1), m = new Uint8Array(w * h)
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inPoly(P, x0 + i + 0.5, y0 + j + 0.5)) m[j * w + i] = 1
      return { x0, y0, w, h, m }
    }
    const has = (M: Mask, x: number, y: number) => { const i = x - M.x0, j = y - M.y0; return i >= 0 && j >= 0 && i < M.w && j < M.h && M.m[j * M.w + i] === 1 }
    const each = (M: Mask, fn: (x: number, y: number) => void) => { for (let j = 0; j < M.h; j++) for (let i = 0; i < M.w; i++) if (M.m[j * M.w + i]) fn(M.x0 + i, M.y0 + j) }
    const fillM = (M: Mask, c: number) => each(M, (x, y) => px(x, y, c))
    const lineM = (M: Mask, c: number, f?: (x: number, y: number) => boolean) => { for (let j = -1; j <= M.h; j++) for (let i = -1; i <= M.w; i++) { const x = M.x0 + i, y = M.y0 + j; if (!has(M, x, y) && (has(M, x - 1, y) || has(M, x + 1, y) || has(M, x, y - 1) || has(M, x, y + 1)) && (!f || f(x, y))) px(x, y, c) } }
    const poly = (P: Pt[], c: string, o?: string) => { const M = mask(P); fillM(M, col(c)); if (o) lineM(M, col(o)); return M }
    /** Ellipse polygon, optionally rotated. */
    const ell = (cx: number, cy: number, rx: number, ry: number, rot = 0, n = 32) => {
      const P: Pt[] = [], cs = Math.cos(rot), sn = Math.sin(rot)
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry; P.push([cx + ex * cs - ey * sn, cy + ex * sn + ey * cs]) }
      return P
    }
    /** Dithered disc that fades out toward its edge. */
    const glow = (cx: number, cy: number, r: number, c: string, strength = 0.6) => {
      const cc = col(c)
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j) / r; if (d < 1 && dith(Math.floor(cx + i), Math.floor(cy + j), (1 - d) * strength)) px(cx + i, cy + j, cc) }
    }
    const at = (x0: number, y0: number, pts: Pt[], k = u): Pt[] => pts.map((p) => [x0 + p[0] * k, y0 + p[1] * k])
    const sparkle = (x: number, y: number, ph: number, big = 1) => {
      if (ph > 0.16) return
      const r = Math.max(1, Math.round(u * 0.6 * big))
      rect(x - r / 2, y - r / 2, r, r, '#ffffff')
      const a = (ph < 0.08 ? 3 : 2) * r
      for (let i = 1; i <= a; i++) { const c = col(i > a / 2 ? '#ffe9a8' : '#fff7d6'); px(x - i, y, c); px(x + i, y, c); px(x, y - i, c); px(x, y + i, c) }
    }

    const title = v === 'title'
    const hz = Math.round(Y(title ? 118 : 78))
    const sunX = X(96), sunY = hz - (title ? 40 : 26) * u
    const key = `${v}:${W}x${H}`

    // ---- cached background ---------------------------------------------------------------
    if (bgKey !== key) {
      const nbg = new Uint32Array(W * H); tgt = nbg
      const SK = SKY.map(col)
      for (let y = 0; y < hz; y++) { const p = Math.pow(y / hz, 0.85) * (SK.length - 1), i = Math.min(SK.length - 2, Math.floor(p)), f = p - i; for (let x = 0; x < W; x++) nbg[y * W + x] = dith(x, y, f) ? SK[i + 1] : SK[i] }

      // Sun: soft halo, warm disc, and thin cloud bands across its lower half.
      const R0 = 30 * u
      for (let y = Math.floor(sunY - R0); y <= sunY + R0 && y < hz; y++) for (let x = Math.floor(sunX - R0); x <= sunX + R0; x++) {
        const d = Math.hypot(x + 0.5 - sunX, y + 0.5 - sunY) / u
        if (d < 9) px(x, y, col(d < 6 && y < sunY - u ? '#fffbe6' : '#fff3c4'))
        else if (d < 12) px(x, y, col('#ffe08a'))
        else if (d < 18 && dith(x, y, 0.55 - (d - 12) / 15)) px(x, y, col('#ffd27a'))
        else if (d < 30 && dith(x, y, 0.25 - (d - 18) / 50)) px(x, y, col('#ffbf7a'))
      }
      for (const [dy, h] of [[3, 1.2], [6, 1.4], [8.6, 1]]) rect(sunX - 12 * u, sunY + dy * u, 24 * u, h * u, '#f59a58')
      const skySet = new Set(SK.concat(['#fffbe6', '#fff3c4', '#ffe08a', '#ffd27a', '#ffbf7a', '#f59a58'].map(col)))

      // Three mesa layers, tiled across the width; farther = paler and dithered into the sky.
      const tile = 130 * u
      for (let k = Math.floor(-ox / tile) - 1; ox + k * tile < W; k++) {
        const bx = ox + k * tile
        const far = mask(at(bx, hz, [[0, 0], [0, -16], [10, -17], [13, -24], [27, -24], [30, -15], [52, -14], [55, -28], [70, -28], [73, -14], [104, -13], [107, -21], [120, -21], [123, -16], [130, -16], [130, 0]]))
        each(far, (x, y) => px(x, y, col(dith(x, y, 0.5) ? '#e7998e' : '#d98493')))
        each(mask(at(bx, hz, [[0, 0], [0, -10], [14, -11], [18, -19], [34, -19], [38, -9], [60, -8], [64, -23], [84, -23], [88, -8], [130, -9], [130, 0]])), (x, y) => {
          const b = Math.floor((hz - y) / u) % 5
          px(x, y, col(b === 0 && dith(x, y, 0.5) ? '#b45e7a' : b === 3 && dith(x, y, 0.35) ? '#d98a96' : '#c86c86'))
        })
        for (const [a, b, c2] of [[18, 34, -19], [64, 84, -23]]) { rect(bx + a * u, hz + c2 * u, (b - a) * u, 1.2 * u, '#e8a0a6'); poly(at(bx, hz, [[b - 4, c2], [b, c2], [b + 4, -8], [b - 1, -8]]), '#a8557a') }
        const near = mask(at(bx, hz, [[0, 0], [0, -4], [22, -5], [26, -14], [44, -14], [47, -4], [96, -4], [100, -16], [118, -16], [121, -5], [130, -5], [130, 0]]))
        each(near, (x, y) => { const b = Math.floor((hz - y) / u) % 4; px(x, y, col(b === 1 && dith(x, y, 0.45) ? '#7a3558' : hash(x * 17 + y * 5) > 0.96 ? '#a8557a' : '#8f4166')) })
        lineM(near, col('#5e2848'), (_x, y) => y < hz - 4.5 * u)
        poly(at(bx, hz, [[26, -14], [44, -14], [45, -12], [27, -12]]), '#b85f80')
        poly(at(bx, hz, [[100, -16], [118, -16], [119, -14], [101, -14]]), '#b85f80')
        poly(at(bx, hz, [[40, -14], [44, -14], [47, -4], [43, -4]]), '#6e2f50')
        poly(at(bx, hz, [[114, -16], [118, -16], [121, -5], [117, -5]]), '#6e2f50')
      }

      // Canyon walls pinned to the screen edges: strata, lit faces, shadowed clefts, cracks.
      const s = title ? 1 : 0.55
      const cliff = (x0: number, pts: Pt[], lit: Pt[][], dark: Pt[][], cracks: Pt[][]) => {
        const map = (T: Pt[]) => T.map((p): Pt => [x0 + p[0] * u, hz + p[1] * s * u])
        const M = mask(map(pts))
        each(M, (x, y) => {
          const b = (Math.floor((y - hz) / u) + 700) % 9
          let c = '#c4562e'
          if (b < 2 && dith(x, y, 0.65)) c = '#a8442a'
          else if (b === 4 && dith(x, y, 0.5)) c = '#d9763f'
          else if (b === 6) c = dith(x, y, 0.3) ? '#b24c2c' : c
          const g = hash(x * 13 + y * 7)
          if (g > 0.965) c = '#e08a52'; else if (g < 0.03) c = '#8f3a28'
          px(x, y, col(c))
        })
        lit.forEach((T) => each(mask(map(T)), (x, y) => { if (has(M, x, y)) px(x, y, col(dith(x, y, 0.8) ? '#e8955a' : '#d9763f')) }))
        dark.forEach((T) => each(mask(map(T)), (x, y) => { if (has(M, x, y) && dith(x, y, 0.75)) px(x, y, col('#7e3226')) }))
        cracks.forEach((T) => { const P = map(T); for (let i = 1; i < P.length; i++) seg(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], '#6a2a20', Math.max(1, Math.round(u * 0.4))) })
        lineM(M, col('#3a1a1e'))
      }
      cliff(0, [[-2, 4], [-2, -92], [8, -96], [14, -88], [20, -90], [26, -70], [24, -58], [30, -44], [28, -30], [34, -14], [38, 4]],
        [[[8, -96], [14, -88], [11, -74]], [[20, -90], [26, -70], [21, -72]], [[24, -58], [30, -44], [25, -46]], [[28, -30], [34, -14], [29, -16]]],
        [[[-2, -70], [10, -60], [-2, -40]], [[-2, -22], [12, -10], [-2, 2]], [[14, -52], [20, -40], [12, -36]]],
        [[[6, -84], [9, -76], [7, -66]], [[17, -30], [20, -22], [18, -12]]])
      cliff(W - 130 * u, [[132, 4], [132, -74], [123, -78], [117, -68], [111, -66], [107, -48], [109, -34], [103, -18], [100, 4]],
        [[[132, -74], [123, -78], [126, -60]], [[132, -40], [122, -30], [132, -20]]],
        [[[117, -68], [111, -66], [114, -54]], [[107, -48], [109, -34], [112, -44]], [[118, -26], [124, -14], [116, -10]]],
        [[[121, -58], [118, -48], [120, -38]]])

      // Sandbank with pebbles and a wet edge.
      const sand = hz + 7 * u
      for (let y = hz; y < sand; y++) for (let x = 0; x < W; x++) {
        let c = '#e0b46c'
        if (y > hz + 3.5 * u && dith(x, y, 0.5)) c = '#c99a55'
        if (y > hz + 5.5 * u) c = dith(x, y, 0.7) ? '#a8824a' : '#c99a55'
        const h = hash(x * 31 + y * 7)
        if (h > 0.94) c = '#b9874a'; else if (h > 0.92) c = '#f0cf8c'
        px(x, y, col(c))
      }
      // Cacti and dry grass on the bank.
      const cactus = (x: number, h: number, k: number) => {
        const base = hz + 1.4 * u, r = 1.5 * k * u, ra = 1.1 * k * u, top = base - h * k * u
        const yl = base - h * 0.42 * k * u, yr = base - h * 0.27 * k * u, xl = x - 4.2 * k * u, xr = x + 3.8 * k * u
        const limbs: [Pt[], number][] = [
          [[[x, base], [x, top + r]], r],
          [[[x, yl], [xl, yl], [xl, base - h * 0.8 * k * u]], ra],
          [[[x, yr], [xr, yr], [xr, base - h * 0.6 * k * u]], ra],
        ]
        for (const [p, rr] of limbs) brush(p, rr + line, '#1e3320')
        for (const [p, rr] of limbs) brush(p, rr, '#3f6b3a')
        // Ribs: arms start at the trunk's edge so the stripes don't cross the trunk.
        const ribs: [Pt[], number][] = [
          [[[x, base], [x, top + r]], r],
          [[[x - r, yl], [xl, yl], [xl, base - h * 0.8 * k * u]], ra],
          [[[x + r, yr], [xr, yr], [xr, base - h * 0.6 * k * u]], ra],
        ]
        const shift = (p: Pt[], dx: number, dy: number) => p.map(([a, b]): Pt => [a + dx, b + dy])
        for (const [p, rr] of ribs) brush(shift(p, rr * 0.5, rr * 0.15), rr * 0.3, '#2c4f2a')
        for (const [p, rr] of ribs) brush(shift(p, -rr * 0.45, -rr * 0.2), rr * 0.28, '#6a9a52')
        for (const [p, rr] of ribs) brush(shift(p, -rr * 0.55, -rr * 0.3), rr * 0.1, '#9cc47a')
        for (const [p, rr] of limbs) for (let i = 1; i < p.length; i++) {
          const [ax, ay] = p[i - 1], [bx2, by2] = p[i], L = Math.hypot(bx2 - ax, by2 - ay), nx = -(by2 - ay) / (L || 1), ny = (bx2 - ax) / (L || 1)
          for (let d = rr * 1.2; d < L; d += 1.8 * u) for (const sd of [-1, 1]) px(ax + (bx2 - ax) * d / L + nx * sd * (rr + line), ay + (by2 - ay) * d / L + ny * sd * (rr + line), col('#e6efc4'))
        }
        disc(x, top + r * 0.1, r * 0.55, '#c0406a'); disc(x - r * 0.15, top, r * 0.3, '#f08aa0')
      }
      if (title) { cactus(X(94), 15, 1); cactus(X(86.5), 7.5, 0.6) } else { cactus(X(44), 9, 0.6); cactus(W - 36 * u, 10, 0.6) }
      for (let k = 0; k < Math.round(W / (6 * u)); k++) {
        const gx = hash(k * 3.1) * W, gy = hz + (0.5 + hash(k * 5.7) * 2) * u
        if (hash(k * 1.3) > 0.55) for (let i = -1; i <= 1; i++) seg(gx, gy, gx + i * 1.2 * u, gy - (1.6 + hash(k + i) * 1.4) * u, i ? '#b59a4a' : '#8a7a3a', Math.max(1, Math.round(u * 0.4)))
      }

      // River: deep gradient, plus a few rocks near the banks.
      const RV = RIVER.map(col)
      for (let y = Math.floor(sand); y < H; y++) { const p = (y - sand) / (H - sand) * (RV.length - 1), i = Math.min(RV.length - 2, Math.max(0, Math.floor(p))), f = p - i; for (let x = 0; x < W; x++) nbg[y * W + x] = dith(x, y, f) ? RV[i + 1] : RV[i] }
      const rock = (x: number, y: number, r: number, seed: number) => {
        const rr = rng(seed), P: Pt[] = []
        for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + rr() * 0.5, q = r * (0.75 + rr() * 0.35); P.push([x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q * 0.7]) }
        const M = mask(P)
        each(M, (xx, yy) => px(xx, yy, col(yy < y - r * 0.1 ? (dith(xx, yy, 0.6) ? '#9a8e78' : '#7d7363') : (yy > y + r * 0.3 ? '#4a4038' : '#665c50'))))
        lineM(M, col('#2a2420'))
      }
      rock(X(10), sand + 9 * u, 4 * u, 11); rock(W - 14 * u, sand + 14 * u, 5 * u, 23); rock(X(30), sand + 22 * u, 2.5 * u, 37)

      if (title) {
        const R = (x: number, dy: number, w: number, h: number, c: string) => rect(X(x), hz + dy * u, w * u, h * u, c)
        const P = (x: number, dy: number): Pt => [X(x), hz + dy * u]
        /** An outlined plank: fill, a lit top edge, wood grain and a dark outline. */
        const plank = (x: number, dy: number, w: number, h: number, fill: string, lit: string) => {
          R(x - 0.4, dy - 0.4, w + 0.8, h + 0.8, '#1a0f0b'); R(x, dy, w, h, fill); R(x, dy, w, Math.min(h, 0.7), lit)
          for (let k = 1; k * 3.2 < Math.max(w, h); k++) { const vertical = h > w; if (hash(k * 9 + x) > 0.35) R(vertical ? x + w * 0.55 : x + k * 3.2, vertical ? dy + k * 3.2 : dy + h * 0.55, vertical ? 0.4 : 1.4, vertical ? 1.4 : 0.4, '#4a2e16') }
        }

        // Mine: a rocky mouth, darkness that deepens inward, a timber frame with a brace.
        poly([P(5, 1.5), P(6, -21), P(10, -27), P(20, -29), P(30, -26), P(35, -20), P(36, 1.5)], '#8f3a28', '#3a1a1e')
        each(mask([P(7, 1), P(8, -20), P(11, -25), P(20, -27), P(29, -24), P(33, -19), P(34, 1)]), (x, y) => { if (dith(x, y, 0.5)) px(x, y, col('#a8442a')) })
        for (let k = 0; k < 9; k++) { const rx = 6 + hash(k * 4.3) * 28, ry = -1 - hash(k * 2.1) * 26; disc(X(rx), hz + ry * u, (0.6 + hash(k) * 0.8) * u, hash(k * 7) > 0.5 ? '#c4562e' : '#7e3226') }
        each(mask([P(11, 1), P(11, -19), P(29, -19), P(29, 1)]), (x, y) => { const d = (x - X(20)) / (9 * u); px(x, y, col(Math.abs(d) > 0.7 && dith(x, y, 0.6) ? '#2a1a14' : Math.abs(d) > 0.45 && dith(x, y, 0.5) ? '#1a0f0b' : '#0b0605')) })
        plank(9, -20, 2.6, 21, '#7a4c22', '#9c6a35'); plank(28.4, -20, 2.6, 21, '#7a4c22', '#9c6a35')
        plank(7.5, -23, 25, 3, '#8a5a2a', '#b07a40')
        stroke([P(11.5, -18.5), P(14.5, -21.5)], 0.45 * u, '#7a4c22', '#1a0f0b'); stroke([P(28.5, -18.5), P(25.5, -21.5)], 0.45 * u, '#7a4c22', '#1a0f0b')
        stroke([P(31, -21.5), P(34.5, -21.5), P(34.5, -20)], 0.3 * u, '#5a5f64', '#1a0f0b')

        // Rails: sleepers, then two steel rails with a highlight, running into the mine.
        for (let x = 14; x < 112; x += 3) plank(x, 3.2, 1.6, 1.2, '#5e3a1a', '#7a4c22')
        for (const ry of [2.2, 4.6]) { R(14, ry - 0.3, 98, 1.1, '#2a2a30'); R(14, ry - 0.3, 98, 0.45, '#c9d0d4'); R(14, ry + 0.15, 98, 0.45, '#8a9196') }

        // Ore cart: tapered steel-banded body with planks, a heaped load of nuggets, spoked wheels.
        const cart = [P(47.5, -8.5), P(70.5, -8.5), P(67.5, 1.6), P(50.5, 1.6)]
        const CM = poly(cart, '#6a4630', '#1a0f0b')
        each(CM, (x, y) => { const b = Math.floor((y - (hz - 8.5 * u)) / (2.5 * u)); if ((y - (hz - 8.5 * u)) % (2.5 * u) < Math.max(1, u * 0.45) && b > 0) px(x, y, col('#3a2414')); else if (b % 2 && dith(x, y, 0.25)) px(x, y, col('#5a3a26')) })
        for (const bx2 of [51.5, 66]) { R(bx2, -8.5, 1.3, 10, '#6a6f74'); R(bx2, -8.5, 0.45, 10, '#a8afb4'); for (const ry of [-7, -3.5, 0]) disc(X(bx2 + 0.65), hz + ry * u, 0.35 * u, '#d8dee2') }
        R(47, -9.4, 24, 1.5, '#8a8f94'); R(47, -9.4, 24, 0.5, '#c9d0d4'); R(47, -8.1, 24, 0.3, '#3a3f44')
        const heap = mask([P(48, -9), P(50, -11.5), P(53, -12.2), P(56, -14.4), P(59.5, -14.8), P(63, -13.2), P(66.5, -12.4), P(69, -10.6), P(70, -9)])
        each(heap, (x, y) => { const l = -(x - X(58)) * 0.5 - (y - (hz - 12 * u)) * 0.9; px(x, y, col(l > 2.5 * u ? '#ffe98a' : l < -1.5 * u && dith(x, y, 0.5) ? '#c97a0e' : '#f2b325')) })
        lineM(heap, col('#3a2008'), (_x, y) => y < hz - 9.2 * u)
        for (let k = 0; k < 10; k++) { const nx = 49.5 + hash(k * 3.7) * 19, ny = -10 - hash(k * 5.3) * 3.2; if (has(heap, Math.round(X(nx)), Math.round(hz + ny * u))) { disc(X(nx), hz + ny * u, 0.75 * u, '#c97a0e'); disc(X(nx) - 0.25 * u, hz + (ny - 0.25) * u, 0.45 * u, '#ffe98a') } }
        for (const wx of [54, 64]) {
          const cx2 = X(wx), cy2 = hz + 2.4 * u
          disc(cx2, cy2, 3 * u + line, '#0d0706'); disc(cx2, cy2, 3 * u, '#4a4f54'); disc(cx2, cy2, 2.2 * u, '#2a1a14')
          for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI; seg(cx2 - Math.cos(a) * 2.1 * u, cy2 - Math.sin(a) * 2.1 * u, cx2 + Math.cos(a) * 2.1 * u, cy2 + Math.sin(a) * 2.1 * u, '#8a5a2a', Math.max(1, Math.round(u * 0.4))) }
          disc(cx2, cy2, 0.8 * u, '#8a8f94'); disc(cx2 - 0.2 * u, cy2 - 0.2 * u, 0.35 * u, '#d8dee2')
          for (let k = 0; k < 10; k++) { const a = -2.4 + k * 0.12; px(cx2 + Math.cos(a) * 2.7 * u, cy2 + Math.sin(a) * 2.7 * u, col('#8a9196')) }
        }

        // Pickaxe leaning on the cart: one handle, a curved head with tapered points and a collar.
        {
          const b0 = P(73, 1.5), t1 = P(76.5, -11.5)
          const L = Math.hypot(t1[0] - b0[0], t1[1] - b0[1]), ux = (t1[0] - b0[0]) / L, uy = (t1[1] - b0[1]) / L, nx = -uy, ny = ux
          const headPt = (sv: number): Pt => [t1[0] + nx * sv * 6.5 * u + ux * ((1 - sv * sv) * 1.3 - 0.4) * u, t1[1] + ny * sv * 6.5 * u + uy * ((1 - sv * sv) * 1.3 - 0.4) * u]
          const half = (sign: number) => Array.from({ length: 9 }, (_, i) => headPt(sign * i / 8))
          stroke([b0, [t1[0] + ux * 0.6 * u, t1[1] + uy * 0.6 * u]], 0.55 * u, '#8a5a2a', '#2a1a10')
          brush([[b0[0] - nx * 0.25 * u, b0[1] - ny * 0.25 * u], [t1[0] - nx * 0.25 * u, t1[1] - ny * 0.25 * u]], 0.18 * u, '#b07a40')
          for (const sg of [-1, 1]) brush(half(sg), 1.05 * u + line, '#24282c', 0.2 * u + line)
          for (const sg of [-1, 1]) brush(half(sg), 1.05 * u, '#8a9196', 0.2 * u)
          for (const sg of [-1, 1]) brush(half(sg).map(([a, b]): Pt => [a + ux * 0.45 * u, b + uy * 0.45 * u]), 0.35 * u, '#d8dee2', 0.08 * u)
          disc(t1[0], t1[1], 1.1 * u + line, '#24282c'); disc(t1[0], t1[1], 1.1 * u, '#5a5f64'); disc(t1[0] - 0.3 * u, t1[1] - 0.3 * u, 0.4 * u, '#a8afb4')
        }
        // Shovel stuck in the sand: handle with a D-grip, socket, pointed blade.
        {
          const b0 = P(44.5, -1), t1 = P(42.6, -14)
          const L = Math.hypot(t1[0] - b0[0], t1[1] - b0[1]), ux = (t1[0] - b0[0]) / L, uy = (t1[1] - b0[1]) / L, nx = -uy, ny = ux
          const Q = (a: number, b: number): Pt => [b0[0] + nx * a * u + ux * b * u, b0[1] + ny * a * u + uy * b * u]
          stroke([Q(0, 0), t1], 0.45 * u, '#8a5a2a', '#2a1a10')
          brush([Q(-0.2, 0.5), [t1[0] - nx * 0.2 * u, t1[1] - ny * 0.2 * u]], 0.15 * u, '#b07a40')
          const grip = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [t1[0] + nx * Math.cos(a) * 1.3 * u + ux * (1.2 + Math.sin(a) * 1) * u, t1[1] + ny * Math.cos(a) * 1.3 * u + uy * (1.2 + Math.sin(a) * 1) * u] as Pt })
          brush(grip, 0.3 * u + line, '#2a1a10'); brush(grip, 0.3 * u, '#8a5a2a')
          const blade = poly([Q(-2.2, 0), Q(2.2, 0), Q(2.4, -3), Q(0, -5.4), Q(-2.4, -3)], '#8a8f94', '#24282c')
          each(blade, (x, y) => { if ((x - b0[0]) * nx + (y - b0[1]) * ny < -0.4 * u && dith(x, y, 0.7)) px(x, y, col('#c9d0d4')) })
          stroke([Q(0, -0.6), Q(0, 1.4)], 0.6 * u, '#6a6f74', '#24282c')
          // Sand heaped around the buried tip.
          each(mask(ell(b0[0], hz + 1.3 * u, 3.4 * u, 1.2 * u, 0, 16)), (x, y) => px(x, y, col(dith(x, y, 0.5) ? '#c99a55' : '#e0b46c')))
        }
      }
      const nsk = new Uint8Array(W * H)
      for (let i = 0; i < W * H; i++) nsk[i] = (Math.floor(i / W) < hz && skySet.has(nbg[i])) ? 1 : 0
      bg = nbg; sk = nsk; bgKey = key; tgt = buf
    }

    buf.set(bg)
    const pxS = (x: number, y: number, c: number) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && sk[y * W + x]) buf[y * W + x] = c }

    // ---- sky life: stars, clouds, birds ---------------------------------------------------
    const starCount = Math.round(18 * W / (130 * u))
    for (let k = 0; k < starCount; k++) {
      const sx = hash(k * 7.7) * W, sy = hash(k * 3.3) * hz * 0.28
      if ((t * 0.7 + hash(k)) % 1 < 0.75) pxS(sx, sy, col(hash(k * 2) > 0.7 ? '#ffe3cc' : '#d8a0c0'))
    }
    const nClouds = Math.max(4, Math.round(4 * W / (130 * u)))
    for (let k = 0; k < nClouds; k++) {
      const y = Y(10 + hash(k + 3) * 32); if (y > hz - 22 * u) continue
      const span = W + 60 * u, sc = 0.8 + hash(k + 8) * 0.6
      const x = ((hash(k + 1) * span + t * (1.2 + (k % 4) * 0.5) * u) % span) - 30 * u
      for (const b of [[0, 0, 5], [6, -3, 6.5], [13, -1, 5], [19, 1, 3.5], [5, 1.5, 5], [-5, 1.5, 3.5]]) {
        const r = b[2] * u * sc
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          if (i * i + j * j > r * r) continue
          const yy = Math.round(y + b[1] * u * sc + j), xx = Math.round(x + b[0] * u * sc + i)
          const rel = (yy - y) / u
          if (rel > 3.5 * sc) continue
          pxS(xx, yy, col(rel < -2.5 * sc ? '#fff0de' : rel < 0 ? '#ffd9c0' : rel < 2 * sc && dith(xx, yy, 0.5) ? '#f6b99a' : '#e8968a'))
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      const span = W + 40 * u
      const bx = ((hash(k + 20) * span + t * (4 + k) * u) % span) - 20 * u, by = Y(20 + k * 7 + Math.sin(t * 0.8 + k) * 2)
      if (by > hz - 6 * u) continue
      const flap = Math.floor(t * 4 + k) % 2 ? -1 : 1, w = 2.2 * u
      seg(bx - w, by - flap * 0.8 * u, bx, by, '#4a2350', line); seg(bx, by, bx + w, by - flap * 0.8 * u, '#4a2350', line)
    }

    // ---- river life: sun glitter, streaks, foam -------------------------------------------
    for (let y = Math.floor(hz + 8 * u); y < hz + 60 * u && y < H; y += 2) {
      const depth = (y - hz) / u
      const w = Math.max(1.5, 20 - depth / 2.6) * u
      const x0 = sunX - w / 2 + Math.sin(tw * 2 + y * 0.7 / u) * 2.5 * u
      for (let i = 0; i < w; i++) if (dith(Math.floor(x0 + i), y, 0.6 - depth / 120)) px(x0 + i, y, col(depth < 20 ? '#ffe08a' : '#ffd27a'))
    }
    const step = Math.max(3, Math.round(2 * u))
    for (let y = Math.floor(hz + 9 * u); y < H; y += step) {
      const n = 1 + Math.floor(hash(y) * 3 * W / (130 * u))
      for (let k = 0; k < n; k++) {
        const sp = (0.5 + hash(y * 7 + k)) * (y % 2 ? 6 : -6) * u
        const L = (2 + Math.floor(hash(y + k * 13) * 6)) * u
        const x0 = Math.floor((((hash(y * 3 + k) * W + tw * sp) % W) + W) % W)
        const c = col(y < hz + 30 * u ? '#9ff0e2' : y < hz + 70 * u ? '#7fe3d6' : '#3fb3b0')
        for (let i = 0; i < L; i++) px((x0 + i) % W, y, c)
      }
    }
    const foamY = hz + 7 * u
    for (let x = 0; x < W; x++) if ((Math.floor(x / (2 * u) + tw * 3) + Math.floor(hash(Math.floor(x / (3 * u))) * 4)) % 5 < 2) px(x, foamY + (Math.sin(x / (5 * u) + tw * 2) > 0.3 ? line : 0), col('#dffff6'))

    if (title) {
      // Lantern by the mine, flickering, and Nugs waving from the cart.
      const lx = X(34.5), ly = hz - 15.6 * u, flick = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 5.3) * 0.07
      glow(lx, ly, Math.round(10 * u * flick), '#ffd27a', 0.55)
      seg(lx, hz - 20 * u, lx, ly - 3.6 * u, '#2a1a10', Math.max(1, Math.round(u * 0.35)))
      brush(Array.from({ length: 9 }, (_, i): Pt => { const a = Math.PI + i / 8 * Math.PI; return [lx + Math.cos(a) * 1.2 * u, ly - 3 * u + Math.sin(a) * 0.9 * u] }), Math.max(0.5, u * 0.2), '#2a1a10')
      poly([[lx - 1.5 * u, ly - 2.4 * u], [lx + 1.5 * u, ly - 2.4 * u], [lx + 0.8 * u, ly - 3.3 * u], [lx - 0.8 * u, ly - 3.3 * u]], '#5a3a26', '#1a0f0b')
      rect(lx - 1.25 * u, ly - 2.4 * u, 2.5 * u, 3.2 * u, '#1a0f0b')
      rect(lx - 1 * u, ly - 2.2 * u, 2 * u, 2.8 * u, flick > 0.86 ? '#ffe9a8' : '#ffe08a')
      disc(lx, ly - 0.5 * u, 0.55 * u * flick, '#fff7d6'); disc(lx, ly - 0.15 * u, 0.4 * u, '#f59a58')
      rect(lx - 0.15 * u, ly - 2.2 * u, Math.max(1, 0.3 * u), 2.8 * u, '#3a2414')
      rect(lx - 1.6 * u, ly + 0.8 * u, 3.2 * u, 0.8 * u, '#5a3a26'); rect(lx - 1.6 * u, ly + 1.5 * u, 3.2 * u, Math.max(1, 0.3 * u), '#1a0f0b')
            nugs(X(58.5), hz - 15.5 * u - Math.abs(Math.sin(t * 2)) * u, 0.62 * u, 'wave')
      sparkle(Math.round(X(52)), Math.round(hz - 10 * u), (t % 2.2) / 2.2)
      sparkle(Math.round(X(66)), Math.round(hz - 11 * u), ((t + 1.1) % 2.6) / 2.6)
      ctx.putImageData(img, 0, 0)
      return
    }

    // ---- the pan ----------------------------------------------------------------------------
    // No hands: the pan floats in the river. Shaking = the pan rocks, water sloshes,
    // ripple rings spread, and splashes and gravel fly.
    const cx = X(65), cy = Y(182)
    const shaking = v === 'shake' && out !== 'fool' && !reducedMotion
    const sw = t * 9
    const tilt = shaking ? Math.sin(sw) * 0.085 : reducedMotion ? 0 : Math.sin(t * 1.3) * 0.015
    const pcx = cx + (shaking ? Math.sin(sw) * 2 * u : 0)
    const pcy = cy - (shaking ? Math.abs(Math.cos(sw)) * 2 * u : reducedMotion ? 0 : Math.sin(t * 1.6) * 0.8 * u)
    const slosh = shaking ? -Math.sin(sw - 0.7) * 7 * u : Math.sin(tw * 1.1) * u
    const cs = Math.cos(tilt), sn = Math.sin(tilt)
    const rp = (dx: number, dy: number): Pt => [pcx + dx * cs - dy * sn, pcy + dx * sn + dy * cs]

    // Ripple rings spreading from the pan (faster while shaking).
    for (let k = 0; k < 3; k++) {
      const ph = ((shaking ? tw * 0.9 : tw * 0.35) + k / 3) % 1
      const rx = (50 + ph * 34) * u
      lineM(mask(ell(cx, cy + 8 * u, rx, rx * 0.36, 0, 48)), col(ph < 0.5 ? '#9ff0e2' : '#5fd0c4'), (x, y) => dith(x, y, (1 - ph) * 0.9) && ((Math.floor((x + y) / u) + k) % 4) < 3)
    }
    // Shadow on the water.
    each(mask(ell(cx, cy + 12 * u, 52 * u, 15 * u)), (x, y) => { if (dith(x, y, 0.55)) px(x, y, col('#08343e')) })

    // Pan body: outer wall, rim, basin with riffles, a pool of water.
    poly(ell(pcx, pcy + 4 * u, 46 * u, 19 * u, tilt), '#3e454b', '#141018')
    const rimM = poly(ell(pcx, pcy, 46 * u, 19 * u, tilt), '#6b737a', '#1e1418')
    lineM(rimM, col('#4a5157'), (x, y) => (x - pcx) * sn - (y - pcy) * cs < -6 * u)
    const basin = mask(ell(pcx, pcy - 1.2 * u, 40 * u, 15.5 * u, tilt))
    each(basin, (x, y) => {
      const ly = (-(x - pcx) * sn + (y - pcy) * cs) / (15.5 * u)
      let c = '#b8c0c5'
      if (ly > -0.45) c = dith(x, y, 0.5) ? '#a6aeb4' : '#b8c0c5'
      if (ly > 0.1) c = '#9ea7ad'
      if (ly > 0.55) c = dith(x, y, 0.6) ? '#848d93' : '#9ea7ad'
      px(x, y, col(c))
    })
    lineM(basin, col('#e8edf0'), (x, y) => -(x - pcx) * sn + (y - pcy) * cs < -9 * u)
    for (const k of [0.84, 0.7]) {
      const RM = mask(ell(pcx, pcy - 1.2 * u, 40 * u * k, 15.5 * u * k, tilt))
      lineM(RM, col('#7a838a'), (x, y) => -(x - pcx) * sn + (y - pcy) * cs > 2 * u && has(basin, x, y))
    }
    const pool = mask(ell(pcx + slosh * cs, pcy + u + slosh * sn, 29 * u, 9.5 * u, tilt))
    each(pool, (x, y) => { if (has(basin, x, y)) px(x, y, col(dith(x, y, 0.55) ? '#3fb3b0' : '#5fc8c0')) })
    lineM(pool, col('#bff5ea'), (x, y) => has(basin, x, y) && y < pcy - 2 * u + slosh * sn)

    // Gravel in the pan.
    const pebble = (x: number, y: number, s: number, seed: number) => {
      const r = rng(seed); const n = 5 + Math.floor(r() * 3); const P: Pt[] = []
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + r() * 0.6, q = s * (0.7 + r() * 0.4); P.push([x + Math.cos(a) * q * 1.2, y + Math.sin(a) * q * 0.8]) }
      const M = mask(P)
      each(M, (xx, yy) => px(xx, yy, col(yy < y - s * 0.2 ? (dith(xx, yy, 0.6) ? '#b4a88f' : '#8d8270') : yy > y + s * 0.35 ? '#5e554a' : '#7d7363')))
      lineM(M, col('#2a2420'))
    }
    const jig = (k: number) => (shaking ? Math.sin(sw * 1.3 + k) * 1.2 * u : 0)
    const gravel = v === 'pan' ? [[-26, -4, 3, 1], [-15, 5, 3.4, 2], [16, -6, 3, 3], [24, 3, 3, 4], [31, -3, 2.4, 5], [-32, 2, 2.4, 6], [10, 6, 2.5, 7], [-22, -8, 2, 8], [27, -9, 2, 9]] : [[-26, -2, 3, 1], [24, 2, 3, 4], [-16, 5, 2.5, 2], [30, -5, 2.5, 5]]
    for (const p of gravel) { const [gx, gy] = rp(p[0] * u + jig(p[3]), p[1] * u - Math.abs(jig(p[3] + 2))); pebble(gx, gy, p[2] * u, p[3] * 17) }

    // Splashes and gravel thrown out while shaking.
    if (shaking) {
      for (let k = 0; k < 8; k++) {
        const ph = (t * 0.9 + k / 8) % 1, dir = k % 2 ? 1 : -1
        const x = cx + dir * (30 + ph * 42) * u, y = cy - (4 + Math.sin(ph * Math.PI) * 36 - ph * ph * 22) * u
        if (k % 3 === 0) pebble(x, y, (1.8 + (k % 2) * 0.8) * u, k * 17 + 3)
        else { rect(x, y, 1.4 * u, 1.4 * u, '#bff5ea'); rect(x + 0.3 * u, y + 0.3 * u, 0.6 * u, 0.6 * u, '#ffffff') }
      }
      // Water sheets lifting off whichever rim is down.
      for (const side of [-1, 1]) {
        const lift = Math.max(0, Math.sin(sw) * side)
        if (lift < 0.35) continue
        const [rx, ry] = rp(side * 44 * u, 0)
        for (let i = 0; i < 6; i++) {
          const a = (i / 5 - 0.5) * 1.2, len = (4 + lift * 8) * u
          seg(rx, ry, rx + side * Math.cos(a) * len * 0.8, ry - Math.abs(Math.sin(a + 0.9)) * len, i % 2 ? '#dffff6' : '#9ff0e2', line)
        }
      }
    }

    // ---- Nugs and the outcome -----------------------------------------------------------
    const [mx, my] = rp(0, -7 * u)
    if (v === 'result' && out === 'gold') {
      const by = reducedMotion ? -6 * u : -Math.abs(Math.sin(t * 4)) * 16 * u - 4 * u
      glow(mx, my + by, Math.round(22 * u), '#ffd27a', 0.5)
      nugs(mx, my + by, 1.15 * u, 'joy')
      for (let k = 0; k < 6; k++) { const a = t * 1.5 + k / 6 * Math.PI * 2; sparkle(Math.round(mx + Math.cos(a) * 22 * u), Math.round(my + by + Math.sin(a) * 14 * u), ((t * 1.3 + k * 0.37) % 1.2) / 1.2, 1.3) }
      if (!reducedMotion) {
        const n = Math.round(26 * W / (130 * u))
        for (let k = 0; k < n; k++) {
          const x = Math.floor(hash(k + 1) * (W - 4 * u)), spd = (30 + hash(k + 5) * 30) * u
          const y = Math.floor(((t * spd + hash(k + 9) * H) % (H + 10 * u)) - 5 * u)
          const w = [3, 2, 1, 2][Math.floor(t * 6 + k) % 4] * u
          rect(x, y, w, 3 * u, '#f2b325'); rect(x, y, Math.max(1, w / 3), u, '#fff3c4'); rect(x + w - Math.max(1, w / 3), y + 2 * u, Math.max(1, w / 3), u, '#b8650a')
        }
      }
    } else if (out === 'fool') {
      nugs(mx, my, 0.95 * u, 'sad')
      // A little rain cloud over poor Nugs.
      const ccx = mx + 10 * u + Math.sin(t * 0.8) * 1.5 * u, ccy = my - 19 * u
      for (const b of [[-5, 0.6, 3.6], [0, -1.2, 4.6], [5.2, 0.4, 3.6]]) poly(ell(ccx + b[0] * u, ccy + b[1] * u, b[2] * u, b[2] * 0.75 * u, 0, 16), '#9a9aa8', '#4a4a5a')
      rect(ccx - 7.4 * u, ccy + 0.8 * u, 15 * u, 2.2 * u, '#7a7a8a')
      for (let k = 0; k < 5; k++) { const ph = (t * 1.8 + k / 5) % 1; seg(ccx - 6 * u + k * 3 * u, ccy + (3.4 + ph * 8) * u, ccx - 6.6 * u + k * 3 * u, ccy + (4.8 + ph * 8) * u, '#9ff0e2', line) }
    } else {
      nugs(mx, my - (shaking ? Math.abs(Math.sin(sw + 0.6)) * 3 * u : 0), 0.95 * u, v === 'shake' ? 'nervous' : 'happy')
    }
    ctx.putImageData(img, 0, 0)

    /** Nugs, the nugget mascot. (x, y) is the body's center; s is buffer pixels per mascot unit. */
    function nugs(x: number, y: number, s: number, mood: Mood) {
      const P = mood === 'sad' ? FOOL_PAL : GOLD_PAL
      const ink = mood === 'sad' ? '#1e1e0c' : '#2a1a14'
      const lw = Math.max(1, Math.round(s * 0.7))
      // Stubby arms (behind the body).
      const arm = (ax: number, ay: number, rot: number) => poly(ell(x + ax * s, y + ay * s, 2.6 * s, 1.7 * s, rot, 12), P.mid, P.line)
      if (mood === 'wave') { arm(-10, 3, 0.3); arm(10.5, -5 + Math.sin(t * 8) * 1.5, -1.1 + Math.sin(t * 8) * 0.4) }
      else if (mood === 'joy') { arm(-10.5, -5, 1.1); arm(10.5, -5, -1.1) }
      else { arm(-10, 3, 0.4); arm(10, 3, -0.4) }
      // Lumpy nugget body, lit from the top-left.
      const R = [1, 0.93, 1.04, 0.95, 1.02, 0.9, 1, 0.95, 1.05, 0.92, 1, 0.97]
      const squish = mood === 'joy' || mood === 'nervous' ? 1 + Math.sin(t * (mood === 'joy' ? 8 : 18)) * 0.04 : 1
      const body: Pt[] = R.map((r, k): Pt => { const a = k / R.length * Math.PI * 2 - Math.PI / 2; return [x + Math.cos(a) * 10 * s * r * squish, y + Math.sin(a) * 8 * s * r / squish] })
      const M = mask(body)
      each(M, (xx, yy) => {
        const dx = (xx - x) / (10 * s), dy = (yy - y) / (8 * s), l = -dx * 0.6 - dy * 0.8
        let c = P.mid
        if (l > 0.5) c = P.light
        else if (l > 0.28) c = dith(xx, yy, 0.5) ? P.light : P.mid
        else if (l < -0.62) c = P.deep
        else if (l < -0.42) c = dith(xx, yy, 0.5) ? P.dark : P.mid
        else if (l < -0.3 && dith(xx, yy, 0.25)) c = P.dark
        px(xx, yy, col(c))
      })
      // Facet edges and a shine.
      seg(x - 2 * s, y - 7.4 * s, x - 4.5 * s, y - 3.5 * s, P.light, lw)
      seg(x + 6.5 * s, y - 5.5 * s, x + 8.5 * s, y - 1 * s, P.dark, lw)
      seg(x + 2 * s, y + 7.2 * s, x + 6 * s, y + 5 * s, P.deep, lw)
      each(mask(ell(x - 5.2 * s, y - 4.4 * s, 1.8 * s, 1.1 * s, -0.5, 12)), (xx, yy) => px(xx, yy, col(P.shine)))
      lineM(M, col(P.line))
      // Face.
      const blink = (t + x * 0.01) % 3.7 < 0.14
      const eye = (ex: number) => {
        const cx2 = x + ex * s, cy2 = y - 0.6 * s
        if (mood === 'joy') { seg(cx2 - 1.5 * s, cy2 + 0.6 * s, cx2, cy2 - 0.9 * s, ink, lw); seg(cx2, cy2 - 0.9 * s, cx2 + 1.5 * s, cy2 + 0.6 * s, ink, lw); return }
        if (blink && mood !== 'sad') { seg(cx2 - 1.4 * s, cy2, cx2 + 1.4 * s, cy2, ink, lw); return }
        const ry = mood === 'nervous' ? 1.3 : 1.9
        poly(ell(cx2 + (mood === 'nervous' ? Math.sin(t * 20) * 0.3 * s : 0), cy2, 1.35 * s, ry * s, 0, 12), ink)
        rect(cx2 - 0.8 * s, cy2 - ry * 0.7 * s, Math.max(1, 0.7 * s), Math.max(1, 0.7 * s), '#ffffff')
        if (mood === 'sad') rect(cx2 - 1.6 * s, cy2 - 2.3 * s, 3.2 * s, 1.2 * s, P.mid) // droopy lids
      }
      eye(-3.7); eye(3.7)
      if (mood === 'sad') { seg(x - 5.5 * s, y - 3.2 * s, x - 2.2 * s, y - 2.6 * s, ink, lw); seg(x + 5.5 * s, y - 3.2 * s, x + 2.2 * s, y - 2.6 * s, ink, lw) }
      // Blush.
      for (const bx of [-6.6, 6.6]) each(mask(ell(x + bx * s, y + 2.4 * s, 1.9 * s, 1 * s, 0, 12)), (xx, yy) => { if (dith(xx, yy, mood === 'sad' ? 0.3 : 0.7)) px(xx, yy, col('#f08a7a')) })
      // Mouth.
      if (mood === 'joy') {
        const MM = mask(ell(x, y + 2.6 * s, 2.4 * s, 2 * s, 0, 14))
        each(MM, (xx, yy) => { if (yy >= y + 2 * s) px(xx, yy, col(yy > y + 3.6 * s ? '#f08a7a' : '#5a1a10')) })
      } else if (mood === 'sad') {
        for (let i = -4; i <= 4; i++) { const a = i / 4; rect(x + a * 1.9 * s - lw / 2, y + 3.6 * s - (1 - a * a) * 1.1 * s, lw, lw, ink) }
        const ph = (t * 0.9) % 1
        poly(ell(x - 3.9 * s, y + (0.8 + ph * 7) * s, 0.7 * s, 1.1 * s, 0, 10), '#9ff0e2', '#3fb3b0')
      } else if (mood === 'nervous') {
        for (let i = -4; i <= 4; i++) { const a = i / 4; rect(x + a * 2 * s - lw / 2, y + 3 * s + Math.sin(a * Math.PI * 2 + t * 10) * 0.45 * s, lw, lw, ink) }
        const ph = (t * 1.3) % 1
        poly(ell(x + 9 * s, y - (5.5 - ph * 4) * s, 0.9 * s, 1.3 * s, 0, 10), '#bff5ea', '#3fb3b0')
      } else {
        for (let i = -4; i <= 4; i++) { const a = i / 4; rect(x + a * 1.9 * s - lw / 2, y + 2.6 * s + (1 - a * a) * 1.1 * s, lw, lw, ink) }
      }
    }
  }

  return { draw }
}

export type SceneRenderer = ReturnType<typeof createSceneRenderer>
