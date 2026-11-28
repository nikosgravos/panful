// Pixel-art scene renderer (from design/Scene.dc.html), redrawn to fill any size and aspect.
//
// Everything is placed in the original 130×281 design coordinates and mapped to the buffer with
// a uniform scale `u`, so shapes get finer as the buffer grows. Endless layers (sky, mesas,
// river, clouds, coin rain) and the canyon walls stretch to the full width, so wide screens get a
// wide landscape. Kept from the design: the polygon rasterizer, 4×4 Bayer dithering, the cached
// background and the seeded nugget and pebble shapes.

export type SceneVariant = 'title' | 'pan' | 'shake' | 'result'
export type SceneOutcome = 'gold' | 'fool'

export interface SceneOptions {
  variant: SceneVariant
  outcome: SceneOutcome
  /** prefers-reduced-motion: no pan shake, no coin rain, slower water. */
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

/** Reduced motion: water runs at this fraction of normal speed. */
const SLOW_WATER = 0.25
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const GOLD = ['#ffe98a', '#f2b325', '#c97a0e', '#3a2008']

export function sceneLabel(variant: SceneVariant): string {
  return variant === 'title'
    ? 'Pixel-art sunset canyon with a mine entrance and a cart of gold beside the river'
    : 'Pixel-art gold pan held in a river at sunset'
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
    const ell = (cx: number, cy: number, rx: number, ry: number, n = 28) => { const P: Pt[] = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; P.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]) } return P }
    /** Points given in design units, as offsets from an origin in buffer pixels. */
    const at = (x0: number, y0: number, pts: Pt[]): Pt[] => pts.map((p) => [x0 + p[0] * u, y0 + p[1] * u])

    const hz = Math.round(Y(v === 'title' ? 118 : 78))
    const sx = X(96), sy = hz - (v === 'title' ? 40 : 26) * u
    const key = `${v}:${W}x${H}`

    if (bgKey !== key) {
      const nbg = new Uint32Array(W * H); tgt = nbg
      // Sky: dithered sunset bands down to the horizon.
      const SK = ['#b83d5a', '#d4505a', '#ea7352', '#f59a58', '#fbbf6a', '#ffdf8c'].map(col)
      for (let y = 0; y < hz; y++) { const p = y / hz * (SK.length - 1), i = Math.min(SK.length - 2, Math.floor(p)), f = p - i; for (let x = 0; x < W; x++) nbg[y * W + x] = dith(x, y, f) ? SK[i + 1] : SK[i] }
      // Sun with a dithered halo.
      const R0 = 20 * u
      for (let y = Math.floor(sy - R0); y <= sy + R0 && y < hz; y++) for (let x = Math.floor(sx - R0); x <= sx + R0; x++) { const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy) / u; if (d < 10) px(x, y, col('#fff3c4')); else if (d < 13) px(x, y, col('#ffe08a')); else if (d < 18 && dith(x, y, 0.45)) px(x, y, col('#ffd27a')) }
      const skySet = new Set(SK.concat([col('#fff3c4'), col('#ffe08a'), col('#ffd27a')]))
      // Mesas, tiled across the width.
      const tile = 130 * u
      for (let k = Math.floor(-ox / tile) - 1; ox + k * tile < W; k++) {
        const bx = ox + k * tile
        poly(at(bx, hz, [[0, 0], [0, -10], [14, -11], [18, -19], [34, -19], [38, -9], [60, -8], [64, -23], [84, -23], [88, -8], [130, -9], [130, 0]]), '#d07a86')
        poly(at(bx, hz, [[0, 0], [0, -4], [22, -5], [26, -14], [44, -14], [47, -4], [96, -4], [100, -16], [118, -16], [121, -5], [130, -5], [130, 0]]), '#9b4a6a')
        poly(at(bx, hz, [[26, -14], [44, -14], [45, -12], [27, -12]]), '#bb6380')
        poly(at(bx, hz, [[100, -16], [118, -16], [119, -14], [101, -14]]), '#bb6380')
        poly(at(bx, hz, [[40, -14], [44, -14], [47, -4], [43, -4]]), '#7d3a58')
      }
      // Canyon walls, pinned to the screen edges.
      const s = v === 'title' ? 1 : 0.55
      const cliff = (x0: number, pts: Pt[], lit: Pt[][], dark: Pt[][]) => {
        const map = (T: Pt[]) => T.map((p): Pt => [x0 + p[0] * u, hz + p[1] * s * u])
        const M = mask(map(pts))
        each(M, (x, y) => { const b = (Math.floor((y - hz) / u) + 700) % 7; let c = '#c4562e'; if (b < 2 && dith(x, y, 0.6)) c = '#a8442a'; else if (b === 4 && dith(x, y, 0.4)) c = '#d9763f'; px(x, y, col(c)) })
        lit.forEach((T) => each(mask(map(T)), (x, y) => { if (has(M, x, y)) px(x, y, col('#e08f54')) }))
        dark.forEach((T) => each(mask(map(T)), (x, y) => { if (has(M, x, y) && dith(x, y, 0.75)) px(x, y, col('#8f3a28')) }))
        lineM(M, col('#3a1a1e'))
      }
      cliff(0, [[-2, 4], [-2, -92], [8, -96], [14, -88], [20, -90], [26, -70], [24, -58], [30, -44], [28, -30], [34, -14], [38, 4]],
        [[[8, -96], [14, -88], [11, -74]], [[20, -90], [26, -70], [21, -72]], [[24, -58], [30, -44], [25, -46]], [[28, -30], [34, -14], [29, -16]]],
        [[[-2, -70], [10, -60], [-2, -40]], [[-2, -22], [12, -10], [-2, 2]]])
      cliff(W - 130 * u, [[132, 4], [132, -74], [123, -78], [117, -68], [111, -66], [107, -48], [109, -34], [103, -18], [100, 4]],
        [[[132, -74], [123, -78], [126, -60]], [[132, -40], [122, -30], [132, -20]]],
        [[[117, -68], [111, -66], [114, -54]], [[107, -48], [109, -34], [112, -44]]])
      // Sandbank, then the river down to the bottom.
      const sand = hz + 6 * u
      for (let y = hz; y < sand; y++) for (let x = 0; x < W; x++) { let c = '#e0b46c'; if (y >= hz + 4 * u && dith(x, y, 0.5)) c = '#c99a55'; if (hash(x * 31 + y * 7) > 0.93) c = '#b9874a'; px(x, y, col(c)) }
      const RV = ['#2aa7a8', '#1f8f97', '#187a86', '#126673', '#0d5460', '#0a4450'].map(col)
      for (let y = Math.floor(sand); y < H; y++) { const p = (y - sand) / (H - sand) * (RV.length - 1), i = Math.min(RV.length - 2, Math.max(0, Math.floor(p))), f = p - i; for (let x = 0; x < W; x++) nbg[y * W + x] = dith(x, y, f) ? RV[i + 1] : RV[i] }
      if (v === 'title') {
        // Mine entrance, rails, a cart of gold and a pickaxe.
        const R = (x: number, dy: number, w: number, h: number, c: string) => rect(X(x), hz + dy * u, w * u, h * u, c)
        R(13, -14, 12, 15, '#1a0f0b')
        R(12, -15, 2, 17, '#7a4c22'); R(25, -15, 2, 17, '#7a4c22')
        R(10, -17, 19, 2, '#9c6a35'); R(10, -15, 19, 1, '#5e3a1a')
        R(30, 3, 76, 1, '#5e3a1a')
        for (let x = 30; x < 106; x += 4) R(x, 4, 1, 1, '#3a2414')
        poly(at(X(0), hz, [[50, -6], [66, -6], [64, 2], [52, 2]]), '#4a3328', '#1a0f0b')
        R(51, -3, 14, 1, '#2a1a14')
        clumpAt(X(58), hz - 8 * u, 7, 'pile')
        R(53, 2, 3, 3, '#1a0f0b'); R(61, 2, 3, 3, '#1a0f0b'); R(54, 3, 1, 1, '#7a4c22'); R(62, 3, 1, 1, '#7a4c22')
        poly(at(X(0), hz, [[67.5, 2], [68.5, 2], [73, -9], [72, -9]]), '#7a4c22')
        poly(at(X(0), hz, [[69, -9], [72, -11], [77, -10], [76, -9], [72, -10]]), '#9aa3a8', '#4a5258')
      }
      const nsk = new Uint8Array(W * H)
      for (let i = 0; i < W * H; i++) nsk[i] = (Math.floor(i / W) < hz && skySet.has(nbg[i])) ? 1 : 0
      bg = nbg; sk = nsk; bgKey = key; tgt = buf
    }

    buf.set(bg)

    // Clouds drift across the sky (drawn only over sky pixels).
    const pxS = (x: number, y: number, c: number) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && sk[y * W + x]) buf[y * W + x] = c }
    const nClouds = Math.max(4, Math.round(4 * W / (130 * u)))
    for (let k = 0; k < nClouds; k++) {
      const cyD = 12 + hash(k + 3) * 28
      const y = Y(cyD); if (y > hz - 24 * u) continue
      const span = W + 40 * u
      const x = ((hash(k + 1) * span + t * (1.5 + (k % 4) * 0.6) * u) % span) - 20 * u
      for (const b of [[0, 0, 5], [6, -3, 6], [12, 0, 4], [5, 1, 5]]) {
        const r = b[2] * u
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          if (i * i + j * j > r * r) continue
          const yy = Math.round(y + b[1] * u + j), xx = Math.round(x + b[0] * u + i)
          if (yy < y + 4 * u) pxS(xx, yy, col(yy > y + 1.5 * u ? '#f6b99a' : '#ffe3cc'))
        }
      }
    }

    // River streaks.
    const step = Math.max(3, Math.round(2 * u))
    for (let y = Math.floor(hz + 8 * u); y < H; y += step) {
      const n = 1 + Math.floor(hash(y) * 3 * W / (130 * u))
      for (let k = 0; k < n; k++) {
        const sp = (0.5 + hash(y * 7 + k)) * (y % 2 ? 6 : -6) * u
        const L = (2 + Math.floor(hash(y + k * 13) * 5)) * u
        const x0 = Math.floor((((hash(y * 3 + k) * W + tw * sp) % W) + W) % W)
        const c = col(y < hz + 40 * u ? '#7fe3d6' : '#3fb3b0')
        for (let i = 0; i < L; i++) px((x0 + i) % W, y, c)
      }
    }

    const sparkle = (x: number, y: number, ph: number) => {
      if (ph > 0.14) return
      const r = Math.max(1, Math.round(u * 0.6))
      rect(x - r / 2, y - r / 2, r, r, '#ffffff')
      const a = (ph < 0.07 ? 2 : 1) * r
      for (let i = 1; i <= a; i++) { px(x - i, y, col('#fff3c4')); px(x + i, y, col('#fff3c4')); px(x, y - i, col('#fff3c4')); px(x, y + i, col('#fff3c4')) }
    }

    if (v === 'title') {
      // Sun glare on the water.
      for (let y = Math.floor(hz + 8 * u); y < hz + 40 * u; y += 2) {
        const w = Math.max(2, 18 - (y - hz) / u / 2) * u
        const x0 = sx - w / 2 + Math.sin(tw * 2 + y * 0.7 / u) * 2 * u
        for (let i = 0; i < w; i++) if (dith(Math.floor(x0 + i), y, 0.55)) px(x0 + i, y, col('#ffd27a'))
      }
      sparkle(Math.round(X(60)), Math.round(hz - 12 * u), (t % 2.2) / 2.2)
      sparkle(Math.round(X(54)), Math.round(hz - 9 * u), ((t + 1.1) % 2.6) / 2.6)
      ctx.putImageData(img, 0, 0)
      return
    }

    const cx = X(65), cy = Y(180)
    const shaking = v === 'shake' && !reducedMotion
    const jx = shaking ? Math.round(Math.sin(t * 28) * 2 * u) : 0
    const jy = shaking ? Math.round(Math.cos(t * 23) * u) : 0
    const rr = (56 + Math.sin(tw * 2) * 2) * u
    const dash = (n: number) => Math.floor(n / u)
    lineM(mask(ell(cx, cy + 6 * u, rr, rr * 0.38, 36)), col('#7fe3d6'), (x, y) => ((dash(x + y) + Math.floor(tw * 6)) % 5) < 3)
    lineM(mask(ell(cx, cy + 8 * u, rr + 10 * u, (rr + 10 * u) * 0.38, 40)), col('#3fb3b0'), (x, y) => ((dash(x - y) + 1000 + Math.floor(tw * 4)) % 6) < 2)

    // Forearms reaching up from the bottom edge.
    const pcx = cx + jx, pcy = cy + jy
    poly([[pcx - 50 * u, pcy - u], [pcx - 44 * u, pcy + 8 * u], [cx - 24 * u, H + 2], [cx - 68 * u, H + 2]], '#3d5a8a', '#141a2a')
    poly([[pcx + 50 * u, pcy - u], [pcx + 44 * u, pcy + 8 * u], [cx + 24 * u, H + 2], [cx + 68 * u, H + 2]], '#3d5a8a', '#141a2a')

    // The pan.
    poly(ell(pcx, pcy, 46 * u, 19 * u), '#5f676d', '#1e1418')
    const inner = mask(ell(pcx, pcy - 2 * u, 40 * u, 15 * u))
    each(inner, (x, y) => px(x, y, col(y > pcy + 2 * u && dith(x, y, 0.6) ? '#8d969c' : '#aab2b7')))
    lineM(inner, col('#dfe5e8'), (_x, y) => y < pcy - 9 * u)
    const rim = Math.max(1, Math.round(u * 0.7))
    for (let x = Math.floor(pcx - 44 * u); x <= pcx + 44 * u; x++) {
      const q = (x - pcx) / (46 * u); if (Math.abs(q) >= 1) continue
      const yb = Math.round(pcy + 19 * u * Math.sqrt(1 - q * q))
      if (((dash(x) + Math.floor(tw * 8)) % 4) < 2) { rect(x, yb, 1, rim, '#7fe3d6'); rect(x, yb + rim, 1, rim, '#2aa7a8') }
    }

    const pebble = (x: number, y: number, s: number, seed: number) => {
      const r = rng(seed); const n = 5 + Math.floor(r() * 2); const P: Pt[] = []
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + r() * 0.6, q = s * (0.7 + r() * 0.4); P.push([x + Math.cos(a) * q * 1.2, y + Math.sin(a) * q * 0.8]) }
      const M = mask(P)
      each(M, (xx, yy) => px(xx, yy, col(yy < y - s * 0.2 && dith(xx, yy, 0.6) ? '#a89c86' : '#7d7363')))
      lineM(M, col('#2a2420'))
    }
    const pebbles = (list: number[][]) => list.forEach((p) => pebble(pcx + p[0] * u, pcy + p[1] * u, p[2] * u, p[3] * 17))

    if (v === 'pan') {
      const pk = clumpAt(pcx - 3 * u, pcy - 2 * u, 6, 42)
      pebbles([[-24, -4, 3, 1], [-10, 4, 3.5, 2], [8, -6, 3, 3], [20, 3, 3, 4], [30, -3, 2.5, 5], [-30, 3, 2.5, 6], [2, 7, 2.5, 7], [-18, -8, 2, 8], [14, -9, 2, 9], [-4, 3, 2.4, 10]])
      sparkle(Math.round(pk[0]), Math.round(pk[1]), (t % 2) / 2)
    } else if (v === 'shake') {
      pebbles([[-24, -2, 3, 1], [22, 2, 3, 4], [-12, 5, 2.5, 2], [28, -5, 2.5, 5]])
      const pk = clumpAt(pcx + u, pcy - u, 9, 7)
      sparkle(Math.round(pk[0]), Math.round(pk[1]), (t % 1.6) / 1.6)
      for (let k = 0; k < 7; k++) {
        const ph = (t * 0.8 + k / 7) % 1, dir = k % 2 ? 1 : -1
        const x = cx + dir * (10 + ph * 58) * u, y = cy - (6 + Math.sin(ph * Math.PI) * 46 - ph * ph * 30) * u
        pebble(x, y, (2 + (k % 3) * 0.7) * u, k * 17 + 3)
        if (ph > 0.88) { px(x - 2 * u, y - 3 * u, col('#dffff6')); px(x + 2 * u, y - 4 * u, col('#dffff6')); px(x, y - 5 * u, col('#dffff6')) }
      }
      if (shaking) {
        for (let k = 0; k < 3; k++) {
          const y = cy + (k * 5 - 6) * u
          if ((Math.floor(t * 12) + k) % 2) { rect(cx - 60 * u, y, 4 * u, rim, '#fff3c4'); rect(cx + 57 * u, y, 4 * u, rim, '#fff3c4') }
        }
      }
    } else if (out === 'fool') {
      const x = pcx, y = pcy - 3 * u
      poly(at(x, y, [[-7, -4], [0, -8], [7, -4], [7, 4], [0, 8], [-7, 4]]), '#a39a3a', '#2a2a10')
      poly(at(x, y, [[-6, -4], [0, -7], [6, -4], [0, -1]]), '#d8d27a')
      poly(at(x, y, [[0, -1], [6, -4], [6, 3], [0, 7]]), '#6f6a22')
      for (let k = 0; k < 10; k++) {
        const ph = (t * 0.7 + k / 10) % 1
        const dx = pcx + Math.cos(k * 2.4) * (6 + ph * 26) * u, dy = pcy - (6 + ph * 22) * u, rad = (1 + ph * 3) * u
        for (let j = -Math.ceil(rad); j <= rad; j++) for (let i = -Math.ceil(rad); i <= rad; i++) if (i * i + j * j <= rad * rad && dith(Math.floor(dx + i), Math.floor(dy + j), 1 - ph)) px(dx + i, dy + j, col('#d8cfc0'))
      }
    } else {
      const by = -Math.abs(Math.sin(t * 4)) * 10 * u
      const gy = pcy - 4 * u + by
      for (let j = -22 * u; j <= 22 * u; j++) for (let i = -26 * u; i <= 26 * u; i++) { const d = Math.hypot(i / 1.2, j) / u; if (d > 15 && d < 19 && dith(Math.floor(pcx + i), Math.floor(gy + j), 0.4)) px(pcx + i, gy + j, col('#ffd27a')) }
      const pk = clumpAt(pcx, gy, 11, 7)
      sparkle(Math.round(pk[0]), Math.round(pk[1]), (t % 1.2) / 1.2)
      sparkle(Math.round(pk[0] + 9 * u), Math.round(pk[1] + 5 * u), ((t + 0.6) % 1.4) / 1.4)
      if (!reducedMotion) {
        const n = Math.round(22 * W / (130 * u))
        for (let k = 0; k < n; k++) {
          const x = Math.floor(hash(k + 1) * (W - 4 * u)), spd = (30 + hash(k + 5) * 30) * u
          const y = Math.floor(((t * spd + hash(k + 9) * H) % (H + 10 * u)) - 5 * u)
          const w = [3, 2, 1, 2][Math.floor(t * 6 + k) % 4] * u
          rect(x, y, w, 3 * u, '#f2b325'); rect(x, y, Math.max(1, w / 3), u, '#fff3c4'); rect(x + w - Math.max(1, w / 3), y + 2 * u, Math.max(1, w / 3), u, '#b8650a')
        }
      }
    }

    // Hands on the rim.
    poly(at(pcx, pcy, [[-50, -3], [-44, -8], [-39, -3], [-41, 4], [-48, 4]]), '#c98a5a', '#3a1a1e')
    poly(at(pcx, pcy, [[50, -3], [44, -8], [39, -3], [41, 4], [48, 4]]), '#c98a5a', '#3a1a1e')
    rect(pcx - 45 * u, pcy - 5 * u, u, u, '#e8b080'); rect(pcx + 44 * u, pcy - 5 * u, u, u, '#e8b080')
    ctx.putImageData(img, 0, 0)

    /** A faceted gold nugget (size in design units), lit from the top-left. Returns its peak. */
    function clumpAt(x: number, y: number, size: number, seed: number | 'pile'): Pt {
      if (seed === 'pile') {
        // The cart's heap: a jagged ridge of gold.
        poly(at(x, y, [[-7, 2], [-4, -2], [-1, -1], [2, -4], [5, -1], [7, 2]]), '#f2b325', '#3a2008')
        px(x - 4 * u, y - u, col('#ffe98a')); px(x - u, y, col('#ffe98a')); px(x + 2 * u, y - 3 * u, col('#ffe98a')); px(x + 4 * u, y, col('#c97a0e'))
        return [x, y]
      }
      const s = size * u
      const r = rng(seed); const n = 7 + Math.floor(r() * 3); const P: Pt[] = []
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + r() * 0.5, q = s * (0.65 + r() * 0.45); P.push([x + Math.cos(a) * q * 1.15, y + Math.sin(a) * q * 0.78]) }
      const pk: Pt = [x - s * 0.25 + (r() - 0.5) * s * 0.3, y - s * 0.28]
      const M = mask(P)
      fillM(M, col(GOLD[1]))
      for (let k = 0; k < n; k++) {
        const a = P[k], b = P[(k + 1) % n]
        const mx = (a[0] + b[0]) / 2 - pk[0], my = (a[1] + b[1]) / 2 - pk[1]
        const L = Math.hypot(mx, my) || 1, d = (mx * -0.6 + my * -0.8) / L
        const c = col(d > 0.3 ? GOLD[0] : (d < -0.35 ? GOLD[2] : GOLD[1]))
        each(mask([pk, a, b]), (xx, yy) => { if (has(M, xx, yy)) px(xx, yy, c) })
      }
      lineM(M, col(GOLD[3]))
      return pk
    }
  }

  return { draw }
}

export type SceneRenderer = ReturnType<typeof createSceneRenderer>
