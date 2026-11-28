import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../ui/hooks'
import type { NugsVariant } from './nugs'
import { createSceneRenderer, sceneLabel, type SceneOutcome, type SceneRenderer, type SceneVariant } from './drawScene'

/** Frames per second: smooth motion while keeping the software renderer cheap. */
const FPS = 30
const FPS_REDUCED = 15
/** The art buffer is near screen resolution, capped at this many pixels on large screens. */
const MAX_PIXELS = 900_000
const pixelSize = (w: number, h: number) => Math.max(1, Math.sqrt((w * h) / MAX_PIXELS))

export interface SceneProps {
  variant?: SceneVariant
  outcome?: SceneOutcome
  nugs?: NugsVariant
}

/** The animated scene. Fills its parent at any size. */
export function Scene({ variant = 'title', outcome = 'gold', nugs = 'golden' }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<SceneRenderer | null>(null)
  const reducedMotion = useReducedMotion()

  // Match the canvas buffer to its on-screen size.
  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    const fit = () => {
      const { width, height } = cv.getBoundingClientRect()
      const ps = pixelSize(width, height)
      cv.width = Math.max(4, Math.round(width / ps))
      cv.height = Math.max(4, Math.round(height / ps))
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
        renderer.draw(cv, { variant, outcome, nugs, reducedMotion })
      } catch (e) {
        if (import.meta.env.DEV) console.error(e)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [variant, outcome, nugs, reducedMotion])

  return (
    <div role="img" aria-label={sceneLabel(variant)} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#0d5460' }}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%', imageRendering: 'pixelated' }} />
    </div>
  )
}
