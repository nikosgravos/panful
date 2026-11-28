// Scene renderer: a gold-rush canyon river at sunset, with Nugs the prospector nugget.
//
// Pixel art on one grid: the buffer is a fixed art resolution (about 440 pixels tall) and
// Nugs (32×32) is drawn 1:1, so Nugs, props and landscape share one pixel scale. Props are
// built from shapes drawn straight onto that grid in Nugs' style: a 1px dark outline, flat
// tones, light from the top-left. Shading uses per-pixel random dithering.
// Layout uses 130×281 design units mapped with a uniform scale `u` (about 1.5 px/unit).
import { NUGS_PALETTE, NUGS_SPRITE } from './nugs'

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

const SLOW_WATER = 0.25
const SKY = ['#4a2350', '#7a2c5c', '#b83d5a', '#d4505a', '#ea7352', '#f59a58', '#fbbf6a', '#ffdf8c']
const RIVER = ['#2aa7a8', '#1f8f97', '#187a86', '#126673', '#0d5460', '#0a4450', '#083a45']
const INK = '#1e120a'
const NUGS_H = NUGS_SPRITE.length

export function sceneLabel(variant: SceneVariant): string {
  return variant === 'title'
    ? 'Sunset canyon: Nugs, a gold nugget prospector in a cowboy hat, rides a cart of gold beside a mine and a river'
    : 'Sunset river: Nugs, a gold nugget prospector in a cowboy hat, sits in a gold pan'
}

