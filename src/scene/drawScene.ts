// Scene renderer: a gold-rush canyon river at sunset, with Nugs the prospector nugget.
//
// Pixel art on one grid: the buffer is a low, fixed art resolution (about 210–260 pixels
// tall) and Nugs is drawn 1:1, so every prop, the pan and Nugs share the same pixel scale.
// Props are hand-made sprites (sprites.ts) in Nugs' style; big shapes (sky, mesas, canyon,
// river, pan) are drawn on the same grid. Shading uses per-pixel random dithering.
// Layout uses 130×281 design units mapped with a uniform scale `u` (about 0.75 px/unit).
import { NUGS_PALETTE, NUGS_SPRITE } from './nugs'
import * as SP from './sprites'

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
const LEAVES: readonly SP.Sprite[] = [['.GG.', 'GggG', '.GG.'], ['.DD.', 'DMMD', '.DD.']]
const LEAF_PALETTE = { D: '#9a5a08', M: '#c97a0e', G: '#4f7f42', g: '#7aa85a' }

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
    /** A sprite with its top-left at (x, y); `sway` shears rows (the top moves most). */
    const spr = (rows: SP.Sprite, x: number, y: number, palette: Readonly<Record<string, string>> = SP.PROP_PALETTE, sway = 0) => {
      const x0 = Math.round(x), y0 = Math.round(y), n = rows.length
      for (let j = 0; j < n; j++) {
        const row = rows[j], dx = Math.round(sway * (n - 1 - j) / Math.max(1, n - 1))
        for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch !== '.') px(x0 + i + dx, y0 + j, col(palette[ch])) }
      }
    }
    /** A sprite anchored at its bottom center. */
    const sprAt = (rows: SP.Sprite, cx: number, bottom: number, palette: Readonly<Record<string, string>> = SP.PROP_PALETTE, sway = 0) =>
      spr(rows, Math.round(cx) - Math.floor(rows[0].length / 2), Math.round(bottom) - rows.length + 1, palette, sway)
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
    const poly = (P: Pt[], c: string, o?: string) => { const M = mask(P); fillM(M, col(c)); if (o) lineM(M, col(o)); return M }
    const blob = (cx: number, cy: number, rx: number, ry: number, c: string, o?: string) => { const M = ellM(cx, cy, rx, ry); fillM(M, col(c)); if (o) lineM(M, col(o)); return M }
    /** Dashed or faded ellipse outline, one pixel wide. */
    const ring = (cx: number, cy: number, rx: number, ry: number, c: string, keep?: (x: number, y: number, a: number) => boolean) => {
      const cc = col(c), n = Math.ceil(Math.PI * 2 * Math.max(rx, ry) * 1.5)
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry); if (!keep || keep(x, y, a)) px(x, y, cc) }
    }
    /** Randomly dithered glow that fades toward its edge. */
    const glow = (cx: number, cy: number, r: number, c: string, strength = 0.6) => {
      const cc = col(c), R = Math.ceil(r)
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j) / r, x = Math.round(cx) + i, y = Math.round(cy) + j; if (d < 1 && dith(x, y, (1 - d) * strength)) px(x, y, cc) }
    }
    /** A twinkle: a small cross that grows, then shrinks. */
    const sparkle = (x: number, y: number, ph: number) => {
      if (ph > 0.18) return
      const a = ph < 0.06 || ph > 0.12 ? 1 : 2
      x = Math.round(x); y = Math.round(y)
      px(x, y, col('#ffffff'))
      for (let i = 1; i <= a; i++) { const c = col(i === 1 ? '#fff7d6' : '#ffe9a8'); px(x - i, y, c); px(x + i, y, c); px(x, y - i, c); px(x, y + i, c) }
    }
    /** Nugs (the 16×16 sprite in nugs.ts), bottom center at (bx, by); `sway` wobbles the top. */
    const nugs = (bx: number, by: number, sway: number) => sprAt(NUGS_SPRITE, bx, by, NUGS_PALETTE, sway)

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
      // Sun: disc, warm ring, dithered halo, three cloud bands across its lower half.
      const sr = Math.max(5, Math.round(9 * u))
      for (let y = sunY - sr * 3; y <= sunY + sr * 3 && y < hz; y++) for (let x = sunX - sr * 3; x <= sunX + sr * 3; x++) {
        const d = Math.hypot(x + 0.5 - sunX, y + 0.5 - sunY) / sr
        if (d < 1) px(x, y, col(d < 0.65 && y < sunY ? '#fffbe6' : '#fff3c4'))
        else if (d < 1.3) px(x, y, col('#ffe08a'))
        else if (d < 2 && dith(x, y, 0.55 - (d - 1.3) * 0.7)) px(x, y, col('#ffd27a'))
        else if (d < 3 && dith(x, y, 0.2 - (d - 2) * 0.2)) px(x, y, col('#ffbf7a'))
      }
      for (const dy of [0.35, 0.62, 0.86]) rect(sunX - sr - 1, sunY + Math.round(dy * sr), sr * 2 + 3, 1, '#f59a58')

      // Mesas: three flat-shaded layers tiled across the width, lit along their tops.
      const tile = 130 * u
      const at = (bx: number, pts: Pt[]): Pt[] => pts.map((p) => [bx + p[0] * u, hz + p[1] * u])
      for (let k = Math.floor(-ox / tile) - 1; ox + k * tile < W; k++) {
        const bx = ox + k * tile
        each(mask(at(bx, [[0, 0], [0, -16], [10, -17], [13, -24], [27, -24], [30, -15], [52, -14], [55, -28], [70, -28], [73, -14], [104, -13], [107, -21], [120, -21], [123, -16], [130, -16], [130, 0]])), (x, y) => { px(x, y, col(dith(x, y, 0.5) ? '#e7998e' : '#d98493')); skyFlag[y * W + x] = 0 })
        const mid = mask(at(bx, [[0, 0], [0, -10], [14, -11], [18, -19], [34, -19], [38, -9], [60, -8], [64, -23], [84, -23], [88, -8], [130, -9], [130, 0]]))
        each(mid, (x, y) => { px(x, y, col(has(mid, x, y - 1) ? '#c86c86' : '#e8a0a6')); skyFlag[y * W + x] = 0 })
        for (const [b, c2] of [[34, -19], [84, -23]]) each(mask(at(bx, [[b - 4, c2], [b, c2], [b + 4, -8], [b - 1, -8]])), (x, y) => { if (has(mid, x, y - 1)) px(x, y, col('#a8557a')) })
        const near = mask(at(bx, [[0, 0], [0, -4], [22, -5], [26, -14], [44, -14], [47, -4], [96, -4], [100, -16], [118, -16], [121, -5], [130, -5], [130, 0]]))
        each(near, (x, y) => { px(x, y, col(has(near, x, y - 1) ? (dith(x, y, 0.12) ? '#a8557a' : '#8f4166') : '#b85f80')); skyFlag[y * W + x] = 0 })
        for (const [a, b] of [[40, 44], [114, 118]]) each(mask(at(bx, [[a, -14], [b, -14], [b + 3, -4], [a + 3, -4]])), (x, y) => { if (has(near, x, y) && has(near, x, y - 1)) px(x, y, col('#6e2f50')) })
      }

      // Canyon walls pinned to the screen edges: strata, lit faces, shadowed clefts, outline.
      const s = title ? 1 : 0.55
      const cliff = (x0: number, pts: Pt[], lit: Pt[][], dark: Pt[][]) => {
        const map = (T: Pt[]) => T.map((p): Pt => [x0 + p[0] * u, hz + p[1] * s * u])
        const M = mask(map(pts))
        each(M, (x, y) => {
          const b = (hz + 1000 - y) % 7
          let c = b === 0 ? '#a8442a' : b === 3 && dith(x, y, 0.5) ? '#d9763f' : '#c4562e'
          if (noise(x * 3, y * 5) > 0.95) c = '#8f3a28'
          px(x, y, col(c)); skyFlag[y * W + x] = 0
        })
        lit.forEach((T) => each(mask(map(T)), (x, y) => { if (has(M, x, y)) px(x, y, col(dith(x, y, 0.85) ? '#e8955a' : '#d9763f')) }))
        dark.forEach((T) => each(mask(map(T)), (x, y) => { if (has(M, x, y)) px(x, y, col(dith(x, y, 0.75) ? '#7e3226' : '#a8442a')) }))
        lineM(M, col('#3a1a1e'))
      }
      cliff(0, [[-2, 4], [-2, -92], [8, -96], [14, -88], [20, -90], [26, -70], [24, -58], [30, -44], [28, -30], [34, -14], [38, 4]],
        [[[8, -96], [14, -88], [11, -74]], [[20, -90], [26, -70], [21, -72]], [[24, -58], [30, -44], [25, -46]], [[28, -30], [34, -14], [29, -16]]],
        [[[-2, -70], [10, -60], [-2, -40]], [[-2, -22], [12, -10], [-2, 2]], [[14, -52], [20, -40], [12, -36]]])
      cliff(W - 130 * u, [[132, 4], [132, -74], [123, -78], [117, -68], [111, -66], [107, -48], [109, -34], [103, -18], [100, 4]],
        [[[132, -74], [123, -78], [126, -60]], [[132, -40], [122, -30], [132, -20]]],
        [[[117, -68], [111, -66], [114, -54]], [[107, -48], [109, -34], [112, -44]], [[118, -26], [124, -14], [116, -10]]])

      // Sandbank: two tones, a wet lower edge and scattered pebbles.
      for (let y = hz; y < sand; y++) for (let x = 0; x < W; x++) {
        let c = y >= sand - 2 ? (dith(x, y, 0.6) ? '#a8824a' : '#c99a55') : dith(x, y, (y - hz) / (sand - hz) * 0.6) ? '#c99a55' : '#e0b46c'
        const h = noise(x * 7, y * 11)
        if (h > 0.96) c = '#8a6a3a'; else if (h > 0.93) c = '#f0cf8c'
        px(x, y, col(c))
      }
      // Dry grass.
      for (let k = 0; k < Math.round(W / 5); k++) {
        if (hash(k * 1.3) < 0.6) continue
        const gx = Math.round(hash(k * 3.1) * W), gy = hz + 1 + Math.round(hash(k * 5.7) * 2)
        px(gx, gy - 1, col('#8a7a3a')); px(gx - 1, gy - 2, col('#b59a4a')); px(gx + 1, gy - 2, col('#b59a4a')); px(gx, gy - 3, col('#b59a4a'))
      }

      // Plants and camp on the bank.
      if (title) {
        sprAt(SP.CACTUS, X(96), hz + 2); sprAt(SP.BARREL_CACTUS, X(87), hz + 2)
      } else {
        sprAt(SP.TENT, X(20), hz + 2)
        sprAt(SP.LOGS, X(31), hz + 3)
        sprAt(SP.BARREL_CACTUS, X(48), hz + 2)
        sprAt(SP.CACTUS, W - Math.round(28 * u), hz + 2)
      }

      // River: deep gradient and a soft reflection of everything that isn't sky.
      const RV = RIVER.map(col)
      for (let y = sand; y < H; y++) { const p = (y - sand) / (H - sand) * (RV.length - 1), i = Math.min(RV.length - 2, Math.max(0, Math.floor(p))), f = p - i; for (let x = 0; x < W; x++) nbg[y * W + x] = dith(x, y, f) ? RV[i + 1] : RV[i] }
      const reflH = Math.min(Math.round(22 * u), H - sand)
      for (let y = sand; y < sand + reflH; y++) {
        const d = y - sand, srcY = sand - 1 - Math.floor(d * 1.6), wob = Math.round(Math.sin(d * 1.7))
        if (srcY < 0) continue
        for (let x = 0; x < W; x++) {
          const sx2 = Math.min(W - 1, Math.max(0, x + wob))
          if (skyFlag[srcY * W + sx2] || !dith(x, y, (1 - d / reflH) * 0.85)) continue
          nbg[y * W + x] = mix(nbg[y * W + x], nbg[srcY * W + sx2], 0.4)
        }
      }
      // Rocks with a foam collar, and reeds at the water's edge away from the middle.
      const rock = (sprite: SP.Sprite, x: number, y: number) => {
        sprAt(sprite, x, y)
        const w = sprite[0].length, left = x - Math.floor(w / 2)
        for (let i = -1; i <= w; i++) if (dith(left + i, y + 1, 0.7)) px(left + i, y + 1, col('#dffff6'))
      }
      rock(SP.ROCK, X(10), sand + Math.round(10 * u)); rock(SP.ROCK, W - Math.round(14 * u), sand + Math.round(16 * u)); rock(SP.STONE, X(30), sand + Math.round(24 * u))
      for (let k = 0; k < Math.max(4, Math.round(W / 28)); k++) {
        const rx = Math.round(hash(k * 9.1 + 2) * W)
        if (Math.abs(rx - W / 2) < 30 * u) continue
        sprAt(SP.REEDS, rx, sand + 1 + Math.round(hash(k * 4.4) * 2))
      }

      if (title) {
        const rail = hz + Math.round(2 * u)
        // Mine: rocky mouth, deepening dark, timber posts and lintel.
        const mx0 = X(8), mx1 = X(31), mtop = hz - Math.round(22 * u)
        poly([[mx0 - 3, rail + 1], [mx0 - 2, mtop - 1], [mx0 + 2, mtop - 5], [(mx0 + mx1) / 2, mtop - 7], [mx1 - 1, mtop - 5], [mx1 + 3, mtop], [mx1 + 4, rail + 1]], '#8f3a28', '#3a1a1e')
        for (let y = mtop + 2; y <= rail; y++) for (let x = mx0 + 2; x < mx1 - 1; x++) { const d = Math.abs(x - (mx0 + mx1) / 2) / ((mx1 - mx0) / 2); px(x, y, col(d > 0.75 && dith(x, y, 0.7) ? '#2a1a14' : d > 0.5 && dith(x, y, 0.5) ? '#1a0f0b' : '#0b0605')) }
        for (const p0 of [mx0, mx1 - 3]) { rect(p0 - 1, mtop + 1, 5, rail - mtop + 1, INK); rect(p0, mtop + 2, 3, rail - mtop - 1, '#8a5a2a'); rect(p0, mtop + 2, 1, rail - mtop - 1, '#b07a40') }
        rect(mx0 - 2, mtop - 2, mx1 - mx0 + 5, 5, INK); rect(mx0 - 1, mtop - 1, mx1 - mx0 + 3, 3, '#8a5a2a'); rect(mx0 - 1, mtop - 1, mx1 - mx0 + 3, 1, '#b07a40')
        // Rails and sleepers.
        for (let x = X(12); x < X(112); x += 3) { rect(x - 1, rail, 3, 2, INK); px(x, rail, col('#8a5a2a')) }
        rect(X(12), rail - 1, X(112) - X(12), 1, '#c9d0d4'); rect(X(12), rail + 2, X(112) - X(12), 1, '#8a9196')
        // Tools and the lantern.
        sprAt(SP.SHOVEL, X(43), rail + 1)
        sprAt(SP.PICKAXE, X(76), rail)
        seg(mx1 + 4, mtop + 1, mx1 + 4, mtop + 2, INK)
        sprAt(SP.LANTERN, mx1 + 4, mtop + 10)
      }
      bg = nbg; sk = skyFlag; bgKey = key; tgt = buf
    }

    buf.set(bg)
    const pxS = (x: number, y: number, c: number) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && sk[y * W + x]) buf[y * W + x] = c }

    // ---- sky life --------------------------------------------------------------------------
    for (let k = 0; k < Math.round(W / 6); k++) if (Math.sin(t * (1 + hash(k) * 2) + k) > -0.2) pxS(hash(k * 7.7) * W, hash(k * 3.3) * hz * 0.3, col(hash(k * 2) > 0.7 ? '#ffe3cc' : '#d8a0c0'))
    const nClouds = Math.max(4, Math.round(4 * W / (130 * u)))
    for (let k = 0; k < nClouds; k++) {
      const cy = Y(12 + hash(k + 3) * 30); if (cy > hz - 18 * u) continue
      const span = W + 50, sc = (0.75 + hash(k + 8) * 0.55) * u
      const cx = Math.floor(((hash(k + 1) * span + t * (1 + (k % 4) * 0.4)) % span) - 25)
      for (const [dx, dy, r0] of [[0, 0, 5], [6, -3, 6.5], [13, -1, 5], [19, 1, 3.5], [-5, 1.5, 3.5]]) {
        const r = r0 * sc, bx = cx + dx * sc, by = cy + dy * sc
        for (let j = Math.floor(-r); j <= r; j++) {
          const yy = Math.round(by + j), rel = (yy - cy) / sc
          if (rel > 3) continue
          const w = Math.sqrt(Math.max(0, r * r - j * j))
          const c = col(rel < -3 ? '#fff0de' : rel < 0 ? '#ffd9c0' : rel < 2 ? '#f6b99a' : '#e8968a')
          for (let i = Math.floor(-w); i <= w; i++) pxS(Math.round(bx + i), yy, c)
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      const span = W + 20
      const bx = Math.floor(((hash(k + 20) * span + t * (3 + k)) % span) - 10), by = Y(18 + k * 7) + Math.round(Math.sin(t * 0.8 + k))
      if (by < hz - 4) spr(SP.BIRD[Math.floor(t * 4 + k) % 2], bx, by, { O: '#4a2350' })
    }

    // ---- river life ------------------------------------------------------------------------
    for (let y = hz + Math.round(7 * u); y < hz + 55 * u && y < H; y += 2) {
      const depth = (y - hz) / u, w = Math.max(2, (20 - depth / 2.6) * u)
      const x0 = Math.round(sunX - w / 2 + Math.sin(tw * 2 + y * 0.9) * 2)
      for (let i = 0; i < w; i++) if (dith(x0 + i, y, 0.65 - depth / 100)) px(x0 + i, y, col(depth < 18 ? '#ffe08a' : '#ffd27a'))
    }
    for (let y = sand + 2; y < H; y += 3) {
      const n = 1 + Math.floor(hash(y) * 3 * W / (130 * u))
      const c = col(y < hz + 25 * u ? '#9ff0e2' : y < hz + 60 * u ? '#7fe3d6' : '#3fb3b0')
      for (let k = 0; k < n; k++) {
        const sp = (0.5 + hash(y * 7 + k)) * (y % 2 ? 4 : -4)
        const L = 2 + Math.floor(hash(y + k * 13) * 4)
        const x0 = Math.floor((((hash(y * 3 + k) * W + tw * sp) % W) + W) % W)
        for (let i = 0; i < L; i++) px((x0 + i) % W, y, c)
      }
    }
    for (let x = 0; x < W; x++) if (Math.sin(x / 2.2 + tw * 2 + Math.sin(x / 9) * 3) > 0.4) px(x, sand, col('#dffff6'))

    if (!title) {
      // Drifting leaves, the campfire and its smoke.
      for (let k = 0; k < 2; k++) {
        const span = W + 10, lx = Math.floor(((hash(k + 40) * span + tw * (1.5 + k)) % span) - 5), ly = sand + Math.round((22 + k * 46) * u)
        spr(LEAVES[k], lx, ly, LEAF_PALETTE)
      }
      const fx = X(31), fb = hz + 3
      glow(fx, fb - 4, 7, '#ffbf7a', 0.45)
      for (let k = 0; k < 5; k++) {
        const ph = (t * 0.2 + k / 5) % 1, sx2 = fx + Math.sin(ph * 5 + t * 0.6) * 2 + ph * 6, sy2 = fb - 7 - ph * 18, r = 1 + ph * 2.5
        for (let j = Math.floor(-r); j <= r; j++) for (let i = Math.floor(-r); i <= r; i++) { const x = Math.round(sx2) + i, y = Math.round(sy2) + j; if (i * i + j * j <= r * r && dith(x, y, (1 - ph) * 0.5)) px(x, y, col(ph < 0.35 ? '#c8b8b0' : '#e8c8c0')) }
      }
      sprAt(SP.FLAMES[Math.floor(t * 8) % 3], fx, fb - 2)
    }

    if (title) {
      // Lantern glow, and Nugs riding the cart's load.
      const mx1 = X(31), mtop = hz - Math.round(22 * u)
      glow(mx1 + 4, mtop + 7, 8 + Math.sin(t * 9) * 0.8, '#ffd27a', 0.45)
      const rail = hz + Math.round(2 * u), cx = X(59), cartTop = rail - 11
      spr(SP.HEAP, cx - 11, cartTop - 4)
      nugs(cx, cartTop + 2, calm * Math.sin(t * 1.6) * 1.2)
      spr(SP.CART, cx - 12, cartTop)
      for (const wx of [cx - 7, cx + 6]) sprAt(SP.WHEEL, wx, rail + 1)
      sparkle(cx - 9, cartTop - 2, (t % 2.2) / 2.2)
      sparkle(cx + 9, cartTop - 3, ((t + 1.1) % 2.6) / 2.6)
      ctx.putImageData(img, 0, 0)
      return
    }

    // ---- the pan -------------------------------------------------------------------------------
    // The pan floats in the river. Shaking = the pan rocks, water sloshes, ripples spread,
    // and drops and stones fly.
    const cx = X(65), cy = Y(166)
    const shaking = v === 'shake' && out !== 'fool' && !reducedMotion
    const sw = t * 8
    const tilt = shaking ? Math.sin(sw) * 0.09 : 0
    const pcx = cx + (shaking ? Math.round(Math.sin(sw) * 1.5) : 0)
    const pcy = cy - (shaking ? Math.round(1 - Math.cos(sw * 2)) : Math.round(calm * Math.sin(t * 1.6) * 0.6))
    const slosh = shaking ? -Math.sin(sw - 0.8) * 6 * u : Math.sin(tw * 1.1) * u
    const cs = Math.cos(tilt), sn = Math.sin(tilt)
    const rp = (dx: number, dy: number): Pt => [pcx + dx * cs - dy * sn, pcy + dx * sn + dy * cs]
    const localY = (x: number, y: number) => -(x - pcx) * sn + (y - pcy) * cs
    const RX = Math.round(46 * u), RY = Math.round(19 * u)

    for (let k = 0; k < 3; k++) {
      const ph = ((shaking ? tw * 0.7 : tw * 0.3) + k / 3) % 1, rx = RX + 4 + ph * 30 * u
      ring(cx, cy + Math.round(8 * u), rx, rx * 0.36, ph < 0.5 ? '#9ff0e2' : '#5fd0c4', (x, y, a) => dith(x, y, (1 - ph) * 0.95) && Math.sin(a * 18 + k) > -0.3)
    }
    each(ellM(cx, cy + Math.round(10 * u), RX + 5, RY - 2), (x, y) => { if (dith(x, y, 0.5)) px(x, y, col('#08343e')) })

    // Pan: outer wall, rim with a highlight, basin with two riffles, a pool of water.
    blob(pcx, pcy + 3, RX, RY, '#3e454b', INK)
    const rimM = ellM(pcx, pcy, RX, RY, tilt)
    each(rimM, (x, y) => px(x, y, col(localY(x, y) < -RY * 0.55 ? '#8a9298' : '#6b737a')))
    lineM(rimM, col(INK))
    const BX = RX - Math.max(3, Math.round(6 * u)), BY = RY - Math.max(2, Math.round(3.5 * u))
    const basin = ellM(pcx, pcy - 1, BX, BY, tilt)
    each(basin, (x, y) => { const ly = localY(x, y) / BY; px(x, y, col(ly < -0.4 ? '#b8c0c5' : ly < 0.2 ? (dith(x, y, 0.5) ? '#a6aeb4' : '#b8c0c5') : ly < 0.6 ? '#9ea7ad' : '#848d93')) })
    lineM(basin, col('#4a5157'), (x, y) => localY(x, y) > BY * 0.4)
    lineM(basin, col('#e8edf0'), (x, y) => localY(x, y) < -BY * 0.5)
    for (const k of [0.82, 0.66]) lineM(ellM(pcx, pcy - 1, BX * k, BY * k, tilt), col('#7a838a'), (x, y) => localY(x, y) > 2 && has(basin, x, y))
    const pool = ellM(pcx + slosh * cs, pcy + 1 + slosh * sn, Math.round(29 * u), Math.round(9.5 * u), tilt)
    each(pool, (x, y) => { if (has(basin, x, y)) px(x, y, col(dith(x, y, 0.5) ? '#3fb3b0' : '#5fc8c0')) })
    lineM(pool, col('#bff5ea'), (x, y) => has(basin, x, y) && y < pcy - 1 + slosh * sn)

    const gravel = v === 'pan' ? [[-26, -4], [-15, 5], [16, -6], [24, 3], [31, -3], [-32, 2], [10, 6], [-22, -8], [27, -9]] : [[-26, -2], [24, 2], [-16, 5], [30, -5]]
    gravel.forEach(([gx, gy], k) => { const j = shaking ? Math.round(Math.sin(sw * 1.3 + k)) : 0; const [x, y] = rp(gx * u + j, gy * u - Math.abs(j)); sprAt(SP.PEBBLE, x, y + 1) })

    if (shaking) {
      for (let k = 0; k < 8; k++) {
        const ph = (t * 0.8 + k / 8) % 1, dir = k % 2 ? 1 : -1
        const x = cx + dir * (RX - 6 + ph * 32 * u), y = cy - (4 + Math.sin(ph * Math.PI) * 30 - ph * ph * 18) * u
        if (k % 3 === 0) sprAt(SP.PEBBLE, x, y)
        else { px(x, y, col('#bff5ea')); px(x + 1, y, col('#dffff6')); px(x, y + 1, col('#9ff0e2')) }
      }
      for (const side of [-1, 1]) {
        const lift = Math.max(0, Math.sin(sw) * side)
        if (lift < 0.3) continue
        const [rx, ry] = rp(side * (RX - 2), 0)
        for (let i = 0; i < 4; i++) { const a = (i / 3 - 0.5) * 1.1, len = 2 + lift * 7; seg(rx, ry, rx + side * Math.cos(a) * len * 0.8, ry - Math.abs(Math.sin(a + 0.9)) * len, i % 2 ? '#dffff6' : '#9ff0e2') }
      }
    }

    // ---- Nugs and the outcome ----------------------------------------------------------------
    const [nbx, nby] = rp(0, Math.round(2 * u))
    if (v === 'result' && out === 'gold') {
      const hop = Math.round(calm * Math.pow(Math.abs(Math.sin(t * 2.6)), 1.5) * 4)
      glow(nbx, nby - 8 - hop, 15, '#ffd27a', 0.5)
      nugs(nbx, nby - hop, calm * Math.sin(t * 2.6) * 1.2)
      for (let i = 0; i < 6; i++) { const a = t * 1.2 + i / 6 * Math.PI * 2; sparkle(nbx + Math.cos(a) * 15, nby - 8 - hop + Math.sin(a) * 10, ((t * 1.3 + i * 0.37) % 1.2) / 1.2) }
      if (!reducedMotion) {
        for (let i = 0; i < Math.round(W / 4); i++) {
          const x = hash(i + 1) * (W - 4), spd = 22 + hash(i + 5) * 22
          const y = ((t * spd + hash(i + 9) * H) % (H + 8)) - 4
          sprAt(SP.COIN[Math.floor(t * 10 + i) % 4], x, y)
        }
      }
    } else if (out === 'fool') {
      nugs(nbx, nby, calm * Math.sin(t * 0.9) * 0.8)
      // A small rain cloud over Nugs.
      const ccx = nbx + 9 + Math.round(Math.sin(t * 0.8)), ccy = nby - 26
      blob(ccx - 4, ccy + 1, 4, 3, '#9a9aa8', '#4a4a5a'); blob(ccx + 4, ccy + 1, 4, 3, '#9a9aa8', '#4a4a5a'); blob(ccx, ccy - 1, 5, 4, '#9a9aa8', '#4a4a5a')
      rect(ccx - 7, ccy + 2, 15, 2, '#7a7a8a')
      for (let i = 0; i < 5; i++) { const fall = Math.floor(((t * 1.6 + i / 5) % 1) * 8); px(ccx - 6 + i * 3, ccy + 5 + fall, col('#9ff0e2')); px(ccx - 6 + i * 3, ccy + 6 + fall, col('#9ff0e2')) }
    } else if (shaking) {
      nugs(nbx, nby - Math.round(Math.abs(Math.sin(sw))), tilt * 18 + Math.sin(sw * 0.5) * 0.6)
    } else {
      nugs(nbx, nby, calm * Math.sin(t * 1.4) * 1.1)
    }
    ctx.putImageData(img, 0, 0)
  }

  return { draw }
}

export type SceneRenderer = ReturnType<typeof createSceneRenderer>
