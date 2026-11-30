import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../ui/hooks'
import type { NugsVariant } from './nugs'
import { createSceneRenderer, sceneLabel, type SceneOutcome, type SceneRenderer, type SceneVariant } from './drawScene'

/** Frames per second. The scene is drawn with the browser's vector canvas, so this stays cheap. */
const FPS = 60
const FPS_REDUCED = 20
/** Render at the device's pixel density, capped at this many pixels on very large screens. */
const MAX_PIXELS = 2_600_000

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

  // Match the canvas buffer to its on-screen size at the device's pixel density.
  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    const fit = () => {
      const { width, height } = cv.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / Math.max(1, width * height)))
      cv.width = Math.max(4, Math.round(width * dpr))
      cv.height = Math.max(4, Math.round(height * dpr))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(cv)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    // One renderer per mounted canvas, so the clock and cached background survive prop changes.
    rendererRef.current ??= createSceneRenderer()
    const renderer = rendererRef.current
    const interval = 1000 / (reducedMotion ? FPS_REDUCED : FPS)
    let raf = 0
    let last = -Infinity
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (now - last < interval - 2) return
      last = now
      try {
        renderer.draw(cv, { variant, outcome, nugs, reducedMotion, stage, shakeKey, ...(layout && { shift: layout.shift * (cv.width / Math.max(1, cv.clientWidth)), reserve: layout.reserve * (cv.width / Math.max(1, cv.clientWidth)) }) })
      } catch (e) {
        if (import.meta.env.DEV) console.error(e)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [variant, outcome, nugs, reducedMotion, layout, stage, shakeKey])

  return (
    <div role="img" aria-label={sceneLabel(variant)} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#0d5460' }}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  )
}
