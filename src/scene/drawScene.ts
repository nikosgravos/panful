// Scene renderer: a gold-rush canyon river at sunset, with Nugs the prospector nugget.
//
// Everything except Nugs is vector art drawn with the browser's canvas: anti-aliased paths,
// rounded corners, smooth curves and gradients, at the device's pixel density. A fine
// film-grain layer replaces pixel dithering, and soft glows add light where it belongs.
// Nugs stays a crisp pixel sprite (nugs.ts), drawn on top.
//
// Layout uses 130×281 design units mapped with a uniform scale `u`, centered horizontally and
// anchored to the bottom, so the pan always sits at the same place relative to the UI.
import { soundstage, type Event, type Thing } from '../audio/soundstage'
import { gust } from '../audio/weather'
import { createLife, type Air } from './life'
import { NUGS, type NugsVariant } from './nugs'
import { INK, blob, ellipse, falloff, glow, glowExact, hash, light, lin, makeCanvas, rad, rgba, rng, roundPoly, curve, smooth, sparkle, type G, type Pt } from './paint'
import { FIRE, createProps } from './props'

export type SceneVariant = 'title' | 'pan' | 'shake' | 'result'
export type SceneOutcome = 'gold' | 'fool'

export interface SceneOptions {
  variant: SceneVariant
  /** gold: still in (or struck gold). fool: knocked out. */
  outcome: SceneOutcome
  /** Which Nugs to draw: one per tier, diamond down to fool's gold. */
  nugs: NugsVariant
  /** prefers-reduced-motion: no rocking pan, no coin rain, slower water. */
  reducedMotion: boolean
  /** Canvas pixels to draw the design left of centre (to sit beside a UI column). */
  shift?: number
  /** Canvas pixels of width the design must leave free for that column. */
  reserve?: number
  /**
   * Filters revealed so far (0–5). The pan starts heaped with gravel and silt, with only Nugs' hat
   * showing; each filter washes some of it out, so Nugs is fully uncovered at the vein.
   */
  stage?: number
  /** Changes on each reveal: the pan shakes for a moment, then settles. */
  shakeKey?: number
  /** Canvas pixels from the top to where the river pan should stand (the dock's top, on phones): the design moves so its pan's foot is there. */
  floor?: number
}

/** Where the river pan's foot is, in design units (its base reaches y = 189). */
const PAN_FOOT = 192

/** How long the pan shakes after a reveal, in seconds. */
const SHAKE_S = 1.5
/** How long the silt takes to settle to its new level after a reveal, in seconds. */
const SILT_S = 1.4
/** Pebbles left in the pan after 0–5 filters. */
const PEBBLES_LEFT = [26, 20, 15, 10, 6, 3]
/** How much of Nugs the silt covers after 0–5 filters (share of his height). */
const SILT = [0.72, 0.58, 0.44, 0.3, 0.15, 0]

const SLOW_WATER = 0.25
/** The sun's glints on the water: 16 strengths in each of two colours (far, then near). */
const GLINT_STYLES = Array.from({ length: 32 }, (_, i) => rgba(i >= 16 ? '#fff0b0' : '#ffd27a', (i % 16) / 15))
/** Campfire smoke: a soft puff, as a share of its strength. */
const SMOKE: readonly (readonly [number, string, number])[] = [[0, '#d8c8c0', 1], [0.6, '#e8d0c8', 0.5], [1, '#e8d0c8', 0]]
const SKY =['#4a2350', '#7a2c5c', '#b83d5a', '#d4505a', '#ea7352', '#f59a58', '#fbbf6a', '#ffdf8c']
const RIVER = ['#2aa7a8', '#1f8f97', '#187a86', '#126673', '#0d5460', '#0a4450', '#083a45']
export function sceneLabel(variant: SceneVariant): string {
  return variant === 'title'
    ? 'Sunset canyon: Nugs, a gold nugget prospector in a cowboy hat, rides a cart of gold beside a mine and a river'
    : 'Sunset river: Nugs, a gold nugget prospector in a cowboy hat, sits in a gold pan'
}

/** The gravel in the pan (pan units): 26 pebbles at fixed spots, outer ones washed out first. */
const GRAVEL: readonly [number, number, number][] = (() => {
  const r = rng(4242), out: [number, number, number][] = []
  while (out.length < 26) {
    const a = r() * Math.PI * 2, d = 0.35 + r() * 0.6
    const x = Math.cos(a) * 34 * d, y = Math.sin(a) * 11 * d - 1
    if (Math.abs(x) < 10 && y < 4) continue // leave Nugs' spot clear
    out.push([x, y, 1.8 + r() * 1.6])
  }
  return out.sort((p, q) => Math.hypot(q[0], q[1] * 3) - Math.hypot(p[0], p[1] * 3))
})()
/** Fine film grain: a tile of random greys around mid-grey, blended with 'overlay'. */
function grainTile(size = 160): HTMLCanvasElement {
  const c = makeCanvas(size, size), g = c.getContext('2d')!
  const img = g.createImageData(size, size), r = rng(1234)
  for (let i = 0; i < size * size; i++) { const v = 128 + (r() + r() - 1) * 90; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255 }
  g.putImageData(img, 0, 0)
  return c
}

/** Nugs' 16×16 sprite as a tiny canvas, to be scaled up with smoothing off. */
function spriteCanvas(v: NugsVariant): HTMLCanvasElement {
  const { sprite, palette } = NUGS[v], c = makeCanvas(16, 16), g = c.getContext('2d')!
  sprite.forEach((row, y) => { for (let x = 0; x < 16; x++) if (row[x] !== '.') { g.fillStyle = palette[row[x]]; g.fillRect(x, y, 1, 1) } })
  return c
}

