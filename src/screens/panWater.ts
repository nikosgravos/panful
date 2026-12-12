// The moving water in the gold pan (GoldPan in Play.tsx), drawn on two canvases instead of animated
// SVG. Animating parts of an SVG makes the browser restyle, repaint and re-rasterise the whole pan
// (its masked sand textures and curved text included) on every display frame, which phones can't
// keep up with. Here the pan's SVG layers stay still and are rasterised once; only these strokes
// are redrawn, on the shared frame clock (ticker.ts).
//
// Each effect keeps the timings, easings, delays, transform origins and colours of the CSS
// animation it replaced, in the pan's viewBox units (400 × 408). Every line is solid, as on the
// river pan in the scene.
//
//   ripples  behind the pan: three solid rings spreading from it
//   surface  over the water: gold flecks in the vein (under the water's tint), the sun glittering in
//            a column, sparkles, the water's edge sloshing, and foam along the waterline outside

import { useEffect, useRef, type RefObject } from 'react'
import { onFrame, pace } from '../ui/ticker'

/** A canvas's area in viewBox units: x, y, width, height. */
export type Box = readonly [number, number, number, number]
const VIEW_W = 400
const VIEW_H = 408

/** How far the ripples grow past the pan's rim before they fade: a ring of 202 units scaled up to this. */
const RIPPLE_SCALE = 1.08
/** The ripples' reach: 202 × RIPPLE_SCALE units around 200, 208 scaled about 200, 205, plus the line. */
export const RIPPLE_BOX: Box = [-19, -12, 438, 440]
/** The lowest the ripples reach (viewBox units): the pan is sized so this stays above Nugs' hat. */
export const RIPPLE_BOTTOM = 428
/** Everything on the surface stays inside the pan's own box (the foam's outer edge reaches y 407). */
export const SURFACE_BOX: Box = [-4, -4, 408, 416]

/** CSS placing a canvas over its box, as a share of the pan. */
export function boxStyle([x, y, w, h]: Box) {
  return { left: `${(x / VIEW_W) * 100}%`, top: `${(y / VIEW_H) * 100}%`, width: `${(w / VIEW_W) * 100}%`, height: `${(h / VIEW_H) * 100}%` }
}

// ---- timing, as CSS does it ---------------------------------------------------------------

/** cubic-bezier(x1, 0, x2, 1)-style easing, solved for x as CSS does. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  const sy = (t: number) => ((ay * t + by) * t + cy) * t
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x
      if (Math.abs(err) < 1e-6) return sy(t)
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= err / d
    }
    // Bisection if Newton's method stalls.
    let lo = 0, hi = 1
    t = x
    for (let i = 0; i < 30; i++) {
      const v = sx(t)
      if (Math.abs(v - x) < 1e-6) break
      if (v < x) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return sy(t)
  }
}
const easeInOut = bezier(0.42, 0, 0.58, 1)
const easeOut = bezier(0, 0, 0.58, 1)

/** Progress (0–1) through the current iteration of an infinite animation, `delay` seconds in (CSS's negative delays start it part-way). */
const phase = (t: number, dur: number, delay = 0) => {
  const x = (t - delay) / dur
  return x - Math.floor(x)
}
/** Keyframes [offset, value] with one easing between each pair, sampled at progress p. */
function keyed(p: number, frames: readonly (readonly [number, number])[], ease: (x: number) => number) {
  for (let i = 1; i < frames.length; i++) {
    const [o1, v1] = frames[i]
    if (p <= o1) {
      const [o0, v0] = frames[i - 1]
      return v0 + (v1 - v0) * ease(o1 > o0 ? (p - o0) / (o1 - o0) : 1)
    }
  }
  return frames[frames.length - 1][1]
}
const linear = (x: number) => x

// ---- the pan's geometry (Play.tsx) --------------------------------------------------------
const C = 200
const BODY = 6
const FLOOR = 185
const rad = (deg: number) => (deg * Math.PI) / 180

/** The low sun glittering on the far side of the water: short strokes in a column, narrowing toward you. [x, y, half-length] */
const GLITTER: readonly [number, number, number][] = Array.from({ length: 9 }, (_, row) => {
  const y = 24 + row * 5, w = 17 - row * 1.3
  return [0, 1, 2].map((s) => [196 + (s - 1) * w * 1.15 + Math.sin(row * 1.7) * 3, y, w * 0.3] as [number, number, number])
}).flat()
/** Where the sun sparkles on the ripples now and then. */
const SPARKLES: readonly [number, number][] = [[118, 150], [272, 118], [146, 292], [292, 262], [228, 214], [92, 238]]
/** The gold flecks in the black sand of the vein. [x, y, r] */
const FLECKS: readonly [number, number, number][] = [[C - 22, C - 14, 1.3], [C + 17, C - 26, 1.1], [C + 26, C + 12, 1.3], [C - 8, C + 27, 1.1]]