/** Stable per-pixel random value in [0, 1): the dithering threshold. */
function noise(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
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
    const calm = reducedMotion ? 0 : 1

    // Design space → art pixels: uniform scale, centered horizontally, anchored to the bottom.
    const u = Math.min(W / 130, H / 281)
    const ox = W / 2 - 65 * u, oy = H - 281 * u
    const X = (x: number) => Math.round(ox + x * u)
    const Y = (y: number) => Math.round(oy + y * u)

    // ---- primitives (all on the art grid) --------------------------------------------------
    const col = (h: string) => { if (C[h] === undefined) C[h] = (0xff000000 | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16)) >>> 0; return C[h] }
    const dith = (x: number, y: number, f: number) => f > noise(x, y)
    const hash = (n: number) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s) }
    const rng = (a: number) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296 }
    const mix = (a: number, b: number, f: number) => {
      const r = (a & 255) + ((b & 255) - (a & 255)) * f, g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * f, bl = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * f
      return (0xff000000 | (Math.round(bl) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0
    }
    let tgt = buf
    const px = (x: number, y: number, c: number) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H) tgt[y * W + x] = c }
    const rect = (x: number, y: number, w: number, h: number, c: string) => {
      const cc = col(c), x0 = Math.round(x), y0 = Math.round(y), x1 = Math.max(x0 + 1, Math.round(x + w)), y1 = Math.max(y0 + 1, Math.round(y + h))
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) px(i, j, cc)
    }
    /** 1px line. */
    const seg = (x0: number, y0: number, x1: number, y1: number, c: string) => {
      const cc = col(c), n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
      for (let i = 0; i <= n; i++) px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), cc)
    }
    const disc = (cx: number, cy: number, r: number, c: string) => {
      const cc = col(c), R = Math.max(0.5, r), x0 = Math.round(cx), y0 = Math.round(cy)
      for (let j = Math.floor(-R); j <= R; j++) for (let i = Math.floor(-R); i <= R; i++) if (i * i + j * j <= R * R + 0.3) px(x0 + i, y0 + j, cc)
    }
    /** Round-capped stroke along a polyline; the radius tapers from r0 to r1. */
    const brush = (pts: Pt[], r0: number, c: string, r1 = r0) => {
      let total = 0
      for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
      let d = 0
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L * 1.5))
        for (let k = 0; k <= n; k++) { const f = k / n; disc(ax + (bx - ax) * f, ay + (by - ay) * f, r0 + (r1 - r0) * ((d + L * f) / (total || 1)), c) }
        d += L
      }
      if (pts.length === 1) disc(pts[0][0], pts[0][1], r0, c)
    }
    /** An outlined stroke: the outline goes down first so overlapping strokes join seamlessly. */
    const stroke = (pts: Pt[], r: number, fill: string, r1 = r) => { brush(pts, r + 1, INK, r1 + 1); brush(pts, r, fill, r1) }
    const inPoly = (P: Pt[], x: number, y: number) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) s = !s } return s }
    const box = (x0: number, y0: number, x1: number, y1: number) => {
      x0 = Math.max(-1, Math.floor(x0) - 1); y0 = Math.max(-1, Math.floor(y0) - 1); x1 = Math.min(W, Math.ceil(x1) + 1); y1 = Math.min(H, Math.ceil(y1) + 1)
      const w = Math.max(0, x1 - x0 + 1), h = Math.max(0, y1 - y0 + 1)
      return { x0, y0, w, h, m: new Uint8Array(w * h) }
    }
    const mask = (P: Pt[]): Mask => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
      P.forEach((p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]) })
      const M = box(x0, y0, x1, y1)
      for (let j = 0; j < M.h; j++) for (let i = 0; i < M.w; i++) if (inPoly(P, M.x0 + i + 0.5, M.y0 + j + 0.5)) M.m[j * M.w + i] = 1
      return M
    }
    const ellM = (cx: number, cy: number, rx: number, ry: number, rot = 0): Mask => {
      const R = Math.max(rx, ry), M = box(cx - R, cy - R, cx + R, cy + R), cs = Math.cos(rot), sn = Math.sin(rot)
      for (let j = 0; j < M.h; j++) for (let i = 0; i < M.w; i++) {
        const dx = M.x0 + i + 0.5 - cx, dy = M.y0 + j + 0.5 - cy, lx = (dx * cs + dy * sn) / rx, ly = (-dx * sn + dy * cs) / ry
        if (lx * lx + ly * ly <= 1) M.m[j * M.w + i] = 1
      }
      return M
    }
    const has = (M: Mask, x: number, y: number) => { const i = x - M.x0, j = y - M.y0; return i >= 0 && j >= 0 && i < M.w && j < M.h && M.m[j * M.w + i] === 1 }
    const each = (M: Mask, fn: (x: number, y: number) => void) => { for (let j = 0; j < M.h; j++) for (let i = 0; i < M.w; i++) if (M.m[j * M.w + i]) fn(M.x0 + i, M.y0 + j) }
    const fillM = (M: Mask, c: number) => each(M, (x, y) => px(x, y, c))
    const lineM = (M: Mask, c: number, f?: (x: number, y: number) => boolean) => { for (let j = -1; j <= M.h; j++) for (let i = -1; i <= M.w; i++) { const x = M.x0 + i, y = M.y0 + j; if (!has(M, x, y) && (has(M, x - 1, y) || has(M, x + 1, y) || has(M, x, y - 1) || has(M, x, y + 1)) && (!f || f(x, y))) px(x, y, c) } }
    /** Shade a mask in flat tones by light from the top-left: lit, mid, shade. */
    const shade3 = (M: Mask, cx: number, cy: number, r: number, lit: string, mid: string, dark: string) =>
      each(M, (x, y) => { const l = (-(x - cx) * 0.55 - (y - cy) * 0.85) / r; px(x, y, col(l > 0.35 ? lit : l > 0.2 && dith(x, y, 0.5) ? lit : l < -0.45 ? dark : l < -0.3 && dith(x, y, 0.5) ? dark : mid)) })
    const poly = (P: Pt[], c: string, o: string | null = INK) => { const M = mask(P); fillM(M, col(c)); if (o) lineM(M, col(o)); return M }
    const oval = (cx: number, cy: number, rx: number, ry: number, c: string, o: string | null = INK, rot = 0) => { const M = ellM(cx, cy, rx, ry, rot); fillM(M, col(c)); if (o) lineM(M, col(o)); return M }
    const ring = (cx: number, cy: number, rx: number, ry: number, c: string, keep?: (x: number, y: number, a: number) => boolean) => {
      const cc = col(c), n = Math.ceil(Math.PI * 2 * Math.max(rx, ry) * 1.5)
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry); if (!keep || keep(x, y, a)) px(x, y, cc) }
    }
    const glow = (cx: number, cy: number, r: number, c: string, strength = 0.6) => {
      const cc = col(c), R = Math.ceil(r)
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j) / r, x = Math.round(cx) + i, y = Math.round(cy) + j; if (d < 1 && dith(x, y, (1 - d) * strength)) px(x, y, cc) }
    }
    /** A four-point twinkle that grows and shrinks. */
    const sparkle = (x: number, y: number, ph: number) => {
      if (ph > 0.18) return
      const a = Math.round(Math.sin(ph / 0.18 * Math.PI) * 4) + 1
      x = Math.round(x); y = Math.round(y)
      px(x, y, col('#ffffff'))
      for (let i = 1; i <= a; i++) { const c = col(i <= a / 2 ? '#fff7d6' : '#ffe9a8'); px(x - i, y, c); px(x + i, y, c); px(x, y - i, c); px(x, y + i, c) }
      if (a > 2) { const c = col('#fff7d6'); px(x - 1, y - 1, c); px(x + 1, y - 1, c); px(x - 1, y + 1, c); px(x + 1, y + 1, c) }
    }
    /** Nugs (the 32×32 sprite in nugs.ts), bottom center at (bx, by); `sway` shears the top. */
    const nugs = (bx: number, by: number, sway: number) => {
      const x0 = Math.round(bx) - 16, y0 = Math.round(by) - NUGS_H + 1
      for (let j = 0; j < NUGS_H; j++) {
        const row = NUGS_SPRITE[j], dx = Math.round(sway * (NUGS_H - 1 - j) / (NUGS_H - 1))
        for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch !== '.') px(x0 + i + dx, y0 + j, col(NUGS_PALETTE[ch])) }
      }
    }

    const title = v === 'title'
    const hz = Y(title ? 118 : 78)
    const sand = hz + Math.round(6 * u)
    const sunX = X(96), sunY = hz - Math.round((title ? 40 : 26) * u)
    const key = `${v}:${W}x${H}`

    // ---- cached background -----------------------------------------------------------------
    if (bgKey !== key) {
      const nbg = new Uint32Array(W * H); tgt = nbg
      const skyFlag = new Uint8Array(W * H)
      const SK = SKY.map(col)
      for (let y = 0; y < hz; y++) {
        const p = Math.pow(y / hz, 0.85) * (SK.length - 1), i = Math.min(SK.length - 2, Math.floor(p)), f = p - i
        for (let x = 0; x < W; x++) { nbg[y * W + x] = dith(x, y, f) ? SK[i + 1] : SK[i]; skyFlag[y * W + x] = 1 }
      }
      // Sun: disc with a lit cap, warm ring, dithered halo, cloud bands across its lower half.
      const sr = Math.round(9 * u)
      for (let y = sunY - sr * 3; y <= sunY + sr * 3 && y < hz; y++) for (let x = sunX - sr * 3; x <= sunX + sr * 3; x++) {
        const d = Math.hypot(x + 0.5 - sunX, y + 0.5 - sunY) / sr
        if (d < 1) px(x, y, col(d < 0.7 && y < sunY - sr * 0.2 ? '#fffbe6' : '#fff3c4'))
        else if (d < 1.15) px(x, y, col('#ffe9a8'))
        else if (d < 1.35) px(x, y, col('#ffe08a'))
        else if (d < 2 && dith(x, y, 0.55 - (d - 1.35) * 0.75)) px(x, y, col('#ffd27a'))
        else if (d < 3 && dith(x, y, 0.2 - (d - 2) * 0.2)) px(x, y, col('#ffbf7a'))
      }
      for (const [dy, h] of [[0.32, 2], [0.58, 2], [0.82, 1]]) rect(sunX - sr - 2, sunY + Math.round(dy * sr), sr * 2 + 5, h, '#f59a58')

      // Mesas: three layers tiled across the width; lit tops, strata, shadowed faces.
      const tile = 130 * u
      const at = (bx: number, pts: Pt[]): Pt[] => pts.map((p) => [bx + p[0] * u, hz + p[1] * u])
      for (let k = Math.floor(-ox / tile) - 1; ox + k * tile < W; k++) {
        const bx = ox + k * tile
        const far = mask(at(bx, [[0, 0], [0, -16], [10, -17], [13, -24], [27, -24], [30, -15], [52, -14], [55, -28], [70, -28], [73, -14], [104, -13], [107, -21], [120, -21], [123, -16], [130, -16], [130, 0]]))
        each(far, (x, y) => { px(x, y, col(!has(far, x, y - 1) ? '#f0aca0' : dith(x, y, 0.45) ? '#e7998e' : '#d98493')); skyFlag[y * W + x] = 0 })
        const mid = mask(at(bx, [[0, 0], [0, -10], [14, -11], [18, -19], [34, -19], [38, -9], [60, -8], [64, -23], [84, -23], [88, -8], [130, -9], [130, 0]]))
        each(mid, (x, y) => {
          const top = !has(mid, x, y - 1) || !has(mid, x, y - 2), band = Math.floor((hz - y) / Math.max(2, Math.round(2.5 * u))) % 3
          px(x, y, col(top ? '#e8a0a6' : band === 0 && dith(x, y, 0.35) ? '#b45e7a' : '#c86c86')); skyFlag[y * W + x] = 0
        })
        for (const [b, c2] of [[34, -19], [84, -23]]) each(mask(at(bx, [[b - 4, c2], [b, c2], [b + 4, -8], [b - 1, -8]])), (x, y) => { if (has(mid, x, y - 2)) px(x, y, col(dith(x, y, 0.8) ? '#a8557a' : '#b45e7a')) })
        const near = mask(at(bx, [[0, 0], [0, -4], [22, -5], [26, -14], [44, -14], [47, -4], [96, -4], [100, -16], [118, -16], [121, -5], [130, -5], [130, 0]]))
        each(near, (x, y) => {
          const top = !has(near, x, y - 1) || !has(near, x, y - 2), band = Math.floor((hz - y) / Math.max(2, Math.round(2 * u))) % 3
          px(x, y, col(top ? '#c66a8a' : band === 1 && dith(x, y, 0.4) ? '#7a3558' : noise(x * 3, y) > 0.96 ? '#a8557a' : '#8f4166')); skyFlag[y * W + x] = 0
        })
        lineM(near, col('#5e2848'), (_x, y) => y < hz - 3 * u)
        for (const [a, b] of [[40, 44], [114, 118]]) each(mask(at(bx, [[a, -14], [b, -14], [b + 3, -4], [a + 3, -4]])), (x, y) => { if (has(near, x, y) && has(near, x, y - 2)) px(x, y, col(dith(x, y, 0.85) ? '#6e2f50' : '#7a3558')) })
      }

      // Canyon walls pinned to the screen edges: strata, grain, lit faces, clefts, cracks.
      const s = title ? 1 : 0.55
      const cliff = (x0: number, pts: Pt[], lit: Pt[][], dark: Pt[][], cracks: Pt[][]) => {
        const map = (T: Pt[]) => T.map((p): Pt => [x0 + p[0] * u, hz + p[1] * s * u])
        const M = mask(map(pts))
        const sh = Math.max(3, Math.round(3.5 * u))
        each(M, (x, y) => {
          const b = (hz + 1000 * sh - y) % (sh * 3)
          let c = b < 2 ? '#a8442a' : b === sh + 1 && dith(x, y, 0.6) ? '#d9763f' : b === sh * 2 && dith(x, y, 0.4) ? '#b24c2c' : '#c4562e'
          const g = noise(x * 3, y * 5)
          if (g > 0.965) c = '#e08a52'; else if (g < 0.03) c = '#8f3a28'
          px(x, y, col(c)); skyFlag[y * W + x] = 0
        })
        lit.forEach((T) => each(mask(map(T)), (x, y) => { if (has(M, x, y)) px(x, y, col(dith(x, y, 0.85) ? '#e8955a' : '#d9763f')) }))
        dark.forEach((T) => each(mask(map(T)), (x, y) => { if (has(M, x, y)) px(x, y, col(dith(x, y, 0.75) ? '#7e3226' : '#a8442a')) }))
        cracks.forEach((T) => { const P = map(T); for (let i = 1; i < P.length; i++) seg(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], '#6a2a20') })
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

      // Sandbank: two tones, a wet lower edge, pebbles and dry grass.
      for (let y = hz; y < sand; y++) for (let x = 0; x < W; x++) {
        let c = y >= sand - 3 ? (dith(x, y, 0.6) ? '#a8824a' : '#c99a55') : dith(x, y, (y - hz) / (sand - hz) * 0.6) ? '#c99a55' : '#e0b46c'
        const h = noise(x * 7, y * 11)
        if (h > 0.965) c = '#8a6a3a'; else if (h > 0.94) c = '#f0cf8c'
        px(x, y, col(c))
      }
      for (let k = 0; k < Math.round(W / 5); k++) {
        if (hash(k * 1.3) < 0.6) continue
        const gx = Math.round(hash(k * 3.1) * W), gy = hz + 2 + Math.round(hash(k * 5.7) * 3), h = 3 + Math.round(hash(k) * 3)
        for (let i = -1; i <= 1; i++) seg(gx, gy, gx + i * 2, gy - h + Math.abs(i), i ? '#b59a4a' : '#8a7a3a')
      }

      // Cacti: limbs as one outlined shape with lit and shaded ribs, spines and a bloom.
      const cactus = (x: number, h: number, k: number) => {
        const base = hz + Math.round(1.6 * u), r = 1.7 * k * u, ra = 1.25 * k * u, top = base - h * k * u
        const yl = base - h * 0.42 * k * u, yr = base - h * 0.27 * k * u, xl = x - 4.4 * k * u, xr = x + 4 * k * u
        const limbs: [Pt[], number][] = [[[[x, base], [x, top + r]], r], [[[x, yl], [xl, yl], [xl, base - h * 0.8 * k * u]], ra], [[[x, yr], [xr, yr], [xr, base - h * 0.6 * k * u]], ra]]
        for (const [p, rr] of limbs) brush(p, rr + 1, INK)
        for (const [p, rr] of limbs) brush(p, rr, '#4f7f42')
        const ribs: [Pt[], number][] = [[[[x, base], [x, top + r]], r], [[[x - r, yl], [xl, yl], [xl, base - h * 0.8 * k * u]], ra], [[[x + r, yr], [xr, yr], [xr, base - h * 0.6 * k * u]], ra]]
        const shift = (p: Pt[], dx: number, dy: number) => p.map(([a, b]): Pt => [a + dx, b + dy])
        for (const [p, rr] of ribs) brush(shift(p, rr * 0.55, rr * 0.15), rr * 0.35, '#2c4f2a')
        for (const [p, rr] of ribs) brush(shift(p, -rr * 0.45, -rr * 0.2), rr * 0.3, '#7aa85a')
        for (const [p] of ribs) brush(shift(p, 0, 0), 0.4, '#3f6b3a')
        for (const [p, rr] of limbs) for (let i = 1; i < p.length; i++) {
          const [ax, ay] = p[i - 1], [bx2, by2] = p[i], L = Math.hypot(bx2 - ax, by2 - ay), nx = -(by2 - ay) / (L || 1), ny = (bx2 - ax) / (L || 1)
          for (let d = rr * 1.4; d < L; d += 2.4 * u) for (const sd of [-1, 1]) px(ax + (bx2 - ax) * d / L + nx * sd * (rr + 1.5), ay + (by2 - ay) * d / L + ny * sd * (rr + 1.5), col('#e6efc4'))
        }
        oval(x, top + r * 0.2, r * 0.7, r * 0.5, '#e86a8a'); disc(x - 1, top, 0.8, '#f8b0c0')
      }
      const barrel = (x: number, k: number) => {
        const r = 3.2 * k * u, b = hz + Math.round(2 * u)
        const M = ellM(x, b - r * 0.8, r, r * 0.85)
        shade3(M, x, b - r * 0.8, r, '#7aa85a', '#4f7f42', '#2c4f2a')
        for (let i = -2; i <= 2; i++) seg(x + i * r * 0.38, b - r * 1.55 + Math.abs(i) * 0.8, x + i * r * 0.42, b - r * 0.05, '#2c4f2a')
        lineM(M, col(INK))
        oval(x, b - r * 1.6, r * 0.38, r * 0.26, '#e86a8a')
      }

      if (title) { cactus(X(97), 15, 1); barrel(X(87), 0.8) }
      else {
        // A prospector's camp on the far bank: canvas tent and a log ring.
        const tx = X(20), tb = hz + Math.round(2 * u), tw2 = 7.5 * u, th = 9 * u
        const tent = poly([[tx - tw2, tb], [tx, tb - th], [tx + tw2, tb]], '#e8d3a8')
        each(tent, (x, y) => { if (x > tx + (tb - y) * 0.1) px(x, y, col(dith(x, y, 0.7) ? '#c8ad7c' : '#d8c296')) })
        for (let i = 1; i < 4; i++) seg(tx - tw2 * i / 4, tb, tx - tw2 * i / 4 * 0.2, tb - th * 0.85, '#d8c296')
        poly([[tx - 1.8 * u, tb], [tx, tb - th * 0.55], [tx + 2 * u, tb]], '#2a1a10', null)
        stroke([[tx, tb - th], [tx, tb - th - 2 * u]], 0.4, '#8a5a2a')
        seg(tx - tw2, tb, tx - tw2 - 2.5 * u, tb + 1, INK); seg(tx + tw2, tb, tx + tw2 + 2.5 * u, tb + 1, INK)
        const fx = X(31), fb = hz + Math.round(2.6 * u)
        for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; oval(fx + Math.cos(a) * 3.6 * u, fb + 0.6 * u + Math.sin(a) * 1 * u, 0.9 * u, 0.6 * u, k % 2 ? '#8a8070' : '#6a6050') }
        stroke([[fx - 2.6 * u, fb + 0.4 * u], [fx + 2.6 * u, fb - 0.4 * u]], 0.5 * u, '#6a4020')
        stroke([[fx - 2.4 * u, fb - 0.5 * u], [fx + 2.4 * u, fb + 0.5 * u]], 0.5 * u, '#8a5a2a')
        barrel(X(48), 0.6)
        cactus(W - Math.round(30 * u), 10, 0.62)
      }

      // River: deep gradient and a soft reflection of everything that isn't sky.
      const RV = RIVER.map(col)
      for (let y = sand; y < H; y++) { const p = (y - sand) / (H - sand) * (RV.length - 1), i = Math.min(RV.length - 2, Math.max(0, Math.floor(p))), f = p - i; for (let x = 0; x < W; x++) nbg[y * W + x] = dith(x, y, f) ? RV[i + 1] : RV[i] }
      const reflH = Math.min(Math.round(22 * u), H - sand)
      for (let y = sand; y < sand + reflH; y++) {
        const d = y - sand, srcY = sand - 1 - Math.floor(d * 1.6), wob = Math.round(Math.sin(d * 0.9) * 1.5)
        if (srcY < 0) continue
        for (let x = 0; x < W; x++) {
          const sx2 = Math.min(W - 1, Math.max(0, x + wob))
          if (skyFlag[srcY * W + sx2] || !dith(x, y, (1 - d / reflH) * 0.85)) continue
          nbg[y * W + x] = mix(nbg[y * W + x], nbg[srcY * W + sx2], 0.4)
        }
      }
      // Rocks with a foam collar.
      const rock = (x: number, y: number, r: number, seed: number) => {
        const rr = rng(seed), P: Pt[] = []
        for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2 + rr() * 0.4, q = r * (0.78 + rr() * 0.3); P.push([x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q * 0.7]) }
        const M = mask(P)
        shade3(M, x, y, r, '#b4a88f', '#857a6a', '#4a4038')
        lineM(M, col('#2a2420'))
        ring(x, y + r * 0.5, r * 1.45, r * 0.42, '#dffff6', (xx, yy, a) => a < Math.PI && !has(M, xx, yy) && dith(xx, yy, 0.7))
      }
      rock(X(10), sand + Math.round(10 * u), 4 * u, 11); rock(W - Math.round(14 * u), sand + Math.round(16 * u), 5 * u, 23); rock(X(30), sand + Math.round(24 * u), 2.5 * u, 37)
      // Reeds and cattails, away from the middle of the view.
      for (let k = 0; k < Math.max(4, Math.round(W / (26 * u))); k++) {
        const rx = hash(k * 9.1 + 2) * W
        if (Math.abs(rx - W / 2) < 32 * u) continue
        const ry = sand + Math.round((0.5 + hash(k * 4.4) * 2) * u)
        for (let i = 0; i < 5; i++) {
          const lean = (i - 2) * 0.9 * u + (hash(k * 7 + i) - 0.5) * u, h = (5 + hash(k * 3 + i) * 4) * u, bx = rx + i * 0.8 * u
          seg(bx, ry, bx + lean, ry - h, i % 2 ? '#5f8a3a' : '#3f6b2a')
          if (i === 1 || i === 3) stroke([[bx + lean * 0.8, ry - h * 0.82], [bx + lean * 0.9, ry - h * 0.62]], 0.6, '#7a4a22')
        }
      }

      if (title) {
        const rail = hz + Math.round(2.4 * u)
        const P = (x: number, dy: number): Pt => [X(x), hz + dy * u]
        /** An outlined plank with a lit edge and wood grain. */
        const plank = (x0: number, y0: number, w: number, h: number, fill: string, lit: string) => {
          rect(x0 - 1, y0 - 1, w + 2, h + 2, INK); rect(x0, y0, w, h, fill); rect(x0, y0, w > h ? w : 1, w > h ? 1 : h, lit)
          for (let k = 0; k < (w > h ? w : h); k += 5) if (noise(x0 + k, y0) > 0.4) { if (w > h) seg(x0 + k, y0 + Math.floor(h / 2), x0 + k + 2, y0 + Math.floor(h / 2), '#5a3618'); else seg(x0 + Math.floor(w / 2), y0 + k, x0 + Math.floor(w / 2), y0 + k + 2, '#5a3618') }
        }
        // Mine: rocky mouth, deepening dark, timber frame with braces.
        poly([P(5, 1.5), P(6, -21), P(10, -27), P(20, -29), P(30, -26), P(35, -20), P(36, 1.5)], '#8f3a28', '#3a1a1e')
        each(mask([P(7, 1), P(8, -20), P(11, -25), P(20, -27), P(29, -24), P(33, -19), P(34, 1)]), (x, y) => { if (dith(x, y, 0.5)) px(x, y, col('#a8442a')) })
        for (let k = 0; k < 10; k++) { const rx = 6 + hash(k * 4.3) * 28, ry = -1 - hash(k * 2.1) * 26; oval(X(rx), hz + ry * u, (0.7 + hash(k) * 0.7) * u, (0.5 + hash(k) * 0.5) * u, hash(k * 7) > 0.5 ? '#c4562e' : '#7e3226', '#3a1a1e') }
        each(mask([P(11, 1), P(11, -19), P(29, -19), P(29, 1)]), (x, y) => { const d = Math.abs(x - X(20)) / (9 * u); px(x, y, col(d > 0.7 && dith(x, y, 0.7) ? '#2a1a14' : d > 0.45 && dith(x, y, 0.5) ? '#1a0f0b' : '#0b0605')) })
        const pw = Math.round(2.6 * u), py0 = hz - Math.round(20 * u), ph = rail - py0
        plank(X(9), py0, pw, ph, '#8a5a2a', '#b07a40'); plank(X(28.4), py0, pw, ph, '#8a5a2a', '#b07a40')
        plank(X(7.5), hz - Math.round(23 * u), Math.round(25 * u), Math.round(3 * u), '#8a5a2a', '#b07a40')
        stroke([P(12, -18.5), P(15, -21.4)], 0.45 * u, '#7a4c22'); stroke([P(28, -18.5), P(25, -21.4)], 0.45 * u, '#7a4c22')
        stroke([P(31.5, -21.5), P(34.5, -21.5), P(34.5, -19.6)], 0.25 * u, '#5a5f64')
        // Rails: sleepers and two steel rails with a highlight.
        for (let x = X(12); x < X(112); x += Math.round(3 * u)) plank(x, rail + 1, Math.round(1.6 * u), 2, '#5e3a1a', '#7a4c22')
        for (const ry of [rail - 1, rail + 3]) { rect(X(12), ry, X(112) - X(12), 2, '#4a5157'); rect(X(12), ry, X(112) - X(12), 1, '#c9d0d4') }
        // Shovel stuck in the sand: D-grip, shaft, socket, pointed blade.
        {
          const b0: Pt = [X(43.5), rail + 2], t1: Pt = [X(42), rail - Math.round(20 * u)]
          stroke([b0, t1], 0.6, '#8a5a2a'); seg(b0[0] - 1, b0[1], t1[0] - 1, t1[1], '#b07a40')
          stroke([[t1[0] - 2, t1[1]], [t1[0] + 2, t1[1]]], 0.6, '#8a5a2a')
          stroke([[t1[0] - 2, t1[1]], [t1[0] - 1, t1[1] + 3]], 0.5, '#8a5a2a'); stroke([[t1[0] + 2, t1[1]], [t1[0] + 1, t1[1] + 3]], 0.5, '#8a5a2a')
          const bl = poly([[b0[0] - 4, b0[1] - 7], [b0[0] + 4, b0[1] - 7], [b0[0] + 4, b0[1] - 2], [b0[0], b0[1] + 2], [b0[0] - 4, b0[1] - 2]], '#8a9196')
          each(bl, (x, y) => { if (x < b0[0] - 1) px(x, y, col('#c9d0d4')) })
          stroke([[b0[0], b0[1] - 9], [b0[0], b0[1] - 6]], 1, '#5a5f64')
          oval(b0[0], b0[1] + 2, 6, 2, '#e0b46c', null)
        }
        // Pickaxe leaning on the cart: handle, collar, curved head with tapered points.
        {
          const b0: Pt = [X(78), rail + 1], t1: Pt = [X(81), rail - Math.round(19 * u)]
          const L = Math.hypot(t1[0] - b0[0], t1[1] - b0[1]), ux = (t1[0] - b0[0]) / L, uy = (t1[1] - b0[1]) / L, nx = -uy, ny = ux
          const head = (sg: number) => Array.from({ length: 9 }, (_, i): Pt => { const sv = sg * i / 8; return [t1[0] + nx * sv * 7.5 * u + ux * ((1 - sv * sv) * 1.4 - 0.4) * u, t1[1] + ny * sv * 7.5 * u + uy * ((1 - sv * sv) * 1.4 - 0.4) * u] })
          stroke([b0, [t1[0] + ux * u, t1[1] + uy * u]], 0.7, '#8a5a2a')
          seg(b0[0] - nx, b0[1] - ny, t1[0] - nx, t1[1] - ny, '#b07a40')
          for (const sg of [-1, 1]) brush(head(sg), 1.1 * u + 1, INK, 1.2)
          for (const sg of [-1, 1]) brush(head(sg), 1.1 * u, '#8a9196', 0.3)
          for (const sg of [-1, 1]) brush(head(sg).map(([a, b]): Pt => [a + ux * 0.5 * u, b + uy * 0.5 * u]), 0.45, '#d8dee2', 0.2)
          oval(t1[0], t1[1], 1.3 * u, 1.3 * u, '#5a5f64'); px(t1[0] - 1, t1[1] - 1, col('#a8afb4'))
        }
      }
      bg = nbg; sk = skyFlag; bgKey = key; tgt = buf
    }

    buf.set(bg)
    const pxS = (x: number, y: number, c: number) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && sk[y * W + x]) buf[y * W + x] = c }

    // ---- sky life --------------------------------------------------------------------------
    for (let k = 0; k < Math.round(W / 7); k++) {
      const tw2 = Math.sin(t * (1 + hash(k) * 2) + k)
      if (tw2 > -0.2) pxS(hash(k * 7.7) * W, hash(k * 3.3) * hz * 0.3, col(tw2 > 0.7 ? '#fff0de' : hash(k * 2) > 0.6 ? '#ffe3cc' : '#d8a0c0'))
    }
    const nClouds = Math.max(4, Math.round(4 * W / (130 * u)))
    for (let k = 0; k < nClouds; k++) {
      const cy = Y(12 + hash(k + 3) * 30); if (cy > hz - 18 * u) continue
      const span = W + 60 * u, sc = (0.75 + hash(k + 8) * 0.55) * u
      const cx = Math.floor(((hash(k + 1) * span + t * (1.2 + (k % 4) * 0.5) * u) % span) - 30 * u)
      for (const [dx, dy, r0] of [[0, 0, 5], [6, -3, 6.5], [13, -1, 5], [19, 1, 3.5], [-5, 1.5, 3.5]]) {
        const r = r0 * sc, bx = cx + dx * sc, by = cy + dy * sc
        for (let j = Math.floor(-r); j <= r; j++) {
          const yy = Math.round(by + j), rel = (yy - cy) / sc
          if (rel > 3) continue
          const w = Math.sqrt(Math.max(0, r * r - j * j))
          for (let i = Math.floor(-w); i <= w; i++) {
            const xx = Math.round(bx + i)
            pxS(xx, yy, col(rel < -3.4 ? '#fff6ea' : rel < -1.5 ? '#ffe9d4' : rel < 0.3 ? (dith(xx, yy, 0.5) ? '#ffd9c0' : '#ffe9d4') : rel < 2 ? '#f6b99a' : '#e8968a'))
          }
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      const span = W + 30
      const bx = Math.floor(((hash(k + 20) * span + t * (4 + k) * u * 0.6) % span) - 15), by = Y(18 + k * 7) + Math.round(Math.sin(t * 0.8 + k) * 2)
      if (by > hz - 6) continue
      const flap = Math.sin(t * 7 + k * 2), w = Math.round(2.4 * u)
      seg(bx - w, by - Math.round(flap * 2), bx - Math.round(w / 2), by - 1, '#4a2350'); seg(bx - Math.round(w / 2), by - 1, bx, by, '#4a2350')
      seg(bx, by, bx + Math.round(w / 2), by - 1, '#4a2350'); seg(bx + Math.round(w / 2), by - 1, bx + w, by - Math.round(flap * 2), '#4a2350')
    }

    // ---- river life ------------------------------------------------------------------------
    for (let y = hz + Math.round(7 * u); y < hz + 55 * u && y < H; y += 2) {
      const depth = (y - hz) / u, w = Math.max(2, (20 - depth / 2.6) * u)
      const x0 = Math.round(sunX - w / 2 + Math.sin(tw * 2 + y * 0.5) * 2 * u)
      for (let i = 0; i < w; i++) if (dith(x0 + i, y, 0.65 - depth / 100)) px(x0 + i, y, col(depth < 18 ? '#ffe08a' : '#ffd27a'))
    }
    const step = Math.max(3, Math.round(2 * u))
    for (let y = sand + 3; y < H; y += step) {
      const n = 1 + Math.floor(hash(y) * 3 * W / (130 * u))
      const c = col(y < hz + 25 * u ? '#9ff0e2' : y < hz + 60 * u ? '#7fe3d6' : '#3fb3b0')
      for (let k = 0; k < n; k++) {
        const sp = (0.5 + hash(y * 7 + k)) * (y % 2 ? 4 : -4) * u
        const L = Math.round((2 + hash(y + k * 13) * 5) * u)
        const x0 = Math.floor((((hash(y * 3 + k) * W + tw * sp) % W) + W) % W)
        for (let i = 0; i < L; i++) px((x0 + i) % W, y, c)
      }
    }
    for (let x = 0; x < W; x++) {
      const f = Math.sin(x / (1.6 * u) + tw * 2 + Math.sin(x / (7 * u)) * 3)
      if (f > 0.35) px(x, sand, col('#dffff6'))
      if (f > 0.8) px(x, sand + 1, col('#bff5ea'))
    }

    if (!title) {
      // Leaves drifting by.
      for (let k = 0; k < 2; k++) {
        const span = W + 10 * u, lx = Math.floor(((hash(k + 40) * span + tw * (1.5 + k) * u * 0.6) % span) - 5 * u), ly = sand + Math.round((22 + k * 46) * u) + Math.round(Math.sin(tw * 1.5 + k))
        const M = ellM(lx, ly, 2 * u, 0.85 * u, Math.sin(tw * 0.8 + k) * 0.3)
        fillM(M, col(k ? '#c97a0e' : '#5f8a3a')); lineM(M, col(INK)); seg(lx - 2 * u, ly, lx + 1.5 * u, ly, k ? '#9a5a08' : '#3f6b2a')
      }
      // Campfire: glow, curling smoke, layered flames.
      const fx = X(31), fb = hz + Math.round(2.4 * u)
      glow(fx, fb - 3 * u, 8 * u, '#ffbf7a', 0.45)
      for (let k = 0; k < 6; k++) {
        const ph = (t * 0.2 + k / 6) % 1, sx2 = fx + Math.sin(ph * 5 + t * 0.6) * 2.5 * u + ph * 6 * u, sy2 = fb - (5 + ph * 18) * u, r = (1 + ph * 2.8) * u
        for (let j = Math.floor(-r); j <= r; j++) for (let i = Math.floor(-r); i <= r; i++) { const x = Math.round(sx2) + i, y = Math.round(sy2) + j; if (i * i + j * j <= r * r && dith(x, y, (1 - ph) * 0.5)) px(x, y, col(ph < 0.35 ? '#c8b8b0' : '#e8c8c0')) }
      }
      const fl = 1 + Math.sin(t * 11) * 0.12 + Math.sin(t * 17) * 0.08
      const flame = (h: number, r: number, c: string, ph: number) => brush([[fx, fb], [fx + Math.sin(t * 7 + ph) * 0.6 * u, fb - h * 0.5], [fx + Math.sin(t * 9 + ph) * 0.9 * u, fb - h]], r, c, 0.4)
      flame(6 * u * fl, 2 * u, '#d8452a', 0); flame(4.6 * u * fl, 1.4 * u, '#f59a58', 1); flame(2.8 * u * fl, 0.8 * u, '#ffe08a', 2)
    }

    if (title) {
      // Lantern at the mine, and Nugs riding the cart of gold.
      const lx = X(34.5), ly = hz - Math.round(15.5 * u), flick = 0.9 + Math.sin(t * 11) * 0.06 + Math.sin(t * 5.3) * 0.04
      glow(lx, ly, 10 * u * flick, '#ffd27a', 0.5)
      seg(lx, hz - Math.round(19.6 * u), lx, ly - Math.round(3.6 * u), INK)
      ring(lx, ly - 3 * u, 1.2 * u, 0.9 * u, INK, (_x, y) => y <= ly - 3 * u)
      poly([[lx - 1.6 * u, ly - 2.4 * u], [lx + 1.6 * u, ly - 2.4 * u], [lx + 0.8 * u, ly - 3.3 * u], [lx - 0.8 * u, ly - 3.3 * u]], '#5a3a26')
      rect(lx - 1.3 * u, ly - 2.4 * u, 2.6 * u + 1, 3.3 * u, INK)
      rect(lx - 1.3 * u + 1, ly - 2.4 * u + 1, 2.6 * u - 1, 3.3 * u - 2, '#ffe9a8')
      oval(lx, ly - 0.6 * u, 0.6 * u * flick, 0.9 * u * flick, '#fff7d6', null); disc(lx, ly - 0.1 * u, 0.4 * u, '#f59a58')
      seg(lx, ly - 2.4 * u, lx, ly + 0.8 * u, '#3a2414')
      rect(lx - 1.7 * u, ly + 0.9 * u, 3.4 * u + 1, 0.9 * u, INK); rect(lx - 1.7 * u + 1, ly + 0.9 * u + 1, 3.4 * u - 1, 0.9 * u - 2, '#5a3a26')

      // Cart: sized for Nugs (32px). Heap, Nugs, then the cart body in front.
      const rail = hz + Math.round(2.4 * u), cx = X(59), cw = 50, chh = 18, wr = 7
      const cBottom = rail - wr + 2, cTop = cBottom - chh
      const heap = mask([[cx - 23, cTop + 2], [cx - 18, cTop - 5], [cx - 11, cTop - 8], [cx - 4, cTop - 9], [cx + 4, cTop - 10], [cx + 11, cTop - 8], [cx + 18, cTop - 6], [cx + 23, cTop + 2]])
      shade3(heap, cx - 6, cTop - 4, 14, '#ffe98a', '#f2b325', '#c97a0e')
      lineM(heap, col('#3a2008'))
      for (let k = 0; k < 9; k++) { const nx = cx - 20 + hash(k * 3.7) * 40, ny = cTop - 1 - hash(k * 5.3) * 6; if (has(heap, Math.round(nx), Math.round(ny))) { oval(nx, ny, 1.6, 1.2, '#f2b325', '#9a5a08'); px(nx - 1, ny - 1, col('#fff3c4')) } }
      nugs(cx, cTop + 6, calm * Math.sin(t * 1.6) * 2)
      const body = poly([[cx - cw / 2, cTop], [cx + cw / 2, cTop], [cx + cw / 2 - 5, cBottom], [cx - cw / 2 + 5, cBottom]], '#7a4c22')
      each(body, (x, y) => { const r = y - cTop; if (r % 5 === 4) px(x, y, col('#4a2e16')); else if (r % 5 === 0) px(x, y, col('#9a6a35')); else if (noise(x * 5, y) > 0.92) px(x, y, col('#6a4020')) })
      rect(cx - cw / 2 - 1, cTop - 2, cw + 2, 4, INK); rect(cx - cw / 2, cTop - 1, cw, 2, '#8a9196'); rect(cx - cw / 2, cTop - 1, cw, 1, '#d8dee2')
      for (const sx2 of [cx - 17, cx + 15]) { rect(sx2 - 1, cTop, 4, chh, INK); rect(sx2, cTop + 1, 2, chh - 2, '#8a9196'); seg(sx2, cTop + 1, sx2, cTop + chh - 2, '#c9d0d4'); for (const ry of [4, 9, 14]) px(sx2 + 1, cTop + ry, col('#fff3c4')) }
      for (const wx of [cx - 13, cx + 13]) {
        const wy = rail - wr + 1
        oval(wx, wy, wr, wr, '#4a5157'); oval(wx, wy, wr - 2, wr - 2, '#2a1a14', null)
        for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI; seg(wx - Math.cos(a) * (wr - 2), wy - Math.sin(a) * (wr - 2), wx + Math.cos(a) * (wr - 2), wy + Math.sin(a) * (wr - 2), '#8a5a2a') }
        oval(wx, wy, 1.6, 1.6, '#8a9196'); px(wx - 1, wy - 1, col('#d8dee2'))
        ring(wx, wy, wr - 1, wr - 1, '#8a9196', (_x, _y, a) => a > Math.PI * 1.05 && a < Math.PI * 1.6)
      }
      sparkle(cx - 16, cTop - 4, (t % 2.2) / 2.2)
      sparkle(cx + 17, cTop - 5, ((t + 1.1) % 2.6) / 2.6)
      ctx.putImageData(img, 0, 0)
      return
    }

    // ---- the pan -------------------------------------------------------------------------------
    // The pan floats in the river. Shaking = the pan rocks, water sloshes, ripples spread,
    // and drops and stones fly.
    const cx = X(65), cy = Y(166)
    const shaking = v === 'shake' && out !== 'fool' && !reducedMotion
    const sw = t * 8
    const tilt = shaking ? Math.sin(sw) * 0.08 : 0
    const pcx = cx + (shaking ? Math.round(Math.sin(sw) * 2) : 0)
    const pcy = cy - (shaking ? Math.round((1 - Math.cos(sw * 2)) * 1.2) : Math.round(calm * Math.sin(t * 1.6) * 1))
    const slosh = shaking ? -Math.sin(sw - 0.8) * 6 * u : Math.sin(tw * 1.1) * u
    const cs = Math.cos(tilt), sn = Math.sin(tilt)
    const rp = (dx: number, dy: number): Pt => [pcx + dx * cs - dy * sn, pcy + dx * sn + dy * cs]
    const localY = (x: number, y: number) => -(x - pcx) * sn + (y - pcy) * cs
    const RX = Math.round(46 * u), RY = Math.round(19 * u)

    for (let k = 0; k < 3; k++) {
      const ph = ((shaking ? tw * 0.7 : tw * 0.3) + k / 3) % 1, rx = RX + 6 + ph * 32 * u
      ring(cx, cy + Math.round(8 * u), rx, rx * 0.36, ph < 0.5 ? '#9ff0e2' : '#5fd0c4', (x, y, a) => dith(x, y, (1 - ph) * 0.95) && Math.sin(a * 22 + k) > -0.3)
    }
    each(ellM(cx, cy + Math.round(11 * u), RX + 8, RY - 3), (x, y) => { if (dith(x, y, 0.5)) px(x, y, col('#08343e')) })

    // Pan: outer wall, rim with a highlight, basin with riffles, a pool of water.
    oval(pcx, pcy + Math.round(4 * u), RX, RY, '#3e454b', INK, tilt)
    const rimM = ellM(pcx, pcy, RX, RY, tilt)
    each(rimM, (x, y) => { const ly = localY(x, y) / RY; px(x, y, col(ly < -0.7 ? '#a8b0b6' : ly < -0.5 ? '#8a9298' : ly > 0.6 && dith(x, y, 0.5) ? '#5a6268' : '#6b737a')) })
    lineM(rimM, col(INK))
    const BX = RX - Math.round(6 * u), BY = RY - Math.round(3.5 * u)
    const basin = ellM(pcx, pcy - Math.round(u), BX, BY, tilt)
    each(basin, (x, y) => { const ly = localY(x, y) / BY; px(x, y, col(ly < -0.45 ? '#c2c9cd' : ly < -0.1 ? (dith(x, y, 0.5) ? '#b0b8bd' : '#c2c9cd') : ly < 0.3 ? '#a6aeb4' : ly < 0.65 ? (dith(x, y, 0.5) ? '#949da3' : '#a6aeb4') : '#848d93')) })
    lineM(basin, col('#4a5157'), (x, y) => localY(x, y) > BY * 0.3)
    lineM(basin, col('#eef2f4'), (x, y) => localY(x, y) < -BY * 0.5)
    for (const k of [0.84, 0.7]) {
      lineM(ellM(pcx, pcy - Math.round(u), BX * k, BY * k, tilt), col('#7a838a'), (x, y) => localY(x, y) > 2 && has(basin, x, y))
      lineM(ellM(pcx, pcy - Math.round(u) + 1, BX * k, BY * k, tilt), col('#d8dee2'), (x, y) => localY(x, y) > 3 && has(basin, x, y))
    }
    const pool = ellM(pcx + slosh * cs, pcy + Math.round(u) + slosh * sn, Math.round(29 * u), Math.round(9.5 * u), tilt)
    each(pool, (x, y) => { if (has(basin, x, y)) px(x, y, col(localY(x, y) > 4 * u && dith(x, y, 0.6) ? '#2f9f9c' : dith(x, y, 0.5) ? '#3fb3b0' : '#5fc8c0')) })
    lineM(pool, col('#bff5ea'), (x, y) => has(basin, x, y) && y < pcy - 1 + slosh * sn)
    for (let k = 0; k < 3; k++) { const [gx, gy] = rp((-14 + k * 13) * u + slosh * 0.6, (-1 + (k % 2) * 4) * u); const ph = (t * 0.8 + k * 0.33) % 1; if (ph < 0.5) seg(gx - Math.sin(ph * Math.PI) * 3, gy, gx + Math.sin(ph * Math.PI) * 3, gy, '#dffff6') }

    // Gravel in the pan.
    const pebble = (x: number, y: number, s: number, seed: number) => {
      const r = rng(seed), n = 7 + Math.floor(r() * 3), P: Pt[] = []
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + r() * 0.5, q = s * (0.75 + r() * 0.3); P.push([x + Math.cos(a) * q * 1.2, y + Math.sin(a) * q * 0.8]) }
      const M = mask(P)
      shade3(M, x, y, s, '#b4a88f', '#857a6a', '#5e554a')
      lineM(M, col('#2a2420'))
    }
    const gravel = v === 'pan' ? [[-26, -4, 2.6, 1], [-15, 5, 3, 2], [16, -6, 2.6, 3], [24, 3, 2.6, 4], [31, -3, 2.2, 5], [-32, 2, 2.2, 6], [10, 6, 2.3, 7], [-22, -8, 1.8, 8], [27, -9, 1.8, 9]] : [[-26, -2, 2.6, 1], [24, 2, 2.6, 4], [-16, 5, 2.3, 2], [30, -5, 2.2, 5]]
    for (const [gx, gy, gs, seed] of gravel) { const j = shaking ? Math.round(Math.sin(sw * 1.3 + seed) * 1.5) : 0; const [x, y] = rp(gx * u + j, gy * u - Math.abs(j)); pebble(x, y, gs * u, seed * 17) }

    if (shaking) {
      for (let k = 0; k < 8; k++) {
        const ph = (t * 0.8 + k / 8) % 1, dir = k % 2 ? 1 : -1
        const x = cx + dir * (RX - 8 + ph * 34 * u), y = cy - (4 + Math.sin(ph * Math.PI) * 32 - ph * ph * 20) * u
        if (k % 3 === 0) pebble(x, y, (1.6 + (k % 2) * 0.6) * u, k * 17 + 3)
        else { disc(x, y, 1.2 * (1 - ph * 0.4), '#bff5ea'); px(x - 1, y - 1, col('#ffffff')) }
      }
      for (const side of [-1, 1]) {
        const lift = Math.max(0, Math.sin(sw) * side)
        if (lift < 0.3) continue
        const [rx, ry] = rp(side * (RX - 3), 0)
        for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 1.1, len = (2 + lift * 8) * u * 0.8; seg(rx, ry, rx + side * Math.cos(a) * len * 0.8, ry - Math.abs(Math.sin(a + 0.9)) * len, i % 2 ? '#dffff6' : '#9ff0e2') }
      }
    }

    // ---- Nugs and the outcome ----------------------------------------------------------------
    const [nbx, nby] = rp(0, Math.round(2.5 * u))
    if (v === 'result' && out === 'gold') {
      const hop = Math.round(calm * Math.pow(Math.abs(Math.sin(t * 2.6)), 1.5) * 8)
      glow(nbx, nby - 16 - hop, 30, '#ffd27a', 0.5)
      nugs(nbx, nby - hop, calm * Math.sin(t * 2.6) * 2.5)
      for (let i = 0; i < 6; i++) { const a = t * 1.2 + i / 6 * Math.PI * 2; sparkle(nbx + Math.cos(a) * 30, nby - 16 - hop + Math.sin(a) * 20, ((t * 1.3 + i * 0.37) % 1.2) / 1.2) }
      if (!reducedMotion) {
        for (let i = 0; i < Math.round(W / 6); i++) {
          const x = hash(i + 1) * (W - 4), spd = (22 + hash(i + 5) * 22) * u
          const y = ((t * spd + hash(i + 9) * H) % (H + 12)) - 6
          const spin = Math.cos(t * 6 + i), w = Math.max(0.5, Math.abs(spin) * 2.6)
          oval(x, y, w, 2.6, spin > 0 ? '#f2b325' : '#c97a0e', '#3a2008')
          if (spin > 0.4) px(x - 1, y - 1, col('#fff3c4'))
        }
      }
    } else if (out === 'fool') {
      nugs(nbx, nby, calm * Math.sin(t * 0.9) * 1.5)
      // A small rain cloud over Nugs.
      const ccx = nbx + 20 + Math.round(Math.sin(t * 0.8) * 2), ccy = nby - 50
      for (const [dx, dy, r] of [[-8, 2, 7], [8, 2, 7], [0, -2, 9]]) oval(ccx + dx, ccy + dy, r, r * 0.75, '#9a9aa8', '#4a4a5a')
      rect(ccx - 14, ccy + 4, 29, 3, '#7a7a8a')
      for (let i = 0; i < 7; i++) { const fall = Math.floor(((t * 1.6 + i / 7) % 1) * 16); seg(ccx - 12 + i * 4, ccy + 9 + fall, ccx - 13 + i * 4, ccy + 12 + fall, '#9ff0e2') }
    } else if (shaking) {
      nugs(nbx, nby - Math.round(Math.abs(Math.sin(sw)) * 2), tilt * 30 + Math.sin(sw * 0.5) * 1.2)
    } else {
      nugs(nbx, nby, calm * Math.sin(t * 1.4) * 2)
    }
    ctx.putImageData(img, 0, 0)
  }

  return { draw }
}

export type SceneRenderer = ReturnType<typeof createSceneRenderer>
