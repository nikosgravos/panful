// Pixel-art scene renderer, ported from design/Scene.dc.html with types added.
// Draws into a 130×281 buffer that the page scales 3× with `image-rendering: pixelated`.
// Kept close to the original: polygon rasterizer, Bayer dithering, cached background,
// seeded nugget and pebble shapes. Additions are marked `reduced motion`.

export type SceneVariant = 'title' | 'pan' | 'shake' | 'result'
export type SceneOutcome = 'gold' | 'fool'

export interface SceneOptions {
  variant: SceneVariant
  outcome: SceneOutcome
  /** prefers-reduced-motion: no pan shake, no coin rain, slower water. */
  reducedMotion: boolean
}

export const SCENE_W = 130
export const SCENE_H = 281

type Pt = [number, number]
interface Mask {
  x0: number
  y0: number
  w: number
  h: number
  m: Uint8Array
}

/** reduced motion: water (river streaks, ripples, rim, glare) runs at this fraction of normal speed. */
const SLOW_WATER = 0.25

export function sceneLabel(variant: SceneVariant): string {
  return variant === 'title'
    ? 'Pixel-art sunset canyon with a mine entrance and a cart of gold beside the river'
    : 'Pixel-art gold pan held in a river at sunset'
}

/**
 * Creates a renderer that owns its pixel buffers and clock. Call `draw` on every frame;
 * the background is rebuilt only when the variant changes.
 */