export function createSceneRenderer() {
  const t0 = performance.now()
  let bg: HTMLCanvasElement | null = null
  /** Everything standing on the bank, and the river rocks: in front of the far and the flowing. */
  let front: HTMLCanvasElement | null = null
  /** Clouds, pebbles, falling coins and the sand heap, each drawn once and reused. */
  let cloudArt: HTMLCanvasElement[] = []
  /** Pebbles by seed and size (seed × 4096 + size in quarter pixels). */
  const pebbleArt = new Map<number, HTMLCanvasElement>()
  /** Things that stay the same from frame to frame for one layout (tables, gradients), made on first use. Cleared with the background. */
  const fixed = new Map<string, unknown>()
  const once = <T>(key: string, make: () => T): T => {
    let v = fixed.get(key) as T | undefined
    if (v === undefined) fixed.set(key, (v = make()))
    return v
  }
  /** The heap's outline for the last crest and width it was drawn at. */
  let heapPath: Path2D | null = null
  let heapPathKey = ''
  /** The film grain as a pattern, per canvas it's drawn on. */
  const grainPatterns = new WeakMap<G, CanvasPattern | null>()
  const coinArt = new Map<string, HTMLCanvasElement>()
  let heapArt: HTMLCanvasElement | null = null
  let heapKey = ''
  const life = createLife()
  let lastAir: Air | null = null
  let bgKey = ''
  const grain = grainTile()
  /** Nugs pre-scaled per look and pixel size ("golden:5"). */
  const sprites = new Map<string, HTMLCanvasElement>()
  // The shake after each reveal, and the pebbles it washes out.
  let lastKey: number | undefined
  let shakeAt = -Infinity
  let lastStage = 0
  let washFrom = 0, washTo = 0, washAt = -Infinity
  // The silt level eases from one stage's height to the next over SILT_S seconds.
  let silt = SILT[0], siltFrom = SILT[0], siltTo = SILT[0], siltAt = -Infinity
  // What the player has tapped lately, and how the last frame was laid out (for finding what's there).
  const clock = () => (performance.now() - t0) / 1000
  /** Rings on the water, with a splash of drops; `fish` also draws one jumping. */
  const ripples: { x: number; y: number; at: number; size: number; fish: number }[] = []
  /** Sparks off the fire, grit off rock and sand, glints off gold. */
  const bits: { x: number; y: number; vx: number; vy: number; at: number; life: number; color: string; star: boolean; fall: number }[] = []
  let hopAt = -Infinity, knockAt = -Infinity, flareAt = -Infinity
  const startle = [-Infinity, -Infinity, -Infinity]
  let frame: { W: number; u: number; oy: number; X: (x: number) => number; hz: number; sand: number; H: number; title: boolean; birds: (Pt | null)[]; nugs: Pt; nugsSize: number; waterW: number; still: boolean } | null = null

  function draw(cv: HTMLCanvasElement, { variant: v, outcome: out, nugs: look, reducedMotion, shift = 0, reserve = 0, stage: stageIn = 0, shakeKey, floor }: SceneOptions) {
    const W = cv.width, H = cv.height
    if (W < 4 || H < 4) return
    const ctx = cv.getContext('2d', { alpha: false }); if (!ctx) return
    const g: G = ctx
    const t = (performance.now() - t0) / 1000
    const tw = reducedMotion ? t * SLOW_WATER : t
    const calm = reducedMotion ? 0 : 1
    const stage = Math.max(0, Math.min(5, Math.round(stageIn)))
    if (shakeKey !== lastKey) {
      if (v === 'shake') shakeAt = t
      lastKey = shakeKey
    }
    if (stage !== lastStage) {
      // Pebbles washed out by this filter fly over the rim during the shake.
      washFrom = PEBBLES_LEFT[lastStage]; washTo = PEBBLES_LEFT[stage]; washAt = t
      if (stage < lastStage || reducedMotion) washAt = -Infinity
      lastStage = stage
    }
    // The silt settles toward this stage's level: one smooth, fixed-length ease per change (at once
    // with reduced motion), so it never steps with the frame rate.
    if (SILT[stage] !== siltTo) { siltFrom = silt; siltTo = SILT[stage]; siltAt = t }
    silt = reducedMotion ? siltTo : siltFrom + (siltTo - siltFrom) * smooth(0, 1, (t - siltAt) / SILT_S)

    // Centred, or `shift` left of centre beside a UI column, leaving `reserve` of width for it.
    const u = Math.min(Math.max(4, W - reserve) / 130, H / 281)
    // Bottom-aligned, or standing the river pan on `floor` (whole pixels, so the cached background
    // isn't redrawn for a sub-pixel change).
    const ox = W / 2 - shift - 65 * u, oy = floor === undefined ? H - 281 * u : Math.round(floor - PAN_FOOT * u)
    const X = (x: number) => ox + x * u
    const Y = (y: number) => oy + y * u
    const title = v === 'title'
    const hz = Y(title ? 118 : 78)
    const sand = hz + 7 * u
    const sunX = X(96), sunY = hz - (title ? 40 : 26) * u
    const lw = Math.max(1, 0.55 * u) // outline width
    // The wind (shared with the sound): still air leans nothing.
    const wind = calm * gust(performance.now() / 1000)
    const air: Air = { t, W, H, u, X, hz, sand, title, wind, lw, view: Math.max(40, W - reserve) }
    lastAir = air
    if (!reducedMotion) life.tick(air)
    const panOf = (x: number) => Math.max(-1, Math.min(1, (x / W) * 2 - 1))
    const birds: (Pt | null)[] = [null, null, null]
    frame = { W, H, u, oy, X, hz, sand, title, birds, nugs: [X(58.5), hz - 11 * u], nugsSize: 16 * Math.max(1, Math.round(u * 0.8)), waterW: Math.max(40, W - reserve), still: reducedMotion }
    /** Nugs' hop when tapped. */
    const hopK = (t - hopAt) / 0.5
    const tapHop = !reducedMotion && hopK < 1 ? Math.sin(hopK * Math.PI) * 5 * u : 0

    /** Fine film grain, over what's already on a layer (inside its clip). */
    const addGrain = (b: G, x: number, y: number, w: number, h: number) => {
      let p = grainPatterns.get(b)
      if (p === undefined) grainPatterns.set(b, (p = b.createPattern(grain, 'repeat')))
      if (!p) return
      b.save(); b.globalCompositeOperation = 'overlay'; b.globalAlpha = 0.16
      b.fillStyle = p; b.fillRect(x, y, w, h)
      b.restore()
    }

    /** Nugs (the 16×16 sprite in nugs.ts): bottom center at (bx, by), kk screen pixels per sprite
     *  pixel, rocked by `rot` and squashed by `squash` for a wobble. The sprite is scaled up once,
     *  crisply, to whole pixels (with a clear 1-pixel margin), then drawn smoothed at sub-pixel
     *  positions: rotating a tiny sprite with nearest-neighbour sampling made its rows tear and its
     *  position jump a pixel at a time against the smoothly moving sand. */
    const drawNugs = (bx: number, by: number, kk: number, rot: number, squash: number) => {
      const key = `${look}:${kk}`
      let big = sprites.get(key)
      if (!big) {
        const small = spriteCanvas(look)
        big = makeCanvas(16 * kk + 2, 16 * kk + 2)
        const bg2 = big.getContext('2d')!
        bg2.imageSmoothingEnabled = false
        bg2.drawImage(small, 1, 1, 16 * kk, 16 * kk)
        sprites.set(key, big)
      }
      g.save()
      // Fully still (reduced motion): snap to whole pixels and draw unsmoothed, perfectly crisp.
      // Never switch per frame on a moving Nugs, or he'd flicker between crisp and smooth.
      const still = rot === 0 && squash === 0
      g.imageSmoothingEnabled = !still
      g.imageSmoothingQuality = 'high'
      g.translate(still ? Math.round(bx) : bx, still ? Math.round(by) : by - tapHop); g.rotate(rot); g.scale(1 + squash, 1 - squash)
      g.drawImage(big, -8 * kk - 1, -16 * kk - 1)
      g.restore()
    }

    // ---- cached background ------------------------------------------------------------------
    // Keyed on title vs river, not the variant: 'pan' and 'shake' share a background, and
    // redrawing it when the variant flips at a reveal caused a visible hitch mid-shake.
    const key = `${title ? 'title' : 'river'}:${W}x${H}:${Math.round(shift)}:${Math.round(reserve)}:${oy}`
    const frontY = Math.floor(hz - 40 * u), frontH = Math.ceil(sand + 30 * u) - frontY
    if (bgKey !== key || !bg || !front) {
      bg = makeCanvas(W, H)
      const b0 = bg.getContext('2d', { alpha: false })!
      drawBackground(b0)
      addGrain(b0, 0, 0, W, H)
      front = makeCanvas(W, frontH)
      const fg = front.getContext('2d')!
      fg.translate(0, -frontY); fg.lineCap = 'round'; fg.lineJoin = 'round'
      const props = createProps(fg, { W, u, X, hz, sand, lw })
      props.floor(title)
      if (title) { props.shadow(94, 1.1, 5, 0.7); props.shadow(86, 1, 3.4, 0.6); cactus(fg, X(94), 15, 1); barrel(fg, X(86), 0.75); props.mineYard() }
      else { props.shadow(57.4, 1, 2.6, 0.5); props.shadow((W - 30 * u - X(0)) / u, 1.1, 3.6, 0.6); barrel(fg, X(57.4), 0.6); cactus(fg, W - 30 * u, 10, 0.62); props.camp() }
      drawReeds(fg)
      drawRocks(fg)
      // What stands on the bank, wavering in the shallows.
      const deep = Math.min(22 * u, H - sand)
      for (let y = 0; y < deep; y += 2) {
        const from = sand - (y / deep) * (sand - hz + 30 * u) - frontY
        b0.globalAlpha = 0.26 * (1 - y / deep)
        b0.drawImage(front, 0, from, W, 2, Math.sin((y / u) * 1.3) * 0.8 * u, sand + y, W, 2)
      }
      b0.globalAlpha = 1
      // Clouds, with the grain baked in.
      cloudArt = Array.from({ length: Math.max(4, Math.round((4 * W) / (130 * u))) }, (_, k) => cloud(k))
      pebbleArt.clear(); coinArt.clear(); fixed.clear(); heapKey = ''; heapPathKey = ''; heapPath = null
      bgKey = key
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
    g.drawImage(bg, 0, 0)

    function drawBackground(b: G) {
      b.lineCap = 'round'; b.lineJoin = 'round'
      // Sky: the sunset gradient, a sun bloom and faint rays.
      const sky = b.createLinearGradient(0, 0, 0, hz)
      SKY.forEach((c, i) => sky.addColorStop(Math.pow(i / (SKY.length - 1), 1 / 0.85), c))
      b.fillStyle = sky; b.fillRect(0, 0, W, hz + 1)
      glowExact(b, sunX, sunY, 70 * u, '#ffd27a', 0.35)
      glowExact(b, sunX, sunY, 32 * u, '#fff0c0', 0.55)
      b.save(); b.globalCompositeOperation = 'screen'
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2 + 0.1, w = 0.05
        b.fillStyle = rad(b, sunX, sunY, 60 * u, [[0, 'rgba(255,226,168,0.16)'], [1, 'rgba(255,226,168,0)']])
        b.beginPath(); b.moveTo(sunX, sunY); b.arc(sunX, sunY, 60 * u, a - w, a + w); b.closePath(); b.fill()
      }
      b.restore()
      // Sun disc and a soft rim.
      ellipse(b, sunX, sunY, 9 * u, 9 * u); b.fillStyle = lin(b, 0, sunY - 9 * u, 0, sunY + 9 * u, ['#fffcec', '#fff3c4', '#ffe08a']); b.fill()
      b.strokeStyle = rgba('#ffe9a8', 0.8); b.lineWidth = 1.4 * u; b.stroke()

      // Mesas: three layers tiled across the width, each with soft corners, a lit rim and strata.
      const tile = 130 * u
      const at = (bx: number, pts: Pt[]): Pt[] => pts.map((p) => [bx + p[0] * u, hz + p[1] * u])
      const topEdges = (pts: Pt[]) => { b.beginPath(); for (let i = 0; i < pts.length - 1; i++) if (pts[i][1] < hz - u && pts[i + 1][1] < hz - u) { b.moveTo(pts[i][0], pts[i][1]); b.lineTo(pts[i + 1][0], pts[i + 1][1]) } }
      const mesa = (pts: Pt[], fill: CanvasGradient, rim: string, strata: string | null, outline: string | null) => {
        roundPoly(b, pts, 1.4 * u)
        b.fillStyle = fill; b.fill()
        b.save(); b.clip()
        if (strata) { b.strokeStyle = strata; b.lineWidth = 0.6 * u; for (let y = hz - 30 * u; y < hz; y += 2.6 * u) { b.beginPath(); for (let x = 0; x <= W; x += 6 * u) b.lineTo(x, y + Math.sin(x / (9 * u) + y) * 0.4 * u); b.stroke() } }
        b.strokeStyle = rim; b.lineWidth = 2.2 * u; topEdges(pts); b.stroke()
        b.restore()
        if (outline) { b.strokeStyle = outline; b.lineWidth = lw * 0.8; topEdges(pts); b.stroke() }
      }
      const tiles: number[] = []
      for (let k = Math.floor(-ox / tile) - 1; ox + k * tile < W; k++) tiles.push(ox + k * tile)
      // Each range is one outline across the whole window, so the tiles never show a seam.
      const range = (tops: Pt[]): Pt[] => [[tiles[0], hz + 2 * u], ...tiles.flatMap((bx) => at(bx, tops)), [tiles[tiles.length - 1] + tile, hz + 2 * u]]
      mesa(range([[0, -16], [10, -17], [13, -24], [27, -24], [30, -15], [52, -14], [55, -28], [70, -28], [73, -14], [104, -13], [107, -21], [120, -21], [123, -16]]),
        lin(b, 0, hz - 28 * u, 0, hz, ['#efa8a0', '#e0918f', '#d98493']), 'rgba(255,200,190,0.55)', null, null)
      // Haze between the ranges: far things fade into the evening light.
      b.fillStyle = lin(b, 0, hz - 20 * u, 0, hz, ['rgba(255,196,150,0)', 'rgba(255,190,150,0.3)']); b.fillRect(0, hz - 20 * u, W, 20 * u)
      mesa(range([[0, -10], [14, -11], [18, -19], [34, -19], [38, -9], [60, -8], [64, -23], [84, -23], [88, -8]]),
        lin(b, 0, hz - 23 * u, 0, hz, ['#dc8c9a', '#c86c86', '#b45e7a']), 'rgba(248,182,186,0.75)', 'rgba(140,60,100,0.18)', null)
      b.fillStyle = 'rgba(150,70,110,0.45)'
      for (const bx of tiles) for (const [bb, c2] of [[34, -19], [84, -23]]) { roundPoly(b, at(bx, [[bb - 4, c2], [bb, c2], [bb + 4, -8], [bb - 1, -8]]), 0.8 * u); b.fill() }
      b.fillStyle = lin(b, 0, hz - 14 * u, 0, hz, ['rgba(255,186,150,0)', 'rgba(255,180,150,0.22)']); b.fillRect(0, hz - 14 * u, W, 14 * u)
      mesa(range([[0, -4.5], [22, -5], [26, -14], [44, -14], [47, -4], [96, -4], [100, -16], [118, -16], [121, -5]]),
        lin(b, 0, hz - 16 * u, 0, hz, ['#a9587e', '#8f4166', '#7a3558']), 'rgba(214,122,152,0.85)', 'rgba(90,30,60,0.22)', '#5e2848')
      b.fillStyle = 'rgba(94,36,72,0.5)'
      for (const bx of tiles) for (const [a, bb] of [[40, 44], [114, 118]]) { roundPoly(b, at(bx, [[a, -14], [bb, -14], [bb + 3, -4], [a + 3, -4]]), 0.8 * u); b.fill() }
      // Saguaros and scrub at their feet, only shapes at this distance.
      b.fillStyle = b.strokeStyle = '#63284c'; b.lineCap = 'round'
      for (let k = 0; k < W / (9 * u); k++) {
        const x = hash(k * 6.7 + 3) * W, h = (1.6 + hash(k * 2.3) * 2.2) * u
        if (hash(k * 4.1) > 0.6) { b.lineWidth = 0.5 * u; b.beginPath(); b.moveTo(x, hz); b.lineTo(x, hz - h); b.moveTo(x, hz - h * 0.4); b.lineTo(x - 0.8 * u, hz - h * 0.45); b.lineTo(x - 0.8 * u, hz - h * 0.75); b.moveTo(x, hz - h * 0.5); b.lineTo(x + 0.7 * u, hz - h * 0.55); b.lineTo(x + 0.7 * u, hz - h * 0.85); b.stroke() }
        else { ellipse(b, x, hz - 0.1 * u, 1.2 * u, 0.55 * u); b.fill() }
      }

      // Canyon walls pinned to the screen edges.
      const s = title ? 1 : 0.55
      const cliff = (x0: number, pts: Pt[], lit: Pt[][], dark: Pt[][], cracks: Pt[][]) => {
        const map = (T: Pt[]) => T.map((p): Pt => [x0 + p[0] * u, hz + p[1] * s * u])
        const shape = map(pts)
        roundPoly(b, shape, 1.6 * u)
        b.fillStyle = lin(b, 0, hz - 96 * s * u, 0, hz, ['#d9763f', '#c4562e', '#b24c2c']); b.fill()
        b.save(); b.clip()
        // Strata: soft wavy bands, alternately lit and shaded.
        for (let y = hz - 100 * s * u, i = 0; y < hz + 4 * u; y += 3.4 * u, i++) {
          b.strokeStyle = i % 3 === 0 ? 'rgba(232,149,90,0.35)' : 'rgba(120,40,30,0.22)'; b.lineWidth = (i % 3 === 0 ? 0.9 : 0.6) * u
          b.beginPath(); for (let x = x0 - 4 * u; x <= x0 + 140 * u; x += 4 * u) b.lineTo(x, y + Math.sin(x / (7 * u) + i) * 0.5 * u); b.stroke()
        }
        for (const T of lit) { roundPoly(b, map(T), 0.8 * u); b.fillStyle = 'rgba(240,160,100,0.55)'; b.fill() }
        for (const T of dark) { roundPoly(b, map(T), 0.8 * u); b.fillStyle = 'rgba(110,40,30,0.45)'; b.fill() }
        b.strokeStyle = 'rgba(90,30,24,0.8)'; b.lineWidth = 0.5 * u
        for (const T of cracks) { b.beginPath(); curve(b, map(T)); b.stroke() }
        glowExact(b, x0 + 65 * u, hz - 60 * s * u, 70 * u, '#ffb070', 0.12)
        b.restore()
        roundPoly(b, shape, 1.6 * u); b.strokeStyle = '#3a1a1e'; b.lineWidth = lw; b.stroke()
      }
      cliff(0, [[-4, 6], [-4, -92], [8, -96], [14, -88], [20, -90], [26, -70], [24, -58], [30, -44], [28, -30], [34, -14], [38, 6]],
        [[[8, -96], [14, -88], [11, -74]], [[20, -90], [26, -70], [21, -72]], [[24, -58], [30, -44], [25, -46]], [[28, -30], [34, -14], [29, -16]]],
        [[[-4, -70], [10, -60], [-4, -40]], [[-4, -22], [12, -10], [-4, 2]], [[14, -52], [20, -40], [12, -36]]],
        [[[6, -84], [9, -76], [7, -66]], [[17, -30], [20, -22], [18, -12]]])
      cliff(W - 130 * u, [[134, 6], [134, -74], [123, -78], [117, -68], [111, -66], [107, -48], [109, -34], [103, -18], [100, 6]],
        [[[134, -74], [123, -78], [126, -60]], [[134, -40], [122, -30], [134, -20]]],
        [[[117, -68], [111, -66], [114, -54]], [[107, -48], [109, -34], [112, -44]], [[118, -26], [124, -14], [116, -10]]],
        [[[121, -58], [118, -48], [120, -38]]])

      // Sandbank: warm gradient, a wet lower edge, pebbles and grass.
      b.fillStyle = lin(b, 0, hz, 0, sand, ['#ecc884', '#e0b46c', '#c99a55', '#a8824a']); b.fillRect(0, hz, W, sand - hz + 1)
      const pr = rng(77)
      for (let k = 0; k < W / (2.5 * u); k++) { const x = pr() * W, y = hz + (0.6 + pr() * 5.6) * u, r = (0.25 + pr() * 0.45) * u; ellipse(b, x, y, r * 1.3, r); b.fillStyle = pr() > 0.5 ? 'rgba(140,100,55,0.55)' : 'rgba(250,225,170,0.6)'; b.fill() }
      b.strokeStyle = '#a08a40'; b.lineWidth = 0.35 * u
      for (let k = 0; k < W / (6 * u); k++) {
        if (hash(k * 1.3) < 0.55) continue
        const gx = hash(k * 3.1) * W, gy = hz + (0.6 + hash(k * 5.7) * 2) * u
        for (let i = -1; i <= 1; i++) { b.beginPath(); b.moveTo(gx, gy); b.quadraticCurveTo(gx + i * 0.4 * u, gy - 1.2 * u, gx + i * 1.4 * u, gy - (1.8 + hash(k + i) * 1.4) * u); b.stroke() }
      }

      // River: deep gradient, a wavy reflection of the bank, and shallows (reeds and rocks stand in front: drawReeds, drawRocks).
      b.fillStyle = lin(b, 0, sand, 0, H, RIVER); b.fillRect(0, sand, W, H - sand)
      b.fillStyle = lin(b, 0, sand, 0, sand + 9 * u, ['rgba(214,190,130,0.5)', 'rgba(120,190,170,0.2)', 'rgba(42,167,168,0)']); b.fillRect(0, sand, W, 9 * u)
      for (let k = 0; k < W / (3.2 * u); k++) { const x = hash(k * 7.3 + 1) * W, d = hash(k * 3.9) ** 1.6 * 7; ellipse(b, x, sand + (0.8 + d) * u, (0.5 + hash(k) * 0.7) * u, (0.28 + hash(k * 2) * 0.3) * u); b.fillStyle = k % 3 ? rgba('#5d6f5c', 0.34 * (1 - d / 8)) : rgba('#e6d3a0', 0.38 * (1 - d / 8)); b.fill() }
      const reflH = Math.min(24 * u, H - sand), srcTop = hz - 30 * u
      b.save()
      for (let y = 0; y < reflH; y += 2) {
        const sy2 = sand - y / reflH * (sand - srcTop), wob = Math.sin(y / u * 1.3) * 0.8 * u
        b.globalAlpha = 0.3 * (1 - y / reflH)
        b.drawImage(b.canvas, 0, sy2, W, 2, wob, sand + y, W, 2)
      }
      b.restore()
    }

    /** Reeds along the waterline: in front of everything on the bank, behind the rocks further out. */
    function drawReeds(b: G) {
      for (let k = 0; k < Math.max(4, Math.round(W / (26 * u))); k++) {
        const rx = hash(k * 9.1 + 2) * W
        const dx = (rx - X(0)) / u
        if (Math.abs(rx - W / 2) < 34 * u || (title ? dx > 4 && dx < 121 : dx > 4 && dx < 117)) continue
        const ry = sand + (0.5 + hash(k * 4.4) * 2) * u
        for (let i = 0; i < 5; i++) {
          const lean = (i - 2) * 0.9 * u + (hash(k * 7 + i) - 0.5) * u, h = (5 + hash(k * 3 + i) * 4) * u, bx = rx + i * 0.8 * u
          b.beginPath(); b.moveTo(bx, ry); b.quadraticCurveTo(bx + lean * 0.2, ry - h * 0.6, bx + lean, ry - h)
          b.strokeStyle = i % 2 ? '#6a9a42' : '#3f6b2a'; b.lineWidth = 0.35 * u; b.stroke()
          if (i === 1 || i === 3) { const cx2 = bx + lean * 0.85, cy2 = ry - h * 0.72; b.beginPath(); b.roundRect(cx2 - 0.45 * u, cy2 - 1.1 * u, 0.9 * u, 2.2 * u, 0.45 * u); b.fillStyle = '#7a4a22'; b.fill(); b.strokeStyle = '#2a1a10'; b.lineWidth = lw * 0.4; b.stroke() }
        }
      }
    }

    // Cacti: round-capped limbs with an outline, lit and shaded ribs, spines and a bloom.
    function cactus(b: G, x: number, h: number, k: number) {
      // It stands behind the track: its foot is cut off level with the sand, with a little heaped round it.
      const base = hz + 0.9 * u, r = 1.6 * k * u, ra = 1.15 * k * u, top = base - h * k * u
      const yl = base - h * 0.42 * k * u, yr = base - h * 0.27 * k * u, xl = x - 4.4 * k * u, xr = x + 4 * k * u
      const limbs: [Pt[], number][] = [[[[x, base], [x, top + r]], r], [[[x, yl], [xl, yl], [xl, base - h * 0.8 * k * u]], ra], [[[x, yr], [xr, yr], [xr, base - h * 0.6 * k * u]], ra]]
      const path = (p: Pt[], rr: number) => { b.beginPath(); b.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) { if (i < p.length - 1) b.arcTo(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], rr * 1.3); else b.lineTo(p[i][0], p[i][1]) } }
      b.save(); b.beginPath(); b.rect(x - 20 * u, top - 10 * u, 40 * u, base - top + 10 * u); b.clip()
      for (const [p, rr] of limbs) { path(p, rr); b.strokeStyle = INK; b.lineWidth = rr * 2 + lw * 2; b.stroke() }
      for (const [p, rr] of limbs) { path(p, rr); b.strokeStyle = '#4f7f42'; b.lineWidth = rr * 2; b.stroke() }
      const ribs: [Pt[], number][] = [[[[x, base], [x, top + r]], r], [[[x - r, yl], [xl, yl], [xl, base - h * 0.8 * k * u]], ra], [[[x + r, yr], [xr, yr], [xr, base - h * 0.6 * k * u]], ra]]
      const shift = (p: Pt[], dx: number, dy: number) => p.map(([a, c]): Pt => [a + dx, c + dy])
      for (const [p, rr] of ribs) { path(shift(p, rr * 0.5, rr * 0.1), rr); b.strokeStyle = 'rgba(28,60,30,0.65)'; b.lineWidth = rr * 0.7; b.stroke() }
      for (const [p, rr] of ribs) { path(shift(p, -rr * 0.42, -rr * 0.15), rr); b.strokeStyle = 'rgba(150,200,110,0.7)'; b.lineWidth = rr * 0.55; b.stroke() }
      for (const [p, rr] of ribs) { path(p, rr); b.strokeStyle = 'rgba(40,80,40,0.5)'; b.lineWidth = rr * 0.16; b.stroke() }
      b.strokeStyle = '#eef6d0'; b.lineWidth = 0.2 * u
      for (const [p, rr] of limbs) for (let i = 1; i < p.length; i++) {
        const [ax, ay] = p[i - 1], [bx2, by2] = p[i], L = Math.hypot(bx2 - ax, by2 - ay), nx = -(by2 - ay) / (L || 1), ny = (bx2 - ax) / (L || 1)
        for (let d = rr * 1.3; d < L - rr * 0.5; d += 1.7 * u) for (const sd of [-1, 1]) { const sx = ax + (bx2 - ax) * d / L + nx * sd * (rr + lw * 0.5), sy = ay + (by2 - ay) * d / L + ny * sd * (rr + lw * 0.5); b.beginPath(); b.moveTo(sx, sy); b.lineTo(sx + nx * sd * 0.7 * u, sy + ny * sd * 0.7 * u - 0.3 * u); b.stroke() }
      }
      b.restore()
      ellipse(b, x, base, r * 1.5, 0.45 * u); b.fillStyle = lin(b, 0, base - 0.4 * u, 0, base + 0.5 * u, ['#e8bf7c', '#c99a55']); b.fill()
      ellipse(b, x, top + r * 0.15, r * 0.7, r * 0.5); b.fillStyle = lin(b, 0, top - r * 0.4, 0, top + r * 0.6, ['#ffb0c4', '#e0507a']); b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.7; b.stroke()
    }
    function barrel(b: G, x: number, k: number) {
      const r = 3.2 * k * u, cy = hz + 0.7 * u - r * 0.82
      ellipse(b, x, cy, r, r * 0.85); b.fillStyle = rad(b, x - r * 0.35, cy - r * 0.35, r * 1.3, [[0, '#8cc06a'], [0.55, '#4f7f42'], [1, '#2c4f2a']]); b.fill()
      b.strokeStyle = 'rgba(30,60,30,0.6)'; b.lineWidth = 0.35 * u
      for (let i = -2; i <= 2; i++) { b.beginPath(); b.ellipse(x, cy, Math.abs(i) * r * 0.38 + 0.01, r * 0.84, 0, -Math.PI / 2, Math.PI / 2, i < 0); b.stroke() }
      ellipse(b, x, cy, r, r * 0.85); b.strokeStyle = INK; b.lineWidth = lw; b.stroke()
      ellipse(b, x, cy - r * 0.82, r * 0.36, r * 0.24); b.fillStyle = '#e86a8a'; b.fill(); b.strokeStyle = INK; b.lineWidth = lw * 0.6; b.stroke()
    }


    /** One cloud, ready to slide across. */
    function cloud(k: number) {
      const sc = (0.8 + hash(k + 8) * 0.6) * u, c = makeCanvas(Math.ceil(40 * sc), Math.ceil(16 * sc)), b = c.getContext('2d')!
      const parts: [number, number, number][] = [[0, 0, 5], [6, -3, 6.5], [13, -1, 5], [19, 1, 3.5], [5, 1.5, 5], [-5, 1.5, 3.5]]
      const cx = 12 * sc, cy = 12 * sc
      b.beginPath(); b.rect(0, 0, 40 * sc, 15.5 * sc); b.clip()
      b.beginPath(); for (const [dx, dy, r] of parts) { b.moveTo(cx + dx * sc + r * sc, cy + dy * sc); b.arc(cx + dx * sc, cy + dy * sc, r * sc, 0, Math.PI * 2) }
      b.clip()
      b.fillStyle = lin(b, 0, cy - 9.5 * sc, 0, cy + 3.5 * sc, ['#fff8ee', '#ffe6d0', '#f6b99a', '#e8968a']); b.fillRect(0, 0, c.width, c.height)
      // Each puff turns its lit side to the sun.
      for (const [dx, dy, r] of parts) { b.fillStyle = rad(b, cx + (dx + r * 0.4) * sc, cy + (dy - r * 0.45) * sc, r * 1.1 * sc, [[0, 'rgba(255,252,240,0.55)'], [1, 'rgba(255,252,240,0)']]); b.fillRect(0, 0, c.width, c.height) }
      addGrain(b, 0, 0, c.width, c.height)
      return c
    }

    /** The river rocks, on a layer of their own: the water moves behind them. */
    function drawRocks(b: G) {
      b.lineCap = 'round'; b.lineJoin = 'round'
      const rock = (x: number, y: number, r: number, seed: number) => {
        const rr = rng(seed), pts: Pt[] = []
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + rr() * 0.35, q = r * (0.8 + rr() * 0.28); pts.push([x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q * 0.72]) }
        ellipse(b, x, y + r * 0.62, r * 1.5, r * 0.4); b.fillStyle = 'rgba(5,38,46,0.35)'; b.fill()
        blob(b, pts); b.fillStyle = rad(b, x - r * 0.5, y - r * 0.4, r * 1.6, [[0, '#c4b8a0'], [0.4, '#9a8e78'], [0.8, '#665c50'], [1, '#4a4038']]); b.fill()
        b.strokeStyle = '#2a2420'; b.lineWidth = lw * 0.8; b.stroke()
        b.beginPath(); b.ellipse(x, y + r * 0.5, r * 1.5, r * 0.42, 0, 0.1, Math.PI - 0.1); b.strokeStyle = 'rgba(223,255,246,0.75)'; b.lineWidth = 0.5 * u; b.stroke()
      }
      rock(X(10), sand + 9 * u, 4 * u, 11); rock(W - 14 * u, sand + 14 * u, 5 * u, 23); rock(X(30), sand + 22 * u, 2.5 * u, 37)
    }

    g.lineCap = 'round'; g.lineJoin = 'round'

    // ---- sky life: stars, clouds, birds -----------------------------------------------------
    for (let k = 0; k < Math.round(W / (6 * u)); k++) {
      const tw2 = Math.sin(t * (1 + hash(k) * 2) + k)
      if (tw2 < -0.3) continue
      const sx = hash(k * 7.7) * W, sy = hash(k * 3.3) * hz * 0.28
      g.fillStyle = hash(k * 2) > 0.6 ? '#fff0de' : '#e8b8d0'; g.globalAlpha = 0.35 + 0.5 * (tw2 + 0.3) / 1.3
      ellipse(g, sx, sy, 0.35 * u, 0.35 * u); g.fill()
    }
    g.globalAlpha = 1
    for (let k = 0; k < cloudArt.length; k++) {
      const cy = Y(10 + hash(k + 3) * 32); if (cy > hz - 22 * u) continue
      const span = W + 60 * u, sc = (0.8 + hash(k + 8) * 0.6) * u
      const cx = ((hash(k + 1) * span + t * (1.2 + (k % 4) * 0.5) * u) % span) - 30 * u
      g.drawImage(cloudArt[k], cx - 12 * sc, cy - 12 * sc)
    }
    life.draw(g, 'sky', air); life.draw(g, 'far', air)
    for (let k = 0; k < 3; k++) {
      const span = W + 40 * u
      const scare = Math.max(0, 1 - (t - startle[k]) / 2.2), up = reducedMotion ? 0 : Math.sin(Math.min(1, (t - startle[k]) / 2.2) * Math.PI) * 9 * u
      const bx = ((hash(k + 20) * span + t * (4 + k) * u) % span) - 20 * u, by = Y(20 + k * 7 + Math.sin(t * 0.8 + k) * 2) - (scare > 0 ? up : 0)
      if (by > hz - 6 * u) continue
      if (bx > 0 && bx < W) birds[k] = [bx, by]
      const flap = Math.sin(t * (7 + (scare > 0 ? 9 : 0)) + k * 2) * 0.9 * u, w = 2.2 * u
      g.beginPath(); g.moveTo(bx - w, by - flap); g.quadraticCurveTo(bx - w * 0.4, by - flap * 0.2 - 0.6 * u, bx, by); g.quadraticCurveTo(bx + w * 0.4, by - flap * 0.2 - 0.6 * u, bx + w, by - flap)
      g.strokeStyle = '#4a2350'; g.lineWidth = 0.4 * u; g.stroke()
    }

    // Tell the sound where things are.
    soundstage.birds = birds.flatMap((b) => (b ? [panOf(b[0])] : []))
    soundstage.fire = panOf(X(FIRE)); soundstage.mine = panOf(X(20)); soundstage.pan = panOf(X(65))

    // ---- river life: sun on the water, streaks, foam, leaves -------------------------------------
    g.save(); g.globalCompositeOperation = 'screen'
    const glints: Path2D[] = []
    for (let y = hz + 8 * u; y < hz + 60 * u && y < H; y += 1.1 * u) {
      const depth = (y - hz) / u, w = Math.max(1.5, 20 - depth / 2.6) * u, base = Math.max(0, 0.7 - depth / 85)
      const x0 = sunX - w / 2 + Math.sin(tw * 2 + y * 0.7 / u) * 2.5 * u
      for (let s2 = 0; s2 < 3; s2++) {
        const glint = 0.5 + 0.5 * Math.sin(tw * 3 + y * 0.37 + s2 * 2.1), sx = x0 + w * (0.15 + s2 * 0.3) + Math.sin(tw + s2 + y) * u
        const i = Math.min(15, Math.round(base * (0.3 + 0.7 * glint * glint) * 15)) + (depth < 20 ? 16 : 0)
        const path = (glints[i] ??= new Path2D())
        path.moveTo(sx - w * 0.14, y); path.lineTo(sx + w * 0.14, y)
      }
    }
    g.lineWidth = 0.45 * u
    glints.forEach((path, i) => { g.strokeStyle = GLINT_STYLES[i]; g.stroke(path) })
    g.restore()
    // Wave lines: a few long, gentle swells flowing downstream, rippling like the shoreline's edge
    // below (the same wave), each fading in and out slowly and evenly (no steps), its ends tapering
    // to nothing; nearer ones flow a little faster.
    g.lineWidth = 0.4 * u
    g.lineCap = 'round'
    for (let y = hz + 12 * u, row = 0; y < H; y += 8 * u, row++) {
      const near = Math.min(1, (y - hz) / (100 * u))
      const [cr, cg, cb, ca] = y < hz + 30 * u ? [190, 250, 238, 0.75] : y < hz + 70 * u ? [140, 232, 220, 0.6] : [80, 190, 186, 0.55]
      const n = Math.max(1, Math.round(W / (110 * u)))
      for (let k = 0; k < n; k++) {
        const seed = row * 11 + k * 5
        // A 33 s life: a long ease in (13 s), a short hold and a long ease out, squared so the very
        // start and end are almost nothing and it never seems to blink on or off.
        const ph = (tw * 0.03 + hash(seed)) % 1
        const e = smooth(0, 0.4, ph) * (1 - smooth(0.6, 1, ph))
        const a = ca * e * e
        if (a < 0.004) continue
        const L = (14 + hash(seed + 1) * 16) * u
        const span = W + L
        const x0 = ((hash(seed + 2) * span + tw * (1.2 + near * 2.2) * u) % span) - L
        const y0 = y + (hash(seed + 3) - 0.5) * 3 * u
        g.beginPath()
        for (let i = 0; i <= L; i += u) {
          const x = x0 + i
          // A slow, shallow ripple: a fast one shimmers on a line this thin, like a flicker.
          g.lineTo(x, y0 + Math.sin(x / (5 * u) + tw * 0.7 + seed) * 0.22 * u)
        }
        const grad = g.createLinearGradient(x0, 0, x0 + L, 0)
        grad.addColorStop(0, `rgba(${cr},${cg},${cb},0)`)
        grad.addColorStop(0.35, `rgba(${cr},${cg},${cb},${a})`)
        grad.addColorStop(0.65, `rgba(${cr},${cg},${cb},${a})`)
        grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`)
        g.strokeStyle = grad
        g.stroke()
      }
    }
    g.beginPath(); for (let x = 0; x <= W; x += u) g.lineTo(x, sand + 0.3 * u + Math.sin(x / (5 * u) + tw * 2) * 0.35 * u)
    g.strokeStyle = 'rgba(223,255,246,0.7)'; g.lineWidth = 0.45 * u; g.stroke()

    life.draw(g, 'river', air)
    if (!title) {
      // Drifting leaves pass behind the rocks.
      for (let k = 0; k < 2; k++) {
        const span = W + 20 * u, lx = ((hash(k + 40) * span + tw * (2.5 + k) * u) % span) - 10 * u, ly = sand + (20 + k * 42) * u + Math.sin(tw * 1.5 + k) * u, rot = Math.sin(tw + k) * 0.3
        ellipse(g, lx, ly, 2 * u, 0.85 * u, rot); g.fillStyle = k ? '#c97a0e' : '#8aa84a'; g.fill(); g.strokeStyle = '#3a2a10'; g.lineWidth = lw * 0.5; g.stroke()
        g.beginPath(); g.moveTo(lx - 1.8 * u * Math.cos(rot), ly - 1.8 * u * Math.sin(rot)); g.lineTo(lx + 1.8 * u * Math.cos(rot), ly + 1.8 * u * Math.sin(rot)); g.strokeStyle = k ? '#8a4a08' : '#5a7a2a'; g.lineWidth = 0.2 * u; g.stroke()
      }
    }
    g.drawImage(front, 0, frontY)
    if (!title) {
      // Campfire: warm glow, curling smoke, layered flames.
      const fx = X(FIRE), fb = hz + 2 * u
      glow(g, fx, fb - 2 * u, 10 * u, '#ffb060', 0.5)
      for (let k = 0; k < 6; k++) {
        const ph = (t * 0.22 + k / 6) % 1, sx2 = fx + Math.sin(ph * 5 + t * 0.7) * 2.5 * u + ph * (4 + wind * 16) * u, sy2 = fb - (5 + ph * (20 - wind * 6)) * u, r = (1.2 + ph * 3) * u
        const a = smooth(0, 0.15, ph) * (1 - ph) * 0.5
        light(g, falloff(SMOKE), sx2, sy2, r, a)
      }
      const flare = Math.max(0, 1 - (t - flareAt) / 0.9)
      const fl = 1 + Math.sin(t * 11) * 0.1 + Math.sin(t * 17) * 0.07 + flare * 0.5
      const flame = (h: number, w: number, cols: string[], ph: number) => {
        const tipX = fx + Math.sin(t * 8 + ph) * 0.8 * u + wind * h * 0.35, tipY = fb - h
        g.beginPath(); g.moveTo(fx - w, fb); g.bezierCurveTo(fx - w * 1.1, fb - h * 0.45, tipX - w * 0.2, fb - h * 0.7, tipX, tipY); g.bezierCurveTo(tipX + w * 0.2, fb - h * 0.7, fx + w * 1.1, fb - h * 0.45, fx + w, fb); g.closePath()
        g.fillStyle = lin(g, 0, tipY, 0, fb, cols); g.fill()
      }
      flame(6 * u * fl, 1.9 * u, ['rgba(232,85,58,0.2)', '#e8553a', '#d8452a'], 0); flame(4.4 * u * fl, 1.3 * u, ['rgba(245,154,88,0.3)', '#f59a58', '#f59a58'], 1); flame(2.6 * u * fl, 0.75 * u, ['rgba(255,247,214,0.4)', '#fff3c4', '#ffe08a'], 2)
      glow(g, fx, fb - 2.5 * u, 4 * u, '#ffe08a', 0.45)
    }

    drawTouches()

    /** What taps (and fish) leave behind: rings, drops, sparks and glints. */
    function drawTouches() {
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i], age = t - r.at
        if (age > 2.2) { ripples.splice(i, 1); continue }
        if (age < 0) continue
        for (let k = 0; k < 3; k++) {
          const ph = (age - k * 0.22) / 1.5
          if (ph <= 0 || ph >= 1) continue
          const rx = (1.5 + ph * 11 * r.size) * u
          ellipse(g, r.x, r.y, rx, rx * 0.36); g.strokeStyle = rgba('#dffff6', (1 - ph) * 0.75); g.lineWidth = 0.5 * u * (1 - ph * 0.5); g.stroke()
        }
        if (reducedMotion) continue
        // A crown of drops.
        const d = age / 0.55
        if (d < 1) for (let k = 0; k < 6; k++) {
          const a = (k / 5 - 0.5) * 2.2, x = r.x + Math.sin(a) * d * 6 * r.size * u, y = r.y - Math.sin(d * Math.PI) * (5 + hash(k + r.at) * 5) * r.size * u
          ellipse(g, x, y, 0.55 * u * (1 - d * 0.5), 0.7 * u * (1 - d * 0.5)); g.fillStyle = rgba('#dffff6', 1 - d * 0.6); g.fill()
        }
        // A fish, over in a moment.
        const j = age / 0.6
        if (r.fish && j < 1) {
          const x = r.x + (j - 0.5) * 12 * u * r.fish, y = r.y - Math.sin(j * Math.PI) * 9 * u, rot = Math.atan2(-Math.cos(j * Math.PI) * 9 * Math.PI, 12) * r.fish
          g.save(); g.beginPath(); g.rect(0, 0, W, r.y + 0.5 * u); g.clip()
          g.translate(x, y); g.rotate(rot); g.scale(r.fish, 1)
          g.beginPath(); g.moveTo(-2.4 * u, 0); g.lineTo(-4.2 * u, -1.3 * u); g.lineTo(-3.8 * u, 0); g.lineTo(-4.2 * u, 1.3 * u); g.closePath(); g.fillStyle = '#c0705a'; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.6; g.stroke()
          ellipse(g, 0, 0, 2.8 * u, 1.15 * u); g.fillStyle = lin(g, 0, -1.2 * u, 0, 1.2 * u, ['#6f8a86', '#e8a890', '#ffe3cf']); g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.6; g.stroke()
          ellipse(g, 1.7 * u, -0.25 * u, 0.25 * u, 0.25 * u); g.fillStyle = INK; g.fill()
          g.restore()
        }
      }
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i], age = t - b.at, k = age / b.life
        if (k > 1) { bits.splice(i, 1); continue }
        if (k < 0) continue
        if (b.star) { sparkle(g, b.x, b.y, k * 0.2, 2.4 * u); continue }
        const x = b.x + (b.vx * age + wind * age * 6) * u, y = b.y + (b.vy * age + b.fall * age * age) * u
        ellipse(g, x, y, 0.4 * u * (1 - k * 0.5), 0.4 * u * (1 - k * 0.5)); g.fillStyle = rgba(b.color, 1 - k); g.fill()
      }
    }

    if (title) {
      // Lantern at the mine: a flickering warm light.
      const lx = X(34.5), ly = hz - 15.6 * u, flick = 0.9 + Math.sin(t * 11) * 0.06 + Math.sin(t * 5.3) * 0.04
      glow(g, lx, ly, 16 * u * flick, '#ffc870', 0.45)
      g.beginPath(); g.moveTo(lx, hz - 20 * u); g.lineTo(lx, ly - 3.4 * u); g.strokeStyle = INK; g.lineWidth = 0.25 * u; g.stroke()
      g.beginPath(); g.arc(lx, ly - 3.1 * u, 1.1 * u, Math.PI, 0); g.lineWidth = 0.3 * u; g.stroke()
      g.beginPath(); g.moveTo(lx - 1.6 * u, ly - 2.4 * u); g.lineTo(lx - 0.8 * u, ly - 3.3 * u); g.lineTo(lx + 0.8 * u, ly - 3.3 * u); g.lineTo(lx + 1.6 * u, ly - 2.4 * u); g.closePath(); g.fillStyle = '#5a3a26'; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.6; g.stroke()
      g.beginPath(); g.roundRect(lx - 1.25 * u, ly - 2.4 * u, 2.5 * u, 3.2 * u, 0.5 * u); g.fillStyle = once('lantern', () => rad(g, lx, ly - 0.6 * u, 2 * u, [[0, '#fffbe6'], [0.5, '#ffe9a8'], [1, '#f5b058']])); g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.7; g.stroke()
      g.beginPath(); g.moveTo(lx, ly - 2.3 * u); g.lineTo(lx, ly + 0.7 * u); g.strokeStyle = 'rgba(58,36,20,0.8)'; g.lineWidth = 0.25 * u; g.stroke()
      g.beginPath(); g.roundRect(lx - 1.6 * u, ly + 0.8 * u, 3.2 * u, 0.9 * u, 0.3 * u); g.fillStyle = '#5a3a26'; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.6; g.stroke()
      glow(g, lx, ly - 0.6 * u, 3.5 * u * flick, '#fff3c4', 0.5)
      life.draw(g, 'near', air)
      drawNugs(X(58.5), hz - 11 * u, Math.max(1, Math.round(u * 0.8)), calm * Math.sin(t * 1.6) * 0.06, calm * Math.sin(t * 3.2) * 0.025)
      sparkle(g, X(52), hz - 10.5 * u, (t % 2.2) / 2.2, 2.2 * u)
      sparkle(g, X(66.5), hz - 11 * u, ((t + 1.1) % 2.6) / 2.6, 2.2 * u)
      return
    }

    life.draw(g, 'near', air)
    // ---- the pan ------------------------------------------------------------------------------
    // The pan floats in the river. Shaking = the pan rocks, water sloshes, ripples spread,
    // and drops and stones fly. All of it eased with sines, so it reads as one motion.
    const cx = X(65), cy = Y(166)
    // The shake: strong at a reveal, easing to stillness over SHAKE_S seconds (sh: 1 → 0).
    const sinceShake = (t - shakeAt) / SHAKE_S
    const sh = v === 'shake' && out !== 'fool' && !reducedMotion && sinceShake < 1 ? Math.pow(1 - Math.max(0, sinceShake), 2) : 0
    const shaking = sh > 0.02
    const sw = t * 8
    const idle = reducedMotion ? 0 : 1
    const knock = Math.max(0, 1 - (t - knockAt) / 0.8) ** 2
    const tilt = sh * Math.sin(sw) * 0.08 + (1 - sh) * idle * Math.sin(t * 1.3) * 0.015 + (knock > 0 ? idle * knock * Math.sin((t - knockAt) * 16) * 0.035 : 0)
    const pcx = cx + sh * Math.sin(sw) * 2 * u
    const pcy = cy - (sh * (1 - Math.cos(sw * 2)) * u + (1 - sh) * idle * Math.sin(t * 1.6) * 0.8 * u)
    const slosh = -sh * Math.sin(sw - 0.8) * 7 * u + (1 - sh) * Math.sin(tw * 1.1) * u
    const cs = Math.cos(tilt), sn = Math.sin(tilt)
    const rp = (dx: number, dy: number): Pt => [pcx + dx * cs - dy * sn, pcy + dx * sn + dy * cs]

    // Ripples spreading from the pan, fading out. Their far edge stops below Nugs' hat (y 147), so
    // they never meet the gold pan's ripples above it.
    for (let k = 0; k < 3; k++) {
      const ph = (tw * 0.4 + k / 3) % 1, rx = (50 + ph * 20) * u, a = (1 - ph) * smooth(0, 0.12, ph) * (0.55 + 0.45 * sh)
      ellipse(g, cx, cy + 8 * u, rx, rx * 0.36); g.strokeStyle = rgba(ph < 0.5 ? '#9ff0e2' : '#5fd0c4', a); g.lineWidth = 0.45 * u; g.stroke()
    }
    // A soft shadow under the pan.
    g.save(); g.translate(cx, cy + 12 * u); g.scale(1, 0.3)
    g.fillStyle = once('panShadow', () => rad(g, 0, 0, 54 * u, [[0, 'rgba(5,38,46,0.55)'], [0.6, 'rgba(5,38,46,0.35)'], [1, 'rgba(5,38,46,0)']])); g.fillRect(-54 * u, -54 * u, 108 * u, 108 * u)
    g.restore()

    // The pan, drawn in its own rotated frame.
    g.save(); g.translate(pcx, pcy); g.rotate(tilt)
    ellipse(g, 0, 4 * u, 46 * u, 19 * u); g.fillStyle = once('panBase', () => lin(g, 0, -15 * u, 0, 23 * u, ['#5a6268', '#3e454b', '#2a3036'])); g.fill(); g.strokeStyle = '#141018'; g.lineWidth = lw; g.stroke()
    ellipse(g, 0, 0, 46 * u, 19 * u); g.fillStyle = once('panRim', () => lin(g, 0, -19 * u, 0, 19 * u, ['#b8c0c6', '#8a9298', '#6b737a', '#5a6268'])); g.fill(); g.strokeStyle = '#1e1418'; g.lineWidth = lw; g.stroke()
    g.beginPath(); g.ellipse(0, 0, 44.6 * u, 17.8 * u, 0, Math.PI * 1.08, Math.PI * 1.92); g.strokeStyle = 'rgba(240,246,250,0.75)'; g.lineWidth = 0.6 * u; g.stroke()
    ellipse(g, 0, -1.2 * u, 40 * u, 15.5 * u); g.fillStyle = once('panFloor', () => lin(g, 0, -16.7 * u, 0, 14.3 * u, ['#d0d6da', '#b0b8bd', '#9ea7ad', '#7e878d'])); g.fill()
    g.strokeStyle = 'rgba(60,66,72,0.8)'; g.lineWidth = 0.5 * u; g.beginPath(); g.ellipse(0, -1.2 * u, 40 * u, 15.5 * u, 0, 0.1, Math.PI - 0.1); g.stroke()
    for (const k of [0.84, 0.7]) {
      g.beginPath(); g.ellipse(0, -1.2 * u, 40 * u * k, 15.5 * u * k, 0, 0.25, Math.PI - 0.25); g.strokeStyle = 'rgba(90,98,104,0.6)'; g.lineWidth = 0.45 * u; g.stroke()
      g.beginPath(); g.ellipse(0, -0.7 * u, 40 * u * k, 15.5 * u * k, 0, 0.3, Math.PI - 0.3); g.strokeStyle = 'rgba(235,240,244,0.55)'; g.lineWidth = 0.3 * u; g.stroke()
    }
    // Water pooled in the pan, sloshing.
    g.save(); ellipse(g, 0, -1.2 * u, 40 * u, 15.5 * u); g.clip()
    ellipse(g, slosh, u, 29 * u, 9.5 * u); g.fillStyle = once('panWater', () => lin(g, 0, -8.5 * u, 0, 10.5 * u, ['rgba(140,230,220,0.9)', 'rgba(70,190,182,0.92)', 'rgba(40,150,148,0.95)'])); g.fill()
    g.beginPath(); g.ellipse(slosh, u, 28 * u, 9 * u, 0, Math.PI * 1.1, Math.PI * 1.9); g.strokeStyle = 'rgba(223,255,246,0.85)'; g.lineWidth = 0.45 * u; g.stroke()
    for (let k = 0; k < 3; k++) { const ph = (t * 0.8 + k * 0.33) % 1; if (ph < 0.5) { const gx = (-14 + k * 13) * u + slosh * 0.6, gy = (-2 + (k % 2) * 4) * u, w = Math.sin(ph * Math.PI) * 2.2 * u; g.beginPath(); g.moveTo(gx - w, gy); g.lineTo(gx + w, gy); g.strokeStyle = rgba('#ffffff', 0.7 * Math.sin(ph * Math.PI)); g.lineWidth = 0.35 * u; g.stroke() } }
    g.restore()
    g.restore()
    // Sunlight catching the rim.
    const [rimX, rimY] = rp(-30 * u, -12 * u)
    glow(g, rimX, rimY, 9 * u, '#fff3c4', 0.3)

    // Gravel in the pan: smooth shaded pebbles, each painted once and kept (drawn `k` times its size).
    const pebble = (x: number, y: number, s: number, seed: number, k = 1) => {
      const key2 = seed * 4096 + Math.round(s * 4)
      let art = pebbleArt.get(key2)
      if (!art) {
        art = makeCanvas(Math.ceil(s * 3.2), Math.ceil(s * 3))
        paintPebble(art.getContext('2d')!, s * 1.5, s * 1.4, s, seed)
        if (pebbleArt.size > 300) pebbleArt.clear()
        pebbleArt.set(key2, art)
      }
      g.drawImage(art, x - s * 1.5 * k, y - s * 1.4 * k, art.width * k, art.height * k)
    }
    // Each pebble keeps its own look as the gravel washes out (seeded by its place in GRAVEL).
    const pebbleSeed = (j: number) => j * 17 + 5
    const paintPebble = (g: G, x: number, y: number, s: number, seed: number) => {
      const r = rng(seed), n = 7, pts: Pt[] = []
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + r() * 0.4, q = s * (0.8 + r() * 0.25); pts.push([x + Math.cos(a) * q * 1.2, y + Math.sin(a) * q * 0.8]) }
      ellipse(g, x + 0.2 * s, y + s * 0.55, s * 1.2, s * 0.35); g.fillStyle = 'rgba(20,30,34,0.25)'; g.fill()
      blob(g, pts); g.fillStyle = rad(g, x - s * 0.45, y - s * 0.4, s * 1.6, [[0, '#cfc4ae'], [0.45, '#9a8e78'], [1, '#5e554a']]); g.fill(); g.strokeStyle = '#2a2420'; g.lineWidth = lw * 0.7; g.stroke()
    }
    const jig = (k: number) => sh * Math.sin(sw * 1.3 + k) * 1.2 * u
    // The pebbles still in the pan after this many filters (the title and result screens show none
    // of the heap: the result is a clean pan).
    const kept = v === 'result' ? 0 : PEBBLES_LEFT[stage]
    // Drawn after the silt (below), so they sit in the heap rather than under it.
    // Clipped to the inside of the pan (in its tilted frame), so pebbles near the front never draw
    // over the rim when it rocks.
    const drawKeptPebbles = () => {
      if (!kept) return
      g.save()
      g.translate(pcx, pcy); g.rotate(tilt); ellipse(g, 0, -1.2 * u, 40 * u, 15.5 * u); g.rotate(-tilt); g.translate(-pcx, -pcy)
      g.clip()
      for (let i = 0; i < kept; i++) {
        const j = GRAVEL.length - kept + i, p = GRAVEL[j]
        const [gx, gy] = rp(p[0] * u + jig(i), p[1] * u - Math.abs(jig(i + 2)))
        pebble(gx, gy, p[2] * u, pebbleSeed(j))
      }
      g.restore()
    }
    // Pebbles this filter washed out: tossed over the rim into the river during the shake.
    const wash = (t - washAt) / 1.3
    if (wash >= 0 && wash < 1 && washFrom > washTo) {
      for (let i = washTo; i < washFrom; i++) {
        const j = GRAVEL.length - washFrom + (i - washTo), p = GRAVEL[j]
        const dir = p[0] >= 0 ? 1 : -1, ph = Math.min(1, wash * (1.1 + hash(i) * 0.5))
        const [sx, sy] = rp(p[0] * u, p[1] * u)
        const x = sx + dir * ph * (22 + hash(i + 3) * 16) * u
        const y = sy - (Math.sin(ph * Math.PI) * (14 + hash(i + 7) * 10) - ph * ph * 16) * u
        g.globalAlpha = 1 - smooth(0.75, 1, ph)
        pebble(x, y, p[2] * u, pebbleSeed(j), 1 - ph * 0.2)
        g.globalAlpha = 1
      }
    }

    if (shaking) {
      g.globalAlpha = Math.min(1, sh * 1.4)
      // A drop, painted once and stamped at each size: filled with a live gradient, the first
      // shake of a visit made the GPU stop to build a new shader for it.
      const r0 = 0.9 * u, pad = 1
      const drop = once('drop', () => {
        const c = makeCanvas(Math.ceil(r0 * 2 + pad * 2), Math.ceil(r0 * 2.4 + pad * 2)), b = c.getContext('2d')!
        const x = r0 + pad, y = r0 * 1.2 + pad
        ellipse(b, x, y, r0, r0 * 1.2); b.fillStyle = rad(b, x - r0 * 0.3, y - r0 * 0.3, r0 * 1.3, [[0, '#ffffff'], [0.4, '#dffff6'], [1, 'rgba(127,227,214,0.6)']]); b.fill()
        return c
      })
      for (let k = 0; k < 8; k++) {
        const ph = (t * 0.8 + k / 8) % 1, dir = k % 2 ? 1 : -1
        const x = cx + dir * (30 + ph * 42) * u, y = cy - (4 + Math.sin(ph * Math.PI) * 36 - ph * ph * 22) * u
        const s = 1 - ph * 0.4
        g.drawImage(drop, x - (r0 + pad) * s, y - (r0 * 1.2 + pad) * s, drop.width * s, drop.height * s)
      }
      g.globalAlpha = 1
      for (const side of [-1, 1]) {
        const lift = Math.max(0, Math.sin(sw) * side) * sh
        if (lift < 0.25) continue
        const [rx, ry] = rp(side * 44 * u, 0)
        for (let i = 0; i < 6; i++) {
          const a = (i / 5 - 0.5) * 1.2, len = (3 + lift * 9) * u
          g.beginPath(); g.moveTo(rx, ry); g.quadraticCurveTo(rx + side * Math.cos(a) * len * 0.5, ry - len * 0.9, rx + side * Math.cos(a) * len * 0.85, ry - Math.abs(Math.sin(a + 0.9)) * len)
          g.strokeStyle = rgba(i % 2 ? '#dffff6' : '#9ff0e2', 0.85 * lift); g.lineWidth = 0.5 * u * lift; g.stroke()
        }
      }
    }

    const art = (key2: string, w: number, h: number, paint: (b: G) => void) => {
      let c = coinArt.get(key2)
      if (!c) { c = makeCanvas(Math.ceil(w), Math.ceil(h)); paint(c.getContext('2d')!); coinArt.set(key2, c) }
      return c
    }
    const gem = () => art('gem', 3.6 * u, 4.6 * u, (b) => {
      const x = 1.8 * u, y = 2.3 * u, w = 1.5 * u, h = 2 * u
      b.beginPath(); b.moveTo(x, y - h); b.lineTo(x + w, y - h * 0.25); b.lineTo(x, y + h); b.lineTo(x - w, y - h * 0.25); b.closePath()
      b.fillStyle = lin(b, x - w, y - h, x + w, y + h, ['#ffffff', '#bff0ff', '#4aa8d8']); b.fill(); b.strokeStyle = 'rgba(30,70,100,0.7)'; b.lineWidth = 0.3 * u; b.stroke()
    })
    const coin = (cols: string[], faced: boolean) => art(`coin:${cols[1]}:${faced}`, 3.8 * u, 3.8 * u, (b) => {
      ellipse(b, 1.9 * u, 1.9 * u, 1.6 * u, 1.6 * u); b.fillStyle = faced ? lin(b, 0.3 * u, 0.3 * u, 3.5 * u, 3.5 * u, cols.slice(0, 3)) : cols[3]; b.fill(); b.strokeStyle = cols[4]; b.lineWidth = 0.3 * u; b.stroke()
      if (faced) { ellipse(b, 1.9 * u, 1.9 * u, 1.1 * u, 1.1 * u); b.strokeStyle = cols[4]; b.globalAlpha = 0.35; b.lineWidth = 0.2 * u; b.stroke() }
    })

    // ---- Nugs and the outcome -----------------------------------------------------------------
    const k = Math.max(2, Math.round(u * 1.4))
    const [nbx, nby] = rp(0, 2 * u)
    if (frame) { frame.nugs = [nbx, nby]; frame.nugsSize = 16 * k }
    if (v === 'result' && out === 'gold') {
      const hop = calm * Math.pow(Math.abs(Math.sin(t * 2.6)), 1.5) * 5 * u
      const aura = { diamond: '#d6f6ff', platinum: '#eeeaff', golden: '#ffe9a0', silver: '#f4f8fb', bronze: '#f0c890', copper: '#ffc8a0', fool: '#ffe9a0' }[look]
      glow(g, nbx, nby - 8 * k - hop, 18 * k, aura, 0.75)
      drawNugs(nbx, nby - hop, k, calm * Math.sin(t * 2.6) * 0.05, calm * Math.sin(t * 5.2) * 0.03)
      for (let i = 0; i < 6; i++) { const a = t * 1.2 + i / 6 * Math.PI * 2; sparkle(g, nbx + Math.cos(a) * 12 * k, nby - 8 * k - hop + Math.sin(a) * 8 * k, ((t * 1.3 + i * 0.37) % 1.2) / 1.2, 2.6 * u) }
      if (!reducedMotion && look === 'diamond') {
        // A perfect pan: a slow rain of glittering gems.
        const n = Math.round(30 * W / (130 * u))
        for (let i = 0; i < n; i++) {
          const x = hash(i + 1) * (W - 4 * u), spd = (20 + hash(i + 5) * 22) * u
          const y = ((t * spd + hash(i + 9) * H) % (H + 10 * u)) - 5 * u
          const spin = Math.cos(t * 4 + i), w = Math.max(0.2, Math.abs(spin)) * 1.5 * u, h = 2 * u
          g.drawImage(gem(), x - w - 0.3 * u, y - h - 0.3 * u, w * 2 + 0.6 * u, h * 2 + 0.6 * u)
          if (spin > 0.7) sparkle(g, x, y - 0.5 * u, ((t * 2 + i * 0.3) % 1), 2 * u)
        }
      }
      // Golden and Platinum Pans: a rain of coins in their metal.
      const COIN = look === 'platinum' ? ['#ffffff', '#d8d8ec', '#8a8cb0', '#9a9cc0', 'rgba(60,60,90,0.8)', '#f4f2ff'] : ['#fff3b0', '#f2b325', '#b8650a', '#c97a0e', 'rgba(90,50,8,0.8)', '#fff3c4']
      if (!reducedMotion && (look === 'golden' || look === 'platinum')) {
        const n = Math.round(26 * W / (130 * u))
        for (let i = 0; i < n; i++) {
          const x = hash(i + 1) * (W - 4 * u), spd = (28 + hash(i + 5) * 28) * u
          const y = ((t * spd + hash(i + 9) * H) % (H + 10 * u)) - 5 * u
          const spin = Math.cos(t * 5 + i), w = Math.max(0.15, Math.abs(spin)) * 1.6 * u
          g.drawImage(coin(COIN, spin > 0), x - w - 0.3 * u, y - 1.9 * u, w * 2 + 0.6 * u, 3.8 * u)
          if (spin > 0.6) glow(g, x - w * 0.3, y - 0.5 * u, 1.6 * u, COIN[5], 0.5)
        }
      }
    } else if (out === 'fool') {
      drawNugs(nbx, nby, k, calm * Math.sin(t * 0.9) * 0.03, 0)
      // A small rain cloud over Nugs.
      const ccx = nbx + 10 * u + Math.sin(t * 0.8) * 1.5 * u, ccy = nby - 19 * k
      g.beginPath(); for (const [dx, dy, r] of [[-5, 0.6, 3.6], [0, -1.2, 4.6], [5.2, 0.4, 3.6]]) { g.moveTo(ccx + dx * u + r * u, ccy + dy * u); g.ellipse(ccx + dx * u, ccy + dy * u, r * u, r * 0.75 * u, 0, 0, Math.PI * 2) }
      g.fillStyle = lin(g, 0, ccy - 5 * u, 0, ccy + 3 * u, ['#c0c0cc', '#9a9aa8', '#7a7a8a']); g.fill()
      g.strokeStyle = 'rgba(140,220,210,0.85)'; g.lineWidth = 0.35 * u
      for (let i = 0; i < 6; i++) { const ph = (t * 1.6 + i / 6) % 1, x = ccx - 6 * u + i * 2.4 * u, y = ccy + (3 + ph * 9) * u; g.globalAlpha = 1 - ph; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 0.4 * u, y + 1.4 * u); g.stroke() }
      g.globalAlpha = 1
    } else {
      drawNugs(nbx, nby - sh * Math.abs(Math.sin(sw)) * 1.2 * u, k, sh * (tilt * 1.6 + Math.sin(sw * 0.5) * 0.04) + (1 - sh) * calm * Math.sin(t * 1.4) * 0.04, sh * Math.sin(sw * 2) * 0.03 + (1 - sh) * calm * Math.sin(t * 2.8) * 0.02)
      // Once the pan settles, the uncovered gold catches the light: more glints the more is showing.
      if (!shaking && v !== 'result' && stage > 0) {
        for (let i = 0; i < stage; i++) {
          const ph = ((t * 0.5 + i * 0.37) % 1.6) / 1.6
          sparkle(g, nbx + (hash(i + 31) - 0.5) * 12 * k, nby - (2 + hash(i + 41) * 12) * k, ph, 1.8 * u)
        }
      }
    }

    // The heap over Nugs: the same warm sand as the riverbank, wet and darker, a low mound spread
    // across the pan floor, lit from the sun at the upper right, half sunk in the pan's water.
    // Each filter washes it lower and narrower.
    if (v !== 'result' && silt > 0.01) {
      const f = silt / SILT[0]
      // In whole pixels, so the heap is re-traced and repainted only when it visibly moves (not every frame of a shake or settle).
      const crest = Math.round(2 * u - silt * 16 * k + sh * Math.sin(sw * 2) * 0.7 * u)
      const halfW = Math.round((15 + 19 * f) * u)
      const edge = 5 * u // where the heap meets the pan floor at its sides
      // Its foot follows the pan floor in front, curving up to the sides so a small heap is still a rounded mound.
      const bowl = (x: number) => -1.2 * u + 15.5 * u * 0.85 * Math.sqrt(Math.max(0, 1 - (x / (40 * u)) ** 2))
      const floor = (x: number) => edge + (bowl(x) - edge) * Math.sqrt(Math.max(0, 1 - (x / halfW) ** 2)) * (0.6 + 0.4 * f)
      const dome = (x: number) => Math.max(0, 1 - (x / halfW) ** 2) ** 0.75
      const top = (x: number) => edge - (edge - crest) * dome(x) + (Math.sin(x / u * 0.35 + 1.3) * 0.6 + Math.sin(x / u * 0.9) * 0.25) * u * dome(x)
      // Sample the outline on a fixed grid (every 0.5 units) plus the two ends, so the ripples along
      // the crest stay put while the heap shrinks instead of shimmering with a moving sample grid.
      const xs: number[] = [-halfW]
      for (let x = Math.ceil(-halfW / (0.5 * u)) * 0.5 * u; x < halfW; x += 0.5 * u) xs.push(x)
      xs.push(halfW)
      // The outline, traced once for each shape (it holds still whenever the pan does).
      const pathKey = `${crest}:${halfW}:${u}`
      if (!heapPath || heapPathKey !== pathKey) {
        const p = new Path2D()
        p.moveTo(xs[0], top(xs[0]))
        for (const x of xs) p.lineTo(x, top(x))
        for (let n = xs.length - 1; n >= 0; n--) p.lineTo(xs[n], Math.max(top(xs[n]), floor(xs[n])))
        p.closePath()
        heapPath = p; heapPathKey = pathKey
      }
      const hp = heapPath
      // The sand itself is painted once for each height and reused until it changes.
      const hx = 41 * u, hy = 20 * u + SILT[0] * 16 * k, key2 = `${crest}:${halfW}:${u}`
      if (!heapArt || heapKey !== key2) {
        if (!heapArt || heapArt.width !== Math.ceil(hx * 2) || heapArt.height !== Math.ceil(hy + 20 * u)) heapArt = makeCanvas(Math.ceil(hx * 2), Math.ceil(hy + 20 * u))
        const b = heapArt.getContext('2d')!
        b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, heapArt.width, heapArt.height); b.translate(hx, hy)
        b.lineCap = 'round'; b.lineJoin = 'round'
        paintHeap(b)
        heapKey = key2
      }
      function paintHeap(b: G) {
        b.save(); ellipse(b, 0, -1.2 * u, 40 * u, 15.5 * u); b.clip()
        // A soft shadow on the pan floor, cast away from the sun.
        ellipse(b, -3 * u, edge + 1.5 * u, halfW * 1.05, 4.5 * u); b.fillStyle = 'rgba(25,45,50,0.2)'; b.fill()
        // Wet riverbank sand: sunlit at the upper right, darker and wetter toward the waterline.
        b.fillStyle = lin(b, halfW * 0.6, crest, -halfW * 0.5, edge + 5 * u, ['#e2bc78', '#c99a5c', '#a07a46', '#7c5e38']); b.fill(hp)
        b.save(); b.clip(hp)
        b.fillStyle = rad(b, halfW * 0.35, crest + 2 * u, halfW * 0.9, [[0, 'rgba(255,228,168,0.38)'], [1, 'rgba(255,228,168,0)']]); b.fillRect(-halfW, crest - 2 * u, halfW * 2, 30 * u)
        // Shade where Nugs sits in the sand.
        b.fillStyle = rad(b, 0, crest + 1.5 * u, 9 * k, [[0, 'rgba(60,38,18,0.38)'], [1, 'rgba(60,38,18,0)']]); b.fillRect(-halfW, crest - 4 * u, halfW * 2, 30 * u)
        // Grains (the sandbank's own speckle) and a few flecks of gold. Anchored across the full
        // width of the starting heap: as it shrinks, grains past its edge are simply washed away.
        for (let n = 0; n < 90; n++) {
          const [x, y] = grainAt(n)
          if (Math.abs(x) > halfW * 0.97) continue
          const gold = n % 13 === 0, r = (gold ? 0.5 : 0.22 + hash(n + 7) * 0.3) * u
          ellipse(b, x, y, r * 1.3, r); b.fillStyle = gold ? '#ffd34d' : n % 3 === 0 ? 'rgba(70,50,30,0.55)' : n % 3 === 1 ? 'rgba(140,100,55,0.55)' : 'rgba(250,225,170,0.6)'; b.fill()
        }
        b.restore()
        addGrainTo(b)
        // The crest: a soft sandy edge, and sun along its right side.
        b.beginPath(); xs.forEach((x, n) => b[n ? 'lineTo' : 'moveTo'](x, top(x)))
        b.strokeStyle = 'rgba(90,60,30,0.45)'; b.lineWidth = lw * 0.55; b.stroke()
        b.beginPath(); xs.filter((x) => x >= -halfW * 0.1 && x <= halfW * 0.85).forEach((x, n) => b[n ? 'lineTo' : 'moveTo'](x, top(x) + 0.45 * u))
        b.strokeStyle = 'rgba(255,238,196,0.5)'; b.lineWidth = 0.45 * u; b.stroke()
        b.restore()
      }
      function addGrainTo(b: G) { b.save(); b.clip(hp); addGrain(b, -halfW, crest - 4 * u, halfW * 2, 34 * u); b.restore() }
      function grainAt(n: number): Pt {
        const x = (hash(n + 101) - 0.5) * 2 * 34 * u * 0.96, t0y = top(x) + 0.5 * u
        return [x, t0y + hash(n + 131) * Math.max(0, floor(x) - t0y)]
      }
      g.save(); g.translate(pcx, pcy); g.rotate(tilt)
      g.drawImage(heapArt, -hx, -hy)
      // The pan's water laps the bottom of the heap: wet sand darkens into a teal tint below the
      // waterline (deepening toward the floor), with a bright line where the water meets it.
      ellipse(g, 0, -1.2 * u, 40 * u, 15.5 * u); g.clip()
      g.clip(hp)
      for (let n = 0; n < 90; n += 13) {
        const ph = (t * 0.7 + n * 0.13) % 2
        if (shaking || ph >= 0.5) continue
        const [x, y] = grainAt(n)
        if (Math.abs(x) <= halfW * 0.97) sparkle(g, x, y, ph / 0.5, 1.4 * u)
      }
      const wl = 0.8 * u + slosh * 0.12
      g.fillStyle = lin(g, 0, wl - 0.3 * u, 0, edge + 8 * u, ['rgba(52,150,148,0)', 'rgba(52,150,148,0.3)', 'rgba(40,120,122,0.42)'])
      g.fillRect(-halfW, wl - 0.3 * u, halfW * 2, 30 * u)
      ellipse(g, slosh, u, 29 * u, 9.5 * u); g.clip()
      g.beginPath(); for (let x = -halfW; x <= halfW; x += halfW / 20) g[x === -halfW ? 'moveTo' : 'lineTo'](x, wl + Math.sin(x / u * 0.8 + t * 2.4) * 0.25 * u)
      g.strokeStyle = 'rgba(223,255,246,0.65)'; g.lineWidth = 0.4 * u; g.stroke()
      g.restore()
    }
    drawKeptPebbles()
  }

  /** What is at a point of the canvas (canvas pixels), or null before the first frame. */
  function hit(x: number, y: number): Thing | null {
    const f = frame
    if (!f) return null
    const { u, X, hz, sand, W } = f
    const near = (cx: number, cy: number, r: number) => Math.hypot(x - cx, y - cy) < r * u
    if (f.birds.some((b) => b && near(b[0], b[1], 6))) return 'bird'
    if (Math.abs(x - f.nugs[0]) < f.nugsSize * 0.45 && y < f.nugs[1] && y > f.nugs[1] - f.nugsSize * 0.95) return 'nugs'
    if (f.title) {
      if (x > X(71.5) && x < X(83) && y > hz - 13 * u && y < hz + 5 * u) return 'tools'
      if (x > X(42) && x < X(47) && y > hz - 17 * u && y < hz + 1.5 * u) return 'tools'
      if (x > X(47) && x < X(71.5) && y > hz - 15 * u && y < hz + 6 * u) return 'cart'
      if (x > X(-3) && x < X(42) && y > hz - 36 * u && y < hz + 3 * u) return 'mine'
      if (x > X(82) && x < X(100) && y > hz - 16 * u && y < hz + 3 * u) return 'cactus'
    } else {
      const ex = (x - X(65)) / (46 * u), ey = (y - (f.oy + 166 * u + 2 * u)) / (21 * u)
      if (ex * ex + ey * ey < 1) return 'pan'
      if (Math.abs(x - X(FIRE)) < 5 * u && y > hz - 8 * u && y < hz + 5 * u) return 'fire'
      if (Math.abs(x - X(20)) < 8 * u && y > hz - 10 * u && y < hz + 3 * u) return 'tent'
      if (Math.abs(x - (W - 30 * u)) < 4 * u && y > hz - 8 * u && y < hz + 3 * u) return 'cactus'
    }
    if (near(X(10), sand + 9 * u, 6) || near(W - 14 * u, sand + 14 * u, 7) || near(X(30), sand + 22 * u, 4)) return 'rock'
    if (y > sand) return 'water'
    if (y > hz) return 'sand'
    const s2 = f.title ? 1 : 0.55
    if ((x < 28 * u || x > W - 22 * u) && y > hz - 70 * s2 * u) return 'cliff'
    return 'sky'
  }

  /** Taps the scene: things ripple, spark, hop and scatter. Returns what was tapped and where (as a stereo pan). */
  function poke(x: number, y: number): { thing: Thing; pan: number } | null {
    const thing = hit(x, y), f = frame
    if (!thing || !f) return null
    const at = clock(), { u } = f
    const burst = (n: number, color: string, spread: number, lift: number, fall: number, life: number) => {
      if (!f.still) for (let i = 0; i < n; i++) bits.push({ x, y, vx: (Math.random() - 0.5) * spread, vy: -lift * (0.4 + Math.random() * 0.6), at, life: life * (0.6 + Math.random() * 0.4), color, star: false, fall })
    }
    switch (thing) {
      case 'water': ripples.push({ x, y, at, size: 1, fish: 0 }); break
      case 'rock': burst(5, '#dffff6', 16, 14, 30, 0.6); break
      case 'pan': knockAt = at; break
      case 'nugs': hopAt = at; bits.push({ x: f.nugs[0] + f.nugsSize * 0.3, y: f.nugs[1] - f.nugsSize * 0.8, vx: 0, vy: 0, at, life: 0.5, color: '', star: true, fall: 0 }); break
      case 'fire': flareAt = at; burst(16, '#ffd27a', 12, 26, 4, 1.2); break
      case 'cart': for (let i = 0; i < 4; i++) bits.push({ x: x + (Math.random() - 0.5) * 9 * u, y: y + (Math.random() - 0.5) * 5 * u, vx: 0, vy: 0, at: at + i * 0.08, life: 0.5, color: '', star: true, fall: 0 }); break
      case 'tools': burst(6, '#fff3c4', 20, 12, 26, 0.45); break
      case 'sand': burst(7, '#ecc884', 14, 10, 30, 0.6); break
      case 'cliff': burst(6, '#b24c2c', 8, 2, 34, 1); break
      case 'cactus': burst(3, '#eef6d0', 14, 8, 24, 0.6); break
      case 'mine': burst(5, '#c9a46a', 8, 1, 14, 1); break
      case 'bird': startle.forEach((_, k) => { const b = f.birds[k]; if (b && Math.hypot(x - b[0], y - b[1]) < 14 * u) startle[k] = at }); break
    }
    if (ripples.length > 24) ripples.shift()
    if (bits.length > 160) bits.splice(0, bits.length - 160)
    return { thing, pan: Math.max(-1, Math.min(1, (x / f.W) * 2 - 1)) }
  }

  /** A fish jumps somewhere in view of the pan. Returns where (as a stereo pan). */
  function fish(): number | null {
    const f = frame
    if (!f || document.hidden) return null
    for (let tries = 0; tries < 12; tries++) {
      const x = (0.06 + Math.random() * 0.88) * f.waterW, y = f.sand + (8 + Math.random() * 34) * f.u
      const ex = (x - f.X(65)) / (54 * f.u), ey = (y - (f.oy + 168 * f.u)) / (30 * f.u)
      if (y > f.H - 4 * f.u || (!f.title && ex * ex + ey * ey < 1)) continue
      ripples.push({ x, y, at: clock(), size: 0.8, fish: Math.random() < 0.5 ? -1 : 1 })
      return Math.max(-1, Math.min(1, (x / f.W) * 2 - 1))
    }
    return null
  }

  /** Starts one of the random events now (for checking how it looks). */
  function happen(kind: Event) {
    if (lastAir) life.start(kind, lastAir)
  }

  return { draw, hit, poke, fish, happen }
}

export type SceneRenderer = ReturnType<typeof createSceneRenderer>
