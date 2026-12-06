import { useEffect, useRef, useState } from 'react'
import { sound } from '../audio/sound'
import { soundstage } from '../audio/soundstage'
import { FINE_POINTER, useReducedMotion } from '../ui/hooks'
import { onFrame } from '../ui/ticker'
import { sceneAnchor } from './anchor'
import type { NugsVariant } from './nugs'
import { createSceneRenderer, sceneLabel, type SceneOutcome, type SceneRenderer, type SceneVariant } from './drawScene'

/** Frames per second. The scene is drawn with the browser's vector canvas, so this stays cheap. */
const FPS = 60
const FPS_REDUCED = 20
/** Render at the device's pixel density, capped at this many pixels on very large screens. */
const MAX_PIXELS = 2_600_000
/** On a device that can't keep up, the picture is drawn at this many pixels instead, then half as often. */
const LEAN_PIXELS = 1_300_000
/**
 * Phones draw the scene at full rate only for a while after something happens (a pan, a reveal, a
 * new screen, a tap) and at half rate otherwise: the water and clouds drift slowly enough, and it
 * halves the work while the player reads and types. Half rate shares its frames with the gold
 * pan's water (panWater.ts), so the phone wakes for both at once.
 */
const LIVELY_MS = 2500
const SLOW_WHEN_IDLE = !FINE_POINTER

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
  const livelyUntil = useRef(0)

  // Match the canvas buffer to its on-screen size at the device's pixel density.
  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    const fit = () => {
      const { width, height } = cv.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt((lean ? LEAN_PIXELS : MAX_PIXELS) / Math.max(1, width * height)))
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
    const slows = SLOW_WHEN_IDLE && fps === FPS
    // Something changed (that's why this ran): full rate for a while.
    livelyUntil.current = performance.now() + LIVELY_MS
    let last = -Infinity
    // How long frames really take, measured over a couple of seconds at a time.
    let frames = 0, late = 0
    const frame = (now: number) => {
      const gap = now - last
      last = now
      // (A long gap is a hidden tab or a loading hitch, not a slow picture.)
      if (!reducedMotion && lean < 2 && gap < 120) {
        frames++
        const interval = slows && now >= livelyUntil.current ? 2000 / FPS : 1000 / fps
        if (gap > interval * 1.6) late++
        if (frames >= 150) {
          if (late > 75) setLean(lean + 1)
          frames = late = 0
        }
      }
      try {
        const k = cv.width / Math.max(1, cv.clientWidth)
        // Only a round stands the river pan on the dock (the value is kept between rounds, so the scene doesn't redraw its background as one round gives way to the next).
        const floor = sceneAnchor.floor === null || (variant !== 'pan' && variant !== 'shake') ? undefined : sceneAnchor.floor * k
        renderer.draw(cv, { variant, outcome, nugs, reducedMotion, stage, shakeKey, floor, ...(layout && { shift: layout.shift * (cv.width / Math.max(1, cv.clientWidth)), reserve: layout.reserve * (cv.width / Math.max(1, cv.clientWidth)) }) })
      } catch (e) {
        if (import.meta.env.DEV) console.error(e)
      }
    }
    if (!slows) return onFrame(fps, frame)
    const stopFast = onFrame(FPS, (now) => now < livelyUntil.current && frame(now))
    const stopSlow = onFrame(FPS / 2, (now) => now >= livelyUntil.current && frame(now))
    return () => {
      stopFast()
      stopSlow()
    }
  }, [variant, outcome, nugs, reducedMotion, layout, stage, shakeKey, lean])

  // Tapping the scene: the river splashes, the fire flares, birds scatter. Purely decorative, so it
  // never takes a press from the controls, which sit above the scene.
  useEffect(() => {
    const at = (e: PointerEvent) => {
      const cv = canvasRef.current, box = cv?.getBoundingClientRect()
      if (!cv || !box || !isBackdrop(e.target)) return null
      const k = cv.width / Math.max(1, box.width)
      return [(e.clientX - box.left) * k, (e.clientY - box.top) * k] as const
    }
    const down = (e: PointerEvent) => {
      const p = at(e)
      const poked = p && e.button === 0 ? rendererRef.current?.poke(...p) : null
      if (poked) {
        sound.cue({ cue: 'poke', ...poked })
        livelyUntil.current = performance.now() + LIVELY_MS
      }
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const p = at(e), thing = p ? rendererRef.current?.hit(...p) : null
      if (e.target instanceof HTMLElement && isBackdrop(e.target)) e.target.style.cursor = thing && !['sky', 'sand', 'cliff', 'water'].includes(thing) ? 'pointer' : ''
    }
    document.addEventListener('pointerdown', down)
    document.addEventListener('pointermove', move, { passive: true })
    soundstage.fish = () => rendererRef.current?.fish() ?? null
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('pointermove', move)
      soundstage.fish = () => null
    }
  }, [])

  return (
    <div role="img" aria-label={sceneLabel(variant)} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#0d5460' }}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
      <div className="crt" aria-hidden />
    </div>
  )
}