export function createSceneRenderer() {
  const t0 = performance.now()
  let img: ImageData | null = null
  let buf = new Uint32Array(0)
  let bg = new Uint32Array(0)
  let sk = new Uint8Array(0)
  let bgKey: SceneVariant | null = null
  const C: Record<string, number> = {}

  function draw(cv: HTMLCanvasElement, { variant: v, outcome: out, reducedMotion }: SceneOptions) {
    const W = SCENE_W, H = SCENE_H
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; img = null }
    const ctx = cv.getContext('2d'); if (!ctx) return
    if (!img) { img = ctx.createImageData(W, H); buf = new Uint32Array(img.data.buffer); bgKey = null }
    const t = (performance.now() - t0) / 1000
    const tw = reducedMotion ? t * SLOW_WATER : t // reduced motion: water time
    const col = (h: string) => { if (C[h] === undefined) C[h] = (0xff000000 | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16)) >>> 0; return C[h] }
    const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
    const dith = (x: number, y: number, f: number) => f * 16 > BY[((y & 3) * 4) + (x & 3)]
    const hash = (n: number) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s) }
    const rng = (a: number) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296 }
    let tgt = buf
    const px = (x: number, y: number, c: number) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H) tgt[y * W + x] = c }
    const rect = (x: number, y: number, w: number, h: number, c: string) => { const cc = col(c); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, cc) }
    const inPoly = (P: Pt[], x: number, y: number) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) s = !s } return s }
    const mask = (P: Pt[]): Mask => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
      P.forEach((p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]) })
      x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1; x1 = Math.ceil(x1) + 1; y1 = Math.ceil(y1) + 1
      const w = x1 - x0 + 1, h = y1 - y0 + 1, m = new Uint8Array(w * h)
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inPoly(P, x0 + i + 0.5, y0 + j + 0.5)) m[j * w + i] = 1
      return { x0, y0, w, h, m }
    }
    const has = (M: Mask, x: number, y: number) => { const i = x - M.x0, j = y - M.y0; return i >= 0 && j >= 0 && i < M.w && j < M.h && M.m[j * M.w + i] === 1 }
    const each = (M: Mask, fn: (x: number, y: number) => void) => { for (let j = 0; j < M.h; j++) for (let i = 0; i < M.w; i++) if (M.m[j * M.w + i]) fn(M.x0 + i, M.y0 + j) }
    const fillM = (M: Mask, c: number) => each(M, (x, y) => px(x, y, c))
    const lineM = (M: Mask, c: number, f?: (x: number, y: number) => boolean) => { for (let j = -1; j <= M.h; j++) for (let i = -1; i <= M.w; i++) { const x = M.x0 + i, y = M.y0 + j; if (!has(M, x, y) && (has(M, x - 1, y) || has(M, x + 1, y) || has(M, x, y - 1) || has(M, x, y + 1)) && (!f || f(x, y))) px(x, y, c) } }
    const poly = (P: Pt[], c: string, o?: string) => { const M = mask(P); fillM(M, col(c)); if (o) lineM(M, col(o)); return M }
    const ell = (cx: number, cy: number, rx: number, ry: number, n: number) => { const P: Pt[] = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; P.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]) } return P }
    const hz = v === 'title' ? 118 : 78
    const sx = 96, sy = hz - (v === 'title' ? 40 : 26)

    if (bgKey !== v) {
      const nbg = new Uint32Array(W * H); tgt = nbg
      const SK = ['#b83d5a', '#d4505a', '#ea7352', '#f59a58', '#fbbf6a', '#ffdf8c'].map(col)
      for (let y = 0; y < hz; y++) { const p = y / hz * (SK.length - 1), i = Math.min(SK.length - 2, Math.floor(p)), f = p - i; for (let x = 0; x < W; x++) nbg[y * W + x] = dith(x, y, f) ? SK[i + 1] : SK[i] }
      for (let y = sy - 20; y <= sy + 20 && y < hz; y++) for (let x = sx - 20; x <= sx + 20; x++) { const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy); if (d < 10) px(x, y, col('#fff3c4')); else if (d < 13) px(x, y, col('#ffe08a')); else if (d < 18 && dith(x, y, 0.45)) px(x, y, col('#ffd27a')) }
      const skySet = new Set(SK.concat([col('#fff3c4'), col('#ffe08a'), col('#ffd27a')]))
      poly([[0, hz], [0, hz - 10], [14, hz - 11], [18, hz - 19], [34, hz - 19], [38, hz - 9], [60, hz - 8], [64, hz - 23], [84, hz - 23], [88, hz - 8], [130, hz - 9], [130, hz]], '#d07a86')
      poly([[0, hz], [0, hz - 4], [22, hz - 5], [26, hz - 14], [44, hz - 14], [47, hz - 4], [96, hz - 4], [100, hz - 16], [118, hz - 16], [121, hz - 5], [130, hz - 5], [130, hz]], '#9b4a6a')
      poly([[26, hz - 14], [44, hz - 14], [45, hz - 12], [27, hz - 12]], '#bb6380')
      poly([[100, hz - 16], [118, hz - 16], [119, hz - 14], [101, hz - 14]], '#bb6380')
      poly([[40, hz - 14], [44, hz - 14], [47, hz - 4], [43, hz - 4]], '#7d3a58')
      const s = v === 'title' ? 1 : 0.55
      const cliff = (pts: Pt[], lit: Pt[][], dark: Pt[][]) => {
        const P = pts.map((p): Pt => [p[0], hz + p[1] * s])
        const M = mask(P)
        each(M, (x, y) => { const b = (y + 100) % 7; let c = '#c4562e'; if (b < 2 && dith(x, y, 0.6)) c = '#a8442a'; else if (b === 4 && dith(x, y, 0.4)) c = '#d9763f'; px(x, y, col(c)) })
        lit.forEach((T) => { const TM = mask(T.map((p): Pt => [p[0], hz + p[1] * s])); each(TM, (x, y) => { if (has(M, x, y)) px(x, y, col('#e08f54')) }) })
        dark.forEach((T) => { const TM = mask(T.map((p): Pt => [p[0], hz + p[1] * s])); each(TM, (x, y) => { if (has(M, x, y) && dith(x, y, 0.75)) px(x, y, col('#8f3a28')) }) })
        lineM(M, col('#3a1a1e'))
      }
      cliff([[0, 4], [0, -92], [8, -96], [14, -88], [20, -90], [26, -70], [24, -58], [30, -44], [28, -30], [34, -14], [38, 4]],
        [[[8, -96], [14, -88], [11, -74]], [[20, -90], [26, -70], [21, -72]], [[24, -58], [30, -44], [25, -46]], [[28, -30], [34, -14], [29, -16]]],
        [[[0, -70], [10, -60], [0, -40]], [[0, -22], [12, -10], [0, 2]]])
      cliff([[130, 4], [130, -74], [123, -78], [117, -68], [111, -66], [107, -48], [109, -34], [103, -18], [100, 4]],
        [[[130, -74], [123, -78], [126, -60]], [[130, -40], [122, -30], [130, -20]]],
        [[[117, -68], [111, -66], [114, -54]], [[107, -48], [109, -34], [112, -44]]])
      for (let y = hz; y < hz + 6; y++) for (let x = 0; x < W; x++) { let c = '#e0b46c'; if (y >= hz + 4 && dith(x, y, 0.5)) c = '#c99a55'; if (hash(x * 31 + y * 7) > 0.93) c = '#b9874a'; px(x, y, col(c)) }
      const R = ['#2aa7a8', '#1f8f97', '#187a86', '#126673', '#0d5460', '#0a4450'].map(col)
      for (let y = hz + 6; y < H; y++) { const p = (y - hz - 6) / (H - hz - 6) * (R.length - 1), i = Math.min(R.length - 2, Math.floor(p)), f = p - i; for (let x = 0; x < W; x++) nbg[y * W + x] = dith(x, y, f) ? R[i + 1] : R[i] }
      if (v === 'title') {
        rect(13, hz - 14, 12, 15, '#1a0f0b')
        rect(12, hz - 15, 2, 17, '#7a4c22'); rect(25, hz - 15, 2, 17, '#7a4c22')
        rect(10, hz - 17, 19, 2, '#9c6a35'); rect(10, hz - 15, 19, 1, '#5e3a1a')
        for (let x = 30; x < 106; x++) { px(x, hz + 3, col('#5e3a1a')); if (x % 4 === 0) px(x, hz + 4, col('#3a2414')) }
        poly([[50, hz - 6], [66, hz - 6], [64, hz + 2], [52, hz + 2]], '#4a3328', '#1a0f0b')
        rect(51, hz - 3, 14, 1, '#2a1a14')
        poly([[51, hz - 6], [54, hz - 10], [57, hz - 9], [60, hz - 12], [63, hz - 9], [65, hz - 6]], '#f2b325', '#3a2008')
        px(54, hz - 9, col('#ffe98a')); px(57, hz - 8, col('#ffe98a')); px(60, hz - 11, col('#ffe98a')); px(62, hz - 8, col('#c97a0e')); px(56, hz - 7, col('#c97a0e'))
        rect(53, hz + 2, 3, 3, '#1a0f0b'); rect(61, hz + 2, 3, 3, '#1a0f0b'); px(54, hz + 3, col('#7a4c22')); px(62, hz + 3, col('#7a4c22'))
        for (let k = 0; k < 11; k++) px(68 + k * 0.4, hz + 2 - k, col('#7a4c22'))
        rect(70, hz - 10, 6, 1, '#9aa3a8'); px(69, hz - 9, col('#9aa3a8')); px(76, hz - 9, col('#9aa3a8'))
      }
      const nsk = new Uint8Array(W * H)
      for (let i = 0; i < W * H; i++) nsk[i] = (Math.floor(i / W) < hz && skySet.has(nbg[i])) ? 1 : 0
      bg = nbg; sk = nsk; bgKey = v; tgt = buf
    }

    buf.set(bg)
    const pxS = (x: number, y: number, c: number) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && sk[y * W + x]) buf[y * W + x] = c }
    ;[[10, 22], [70, 12], [40, 38], [110, 30]].forEach((c, k) => {
      if (c[1] > hz - 24) return
      const x = ((c[0] + t * (1.5 + k * 0.6)) % (W + 40)) - 20, y = c[1]
      ;[[0, 0, 5], [6, -3, 6], [12, 0, 4], [5, 1, 5]].forEach((b) => {
        for (let j = -b[2]; j <= b[2]; j++) for (let i = -b[2]; i <= b[2]; i++) {
          if (i * i + j * j > b[2] * b[2]) continue
          const yy = Math.round(y + b[1] + j), xx = Math.round(x + b[0] + i)
          if (yy < y + 4) pxS(xx, yy, col(yy > y + 1 ? '#f6b99a' : '#ffe3cc'))
        }
      })
    })
    for (let y = hz + 8; y < H; y += 3) {
      const n = 1 + Math.floor(hash(y) * 3)
      for (let k = 0; k < n; k++) {
        const sp = (0.5 + hash(y * 7 + k)) * (y % 2 ? 6 : -6)
        const L = 2 + Math.floor(hash(y + k * 13) * 5)
        const x0 = Math.floor((((hash(y * 3 + k) * W + tw * sp) % W) + W) % W)
        const c = col(y < hz + 40 ? '#7fe3d6' : '#3fb3b0')
        for (let i = 0; i < L; i++) px((x0 + i) % W, y, c)
      }
    }

    const sparkle = (x: number, y: number, ph: number) => {
      if (ph > 0.14) return
      px(x, y, col('#ffffff'))
      const a = ph < 0.07 ? 2 : 1
      for (let i = 1; i <= a; i++) { px(x - i, y, col('#fff3c4')); px(x + i, y, col('#fff3c4')); px(x, y - i, col('#fff3c4')); px(x, y + i, col('#fff3c4')) }
    }

    if (v === 'title') {
      for (let y = hz + 8; y < hz + 40; y += 2) {
        const w = Math.max(2, 18 - (y - hz) / 2)
        const x0 = sx - w / 2 + Math.sin(tw * 2 + y * 0.7) * 2
        for (let i = 0; i < w; i++) if (dith(Math.floor(x0 + i), y, 0.55)) px(x0 + i, y, col('#ffd27a'))
      }
      sparkle(60, hz - 12, (t % 2.2) / 2.2)
      sparkle(54, hz - 9, ((t + 1.1) % 2.6) / 2.6)
      ctx.putImageData(img, 0, 0)
      return
    }

    const cx = 65, cy = 180
    const shaking = v === 'shake' && !reducedMotion // reduced motion: no pan shake
    const jx = shaking ? Math.round(Math.sin(t * 28) * 2) : 0
    const jy = shaking ? Math.round(Math.cos(t * 23)) : 0
    const rr = 56 + Math.sin(tw * 2) * 2
    lineM(mask(ell(cx, cy + 6, rr, rr * 0.38, 18)), col('#7fe3d6'), (x, y) => ((x + y + Math.floor(tw * 6)) % 5) < 3)
    lineM(mask(ell(cx, cy + 8, rr + 10, (rr + 10) * 0.38, 20)), col('#3fb3b0'), (x, y) => ((x - y + Math.floor(tw * 4)) % 6) < 2)

    poly([[-2, cy + 44], [-2, cy + 22], [cx - 50 + jx, cy - 1 + jy], [cx - 44 + jx, cy + 8 + jy]], '#3d5a8a', '#141a2a')
    poly([[132, cy + 44], [132, cy + 22], [cx + 50 + jx, cy - 1 + jy], [cx + 44 + jx, cy + 8 + jy]], '#3d5a8a', '#141a2a')

    const pcx = cx + jx, pcy = cy + jy
    poly(ell(pcx, pcy, 46, 19, 16), '#5f676d', '#1e1418')
    const inner = mask(ell(pcx, pcy - 2, 40, 15, 16))
    each(inner, (x, y) => px(x, y, col(y > pcy + 2 && dith(x, y, 0.6) ? '#8d969c' : '#aab2b7')))
    lineM(inner, col('#dfe5e8'), (_x, y) => y < pcy - 9)
    for (let x = pcx - 44; x <= pcx + 44; x++) {
      const u = (x - pcx) / 46; if (Math.abs(u) >= 1) continue
      const yb = Math.round(pcy + 19 * Math.sqrt(1 - u * u))
      if (((x + Math.floor(tw * 8)) % 4) < 2) { px(x, yb, col('#7fe3d6')); px(x, yb + 1, col('#2aa7a8')) }
    }

    const pebble = (x: number, y: number, s: number, seed: number) => {
      const r = rng(seed); const n = 5 + Math.floor(r() * 2); const P: Pt[] = []
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + r() * 0.6, q = s * (0.7 + r() * 0.4); P.push([x + Math.cos(a) * q * 1.2, y + Math.sin(a) * q * 0.8]) }
      const M = mask(P)
      each(M, (xx, yy) => px(xx, yy, col(yy < y - s * 0.2 && dith(xx, yy, 0.6) ? '#a89c86' : '#7d7363')))
      lineM(M, col('#2a2420'))
    }
    const clump = (x: number, y: number, s: number, seed: number, pal: string[]): Pt => {
      const r = rng(seed); const n = 7 + Math.floor(r() * 3); const P: Pt[] = []
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + r() * 0.5, q = s * (0.65 + r() * 0.45); P.push([x + Math.cos(a) * q * 1.15, y + Math.sin(a) * q * 0.78]) }
      const pk: Pt = [x - s * 0.25 + (r() - 0.5) * s * 0.3, y - s * 0.28]
      const M = mask(P)
      fillM(M, col(pal[1]))
      for (let k = 0; k < n; k++) {
        const a = P[k], b = P[(k + 1) % n]
        const mx = (a[0] + b[0]) / 2 - pk[0], my = (a[1] + b[1]) / 2 - pk[1]
        const L = Math.hypot(mx, my) || 1, d = (mx * -0.6 + my * -0.8) / L
        const c = col(d > 0.3 ? pal[0] : (d < -0.35 ? pal[2] : pal[1]))
        each(mask([pk, a, b]), (xx, yy) => { if (has(M, xx, yy)) px(xx, yy, c) })
      }
      lineM(M, col(pal[3]))
      return pk
    }
    const GOLD = ['#ffe98a', '#f2b325', '#c97a0e', '#3a2008']

    if (v === 'pan') {
      const pk = clump(pcx - 3, pcy - 2, 6, 42, GOLD)
      ;[[-24, -4, 3, 1], [-10, 4, 3.5, 2], [8, -6, 3, 3], [20, 3, 3, 4], [30, -3, 2.5, 5], [-30, 3, 2.5, 6], [2, 7, 2.5, 7], [-18, -8, 2, 8], [14, -9, 2, 9], [-4, 3, 2.4, 10]].forEach((p) => pebble(pcx + p[0], pcy + p[1], p[2], p[3] * 17))
      sparkle(Math.round(pk[0]), Math.round(pk[1]), (t % 2) / 2)
    } else if (v === 'shake') {
      ;[[-24, -2, 3, 1], [22, 2, 3, 4], [-12, 5, 2.5, 2], [28, -5, 2.5, 5]].forEach((p) => pebble(pcx + p[0], pcy + p[1], p[2], p[3] * 17))
      const pk = clump(pcx + 1, pcy - 1, 9, 7, GOLD)
      sparkle(Math.round(pk[0]), Math.round(pk[1]), (t % 1.6) / 1.6)
      for (let k = 0; k < 7; k++) {
        const ph = (t * 0.8 + k / 7) % 1, dir = k % 2 ? 1 : -1
        const x = cx + dir * (10 + ph * 58), y = cy - 6 - Math.sin(ph * Math.PI) * 46 + ph * ph * 30
        pebble(x, y, 2 + (k % 3) * 0.7, k * 17 + 3)
        if (ph > 0.88) { px(x - 2, y - 3, col('#dffff6')); px(x + 2, y - 4, col('#dffff6')); px(x, y - 5, col('#dffff6')) }
      }
      if (shaking) { // reduced motion: the flickering shake lines go with the shake
        for (let k = 0; k < 3; k++) {
          const y = cy - 6 + k * 5
          if ((Math.floor(t * 12) + k) % 2) { rect(cx - 60, y, 4, 1, '#fff3c4'); rect(cx + 57, y, 4, 1, '#fff3c4') }
        }
      }
    } else {
      if (out === 'fool') {
        const x = pcx, y = pcy - 3
        poly([[x - 7, y - 4], [x, y - 8], [x + 7, y - 4], [x + 7, y + 4], [x, y + 8], [x - 7, y + 4]], '#a39a3a', '#2a2a10')
        poly([[x - 6, y - 4], [x, y - 7], [x + 6, y - 4], [x, y - 1]], '#d8d27a')
        poly([[x, y - 1], [x + 6, y - 4], [x + 6, y + 3], [x, y + 7]], '#6f6a22')
        for (let k = 0; k < 10; k++) {
          const ph = (t * 0.7 + k / 10) % 1
          const dx = pcx + Math.cos(k * 2.4) * (6 + ph * 26), dy = pcy - 6 - ph * 22, rad = 1 + ph * 3
          for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (i * i + j * j <= rad * rad && dith(Math.floor(dx + i), Math.floor(dy + j), 1 - ph)) px(dx + i, dy + j, col('#d8cfc0'))
        }
      } else {
        const by = -Math.abs(Math.sin(t * 4)) * 10
        for (let j = -22; j <= 22; j++) for (let i = -26; i <= 26; i++) { const d = Math.hypot(i / 1.2, j); if (d > 15 && d < 19 && dith(pcx + i, Math.floor(pcy - 4 + by + j), 0.4)) px(pcx + i, pcy - 4 + by + j, col('#ffd27a')) }
        const pk = clump(pcx, pcy - 4 + by, 11, 7, GOLD)
        sparkle(Math.round(pk[0]), Math.round(pk[1]), (t % 1.2) / 1.2)
        sparkle(Math.round(pk[0]) + 9, Math.round(pk[1]) + 5, ((t + 0.6) % 1.4) / 1.4)
        if (!reducedMotion) { // reduced motion: no coin rain
          for (let k = 0; k < 22; k++) {
            const x = Math.floor(hash(k + 1) * (W - 4)), spd = 30 + hash(k + 5) * 30
            const y = Math.floor(((t * spd + hash(k + 9) * H) % (H + 10)) - 5)
            const w = [3, 2, 1, 2][Math.floor(t * 6 + k) % 4]
            rect(x, y, w, 3, '#f2b325'); px(x, y, col('#fff3c4')); px(x + w - 1, y + 2, col('#b8650a'))
          }
        }
      }
    }

    poly([[cx - 50 + jx, cy - 3 + jy], [cx - 44 + jx, cy - 8 + jy], [cx - 39 + jx, cy - 3 + jy], [cx - 41 + jx, cy + 4 + jy], [cx - 48 + jx, cy + 4 + jy]], '#c98a5a', '#3a1a1e')
    poly([[cx + 50 + jx, cy - 3 + jy], [cx + 44 + jx, cy - 8 + jy], [cx + 39 + jx, cy - 3 + jy], [cx + 41 + jx, cy + 4 + jy], [cx + 48 + jx, cy + 4 + jy]], '#c98a5a', '#3a1a1e')
    px(cx - 45 + jx, cy - 5 + jy, col('#e8b080')); px(cx + 44 + jx, cy - 5 + jy, col('#e8b080'))
    ctx.putImageData(img, 0, 0)
  }

  return { draw }
}

export type SceneRenderer = ReturnType<typeof createSceneRenderer>