// ---- drawing ------------------------------------------------------------------------------
type G = CanvasRenderingContext2D

/** '#rrggbb' as [r, g, b]. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const RIPPLE_FROM = rgb('#9ff0e2'), RIPPLE_TO = rgb('#5fd0c4')

/** Three solid rings spreading from under the pan (6.6 s each, linear, 2.2 s apart), as the river pan's. */
function drawRipples(g: G, t: number) {
  g.lineWidth = 1.6
  for (let k = 0; k < 3; k++) {
    const p = phase(t, 6.6, -k * 2.2)
    const opacity = keyed(p, [[0, 0], [0.12, 0.75], [0.8, 0]], linear)
    if (opacity <= 0) continue
    const scale = 1 + (RIPPLE_SCALE - 1) * p
    const m = Math.min(1, p / 0.55)
    const [r, gg, b] = RIPPLE_FROM.map((c, i) => Math.round(c + (RIPPLE_TO[i] - c) * m))
    g.save()
    // transform-origin 200 205, about a ring centred at 200 208.
    g.translate(200, 205); g.scale(scale, scale); g.translate(-200, -205)
    g.globalAlpha = opacity
    g.strokeStyle = `rgb(${r},${gg},${b})`
    g.beginPath(); g.arc(C, C + 8, 202, 0, Math.PI * 2); g.stroke()
    g.restore()
  }
}

/** The water's tint over the vein's flecks: the pan's water and the sunset on it (gp-water, gp-sky over the floor's 186-unit circle). */
function waterOver(g: G) {
  const top = C - (FLOOR + 1), bottom = C + (FLOOR + 1)
  const water = g.createLinearGradient(0, top, 0, bottom)
  water.addColorStop(0, 'rgba(140,230,220,0.1)'); water.addColorStop(0.55, 'rgba(70,190,182,0.16)'); water.addColorStop(1, 'rgba(40,150,148,0.3)')
  const sky = g.createLinearGradient(0, top, 0, bottom)
  sky.addColorStop(0, 'rgba(255,158,120,0.5)'); sky.addColorStop(0.3, 'rgba(255,200,144,0.14)'); sky.addColorStop(0.5, 'rgba(255,200,144,0)')
  return [water, sky] as const
}

export interface Flecks {
  /** When the flecks' twinkle started (performance.now() seconds), or null when hidden. */
  since: number | null
  /** When the struck gold started fading in over them (it's opaque once in), or null. */
  goldAt: number | null
}

/**
 * The surface, in the order the SVG drew it: foam on the pan's waterline (it sits outside the
 * floor, where nothing else overlaps it), the vein's flecks under the water's tint, then the
 * glitter, sparkles and sloshing edge on top.
 */
function drawSurface(g: G, t: number, now: number, flecks: Flecks, reduced: boolean, tint: readonly [CanvasGradient, CanvasGradient]) {
  g.lineCap = 'round'
  // Foam: a solid line on the waterline, shimmering softly every 5 s.
  g.strokeStyle = `rgba(223,255,246,${(0.65 + 0.15 * Math.sin(phase(t, 5) * Math.PI * 2)).toFixed(3)})`; g.lineWidth = 1.6
  g.beginPath(); g.arc(C, C + BODY + 1, 199.2, 0, Math.PI * 2); g.stroke()

  // Flecks: the old .vein .flecks twinkle (2.6 s), fading under the struck gold as it comes in.
  if (flecks.since !== null) {
    let o = keyed(phase(now - flecks.since, 2.6), [[0, 0.45], [0.45, 1], [1, 0.45]], easeInOut)
    if (flecks.goldAt !== null) o *= 1 - easeOut((now - flecks.goldAt - 0.3) / 0.5)
    if (o > 0) {
      g.save()
      g.globalAlpha = o; g.fillStyle = '#ffd34d'
      const dots = new Path2D()
      for (const [x, y, r] of FLECKS) { dots.moveTo(x + r, y); dots.arc(x, y, r, 0, Math.PI * 2) }
      g.fill(dots)
      // The water lies over them: tint just the flecks (source-atop keeps their own opacity).
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop'
      g.clip(dots)
      for (const fill of tint) { g.fillStyle = fill; g.fillRect(C - 40, C - 40, 80, 80) }
      g.restore()
    }
  }

  // Glitter: the old .glitter lines, each fading 0.15 → 1 → 0.15 over 2.4 s.
  g.strokeStyle = '#fff6cc'; g.lineWidth = 2.2
  GLITTER.forEach(([x, y, w], i) => {
    g.globalAlpha = keyed(phase(t, 2.4, -((i * 0.37) % 2.4)), [[0, 0.15], [0.5, 1], [1, 0.15]], easeInOut)
    g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.stroke()
  })
  g.globalAlpha = 1

  // Sparkles: the old .sparkles lines (hidden with reduced motion), opening and fading every 5.4 s.
  if (!reduced) {
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.3
    SPARKLES.forEach(([x, y], i) => {
      const p = phase(t, 5.4, -i * 0.9)
      if (p >= 0.3) return
      const o = keyed(p, [[0, 0], [0.15, 0.75], [0.3, 0]], easeInOut)
      const sx = keyed(p, [[0, 0.2], [0.15, 1], [0.3, 0.2]], easeInOut)
      if (o <= 0) return
      g.save()
      g.globalAlpha = o
      g.translate(x, y); g.scale(sx, 1)
      g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.stroke()
      g.restore()
    })
  }

  // The water's edge sloshing: the old .slosh, rocking ±5° (and ∓1 unit) every 5.5 s, back and forth.
  const iter = (t / 5.5) | 0, p = phase(t, 5.5), k = easeInOut(iter % 2 ? 1 - p : p)
  g.save()
  g.translate(C, C); g.rotate(rad(-5 + 10 * k)); g.translate(0, 1 - 2 * k); g.translate(-C, -C)
  g.strokeStyle = 'rgba(223,255,246,0.85)'; g.lineWidth = 1.8
  g.beginPath(); g.arc(C, C, FLOOR - 6, rad(198), rad(342)); g.stroke()
  g.strokeStyle = 'rgba(223,255,246,0.4)'; g.lineWidth = 1.2
  g.beginPath(); g.arc(C, C, FLOOR - 13, rad(214), rad(296)); g.stroke()
  g.strokeStyle = 'rgba(223,255,246,0.3)'
  g.beginPath(); g.arc(C, C, FLOOR - 5, rad(30), rad(150)); g.stroke()
  g.restore()
}

