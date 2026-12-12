import { useEffect, useRef, useState } from 'react'
import { sound } from '../audio/sound'
import { soundstage } from '../audio/soundstage'
import { useReducedMotion } from '../ui/hooks'
import { onFrame, pace } from '../ui/ticker'
import { sceneAnchor } from './anchor'
import type { NugsVariant } from './nugs'
import { createSceneRenderer, sceneLabel, type SceneOutcome, type SceneRenderer, type SceneVariant } from './drawScene'

/** Frames per second. The scene is drawn with the browser's vector canvas, so this stays cheap. */
const FPS = 60
const FPS_REDUCED = 20
/** Render at the device's pixel density, capped at this many pixels on very large screens. */
const MAX_PIXELS = 2_600_000
/**
 * And at most 2 device pixels per CSS pixel: a 3× phone (iPhone) otherwise redraws about 2.6 million
 * pixels a frame for a picture that looks the same at 2×, and its animations stutter.
 */
const MAX_DENSITY = 2
/**
 * On a device that can't keep up, the picture is drawn at this many pixels instead, then half as
 * often (and the gold pan's water with it, on the same frames: ticker.ts `pace`).
 */
const LEAN_PIXELS = 1_300_000
/** Stepping down: when more than this many of 150 frames (2.5 s) come late. */
const LATE_LIMIT = 25

/** A touch counts as a tap (and pokes the scene) only if it moves at most this many CSS px, for at most this long. */
const TAP_SLOP = 10
const TAP_MS = 500

/** The bare scene, not a panel or control over it: the canvas, or the empty layout boxes above it. */
const BACKDROP = /\b(layout|layout-ui|layout-gap|layout-col|layout-scene|nugget)\b/
const isBackdrop = (el: EventTarget | null) => el instanceof HTMLCanvasElement || (el instanceof HTMLElement && el.tagName === 'DIV' && BACKDROP.test(el.className))

export interface SceneProps {
  variant?: SceneVariant
  outcome?: SceneOutcome
  nugs?: NugsVariant
  /** Wide screens: draw the pan `shift` CSS px left of centre, leaving `reserve` px for the UI column. */
  layout?: { shift: number; reserve: number }
  /** Filters revealed so far (0–5): how much of the gravel and silt is washed out. */
  stage?: number
  /** Changes on each reveal: the pan shakes for a moment, then settles. */
  shakeKey?: number
}

/** The animated scene. Fills its parent at any size. */
export function Scene({ variant = 'title', outcome = 'gold', nugs = 'golden', layout, stage = 0, shakeKey }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<SceneRenderer | null>(null)
  const reducedMotion = useReducedMotion()
  // 0 full quality, 1 fewer pixels, 2 also 30 frames a second. Only ever steps down.
  const [lean, setLean] = useState(0)
  // The canvas's CSS width, kept up to date by the resize observer: reading it every frame would make
  // the browser recompute the page's layout first, sixty times a second.
  const cssWidth = useRef(1)

  // Match the canvas buffer to its on-screen size at the device's pixel density.
  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    const fit = () => {
      const { width, height } = cv.getBoundingClientRect()
      cssWidth.current = Math.max(1, width)
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DENSITY, Math.sqrt((lean ? LEAN_PIXELS : MAX_PIXELS) / Math.max(1, width * height)))
      const w = Math.max(4, Math.round(width * dpr)), h = Math.max(4, Math.round(height * dpr))
      // Setting a size clears the canvas, even to the same size.
      if (cv.width !== w) cv.width = w
      if (cv.height !== h) cv.height = h
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(cv)
    return () => ro.disconnect()
  }, [lean])

  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    // One renderer per mounted canvas, so the clock and cached background survive prop changes.
    rendererRef.current ??= createSceneRenderer()
    const renderer = rendererRef.current
    const fps = reducedMotion ? FPS_REDUCED : lean > 1 ? FPS / 2 : FPS
    pace.half = lean > 1
    let last = -Infinity
    // How long frames really take, measured over a couple of seconds at a time.
    let frames = 0, late = 0
    const frame = (now: number) => {
      const gap = now - last
      last = now
      // (A long gap is a hidden tab or a loading hitch, not a slow picture.)
      if (!reducedMotion && lean < 2 && gap < 120) {
        frames++
        if (gap > (1000 / fps) * 1.6) late++
        if (frames >= 150) {
          if (late > LATE_LIMIT) setLean(lean + 1)
          frames = late = 0
        }
      }
      try {
        const k = cv.width / cssWidth.current
        // Only a round stands the river pan on the dock (the value is kept between rounds, so the scene doesn't redraw its background as one round gives way to the next).
        const floor = sceneAnchor.floor === null || (variant !== 'pan' && variant !== 'shake') ? undefined : sceneAnchor.floor * k
        renderer.draw(cv, { variant, outcome, nugs, reducedMotion, stage, shakeKey, floor, ...(layout && { shift: layout.shift * k, reserve: layout.reserve * k }) })
      } catch (e) {
        if (import.meta.env.DEV) console.error(e)
      }
    }
    return onFrame(fps, frame)
  }, [variant, outcome, nugs, reducedMotion, layout, stage, shakeKey, lean])

  // Tapping the scene: the river splashes, the fire flares, birds scatter. Purely decorative, so it
  // never takes a press from the controls, which sit above the scene. A mouse pokes as it presses;
  // a finger only on a real tap (lifted where it touched down, soon after), so scrolling the page
  // with a swipe never splashes the river.
  useEffect(() => {
    const at = (e: PointerEvent) => {
      const cv = canvasRef.current, box = cv?.getBoundingClientRect()
      if (!cv || !box || !isBackdrop(e.target)) return null
      const k = cv.width / Math.max(1, box.width)
      return [(e.clientX - box.left) * k, (e.clientY - box.top) * k] as const
    }
    const poke = (e: PointerEvent) => {
      const p = at(e)
      const poked = p ? rendererRef.current?.poke(...p) : null
      if (poked) sound.cue({ cue: 'poke', ...poked })
    }
    // The finger down that may yet be a tap.
    let press: { id: number; x: number; y: number; t: number } | null = null
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      if (e.pointerType === 'mouse') return poke(e)
      press = isBackdrop(e.target) && e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null
    }
    const up = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return
      const tap = Math.hypot(e.clientX - press.x, e.clientY - press.y) <= TAP_SLOP && e.timeStamp - press.t <= TAP_MS
      press = null
      if (tap) poke(e)
    }
    const cancel = () => {
      press = null
    }
    const move = (e: PointerEvent) => {
      if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) press = null
      if (e.pointerType !== 'mouse') return
      const p = at(e), thing = p ? rendererRef.current?.hit(...p) : null
      if (e.target instanceof HTMLElement && isBackdrop(e.target)) e.target.style.cursor = thing && !['sky', 'sand', 'cliff', 'water'].includes(thing) ? 'pointer' : ''
    }
    document.addEventListener('pointerdown', down)
    document.addEventListener('pointerup', up)
    document.addEventListener('pointercancel', cancel)
    document.addEventListener('scroll', cancel, { capture: true, passive: true })
    document.addEventListener('pointermove', move, { passive: true })
    soundstage.fish = () => rendererRef.current?.fish() ?? null
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('pointerup', up)
      document.removeEventListener('pointercancel', cancel)
      document.removeEventListener('scroll', cancel, { capture: true })
      document.removeEventListener('pointermove', move)
      soundstage.fish = () => null
    }
  }, [])

  return (
    <div role="img" aria-label={sceneLabel(variant)} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#0d5460' }}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  )
}