// ---- the hook -----------------------------------------------------------------------------

/** A canvas over a box of the pan, kept at the screen's pixel density. */
interface Layer {
  ref: RefObject<HTMLCanvasElement | null>
  box: Box
  /** Device pixels per viewBox unit, and where the canvas starts (device pixels from the pan's corner). */
  u: number
  left: number
  top: number
}

/**
 * Draws the pan's moving water on its two canvases while the pan is on screen. `flecks` is read
 * each frame, so it can change without restarting anything.
 */
export function usePanWater(pan: RefObject<HTMLElement | null>, ripples: RefObject<HTMLCanvasElement | null>, surface: RefObject<HTMLCanvasElement | null>, flecks: RefObject<Flecks>, reduced: boolean) {
  const start = useRef(0)
  useEffect(() => {
    const el = pan.current
    if (!el) return
    start.current ||= performance.now() / 1000
    const layers: Layer[] = [RIPPLE_BOX, SURFACE_BOX].map((box, i) => ({ ref: i ? surface : ripples, box, u: 1, left: 0, top: 0 }))
    // Match each canvas to its box at the screen's pixel density (up to 2×), on whole pixels from the
    // pan's corner: up to 2× its pixels fall exactly on the SVG layers' pixels, with no resampling.
    const fit = () => {
      // At most 2 device pixels per CSS pixel: on 3× phones the soft water looks the same at less than half the work.
      const dpr = Math.min(2, window.devicePixelRatio || 1), u = (el.getBoundingClientRect().width * dpr) / VIEW_W
      for (const layer of layers) {
        const cv = layer.ref.current
        if (!cv || !(u > 0)) continue
        const [x, y, w, h] = layer.box
        const left = Math.floor(x * u), top = Math.floor(y * u)
        const pw = Math.max(1, Math.ceil((x + w) * u) - left), ph = Math.max(1, Math.ceil((y + h) * u) - top)
        if (cv.width !== pw) cv.width = pw
        if (cv.height !== ph) cv.height = ph
        Object.assign(cv.style, { left: `${left / dpr}px`, top: `${top / dpr}px`, width: `${pw / dpr}px`, height: `${ph / dpr}px` })
        Object.assign(layer, { u, left, top })
      }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    let tint: readonly [CanvasGradient, CanvasGradient] | null = null
    const draw = (ms: number) => {
      const now = ms / 1000, t = now - start.current
      for (const { ref, u, left, top } of layers) {
        const cv = ref.current, g = cv?.getContext('2d')
        if (!cv || !g) continue
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, cv.width, cv.height)
        g.setTransform(u, 0, 0, u, -left, -top)
        try {
          if (ref === ripples) drawRipples(g, t)
          else drawSurface(g, t, now, flecks.current, reduced, (tint ??= waterOver(g)))
        } catch (e) {
          if (import.meta.env.DEV) console.error(e)
        }
      }
    }
    // 60 frames a second, or 30 with the scene on a device that can't keep up (on the scene's frames).
    const stopFull = onFrame(60, (ms) => !pace.half && draw(ms))
    const stopHalf = onFrame(30, (ms) => pace.half && draw(ms))
    return () => {
      stopFull()
      stopHalf()
      ro.disconnect()
    }
  }, [pan, ripples, surface, flecks, reduced])
}
