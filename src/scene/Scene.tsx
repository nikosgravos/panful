import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../ui/hooks'
import { createSceneRenderer, sceneLabel, type SceneOutcome, type SceneRenderer, type SceneVariant } from './drawScene'

const FRAME_MS = 83 // ~12 fps, as in the design
/** CSS pixels per art pixel. Grows on very large screens to keep the buffer cheap to draw. */
const pixelSize = (w: number) => Math.max(2, Math.ceil(w / 1200))

export interface SceneProps {
  variant?: SceneVariant
  outcome?: SceneOutcome
}

/** The animated pixel-art background. Fills its parent at any size. */
export function Scene({ variant = 'title', outcome = 'gold' }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<SceneRenderer | null>(null)
  const reducedMotion = useReducedMotion()

  // Match the canvas buffer to its on-screen size.
  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    const fit = () => {
      const { width, height } = cv.getBoundingClientRect()
      const ps = pixelSize(width)
      cv.width = Math.max(4, Math.ceil(width / ps))
      cv.height = Math.max(4, Math.ceil(height / ps))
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
    let dead = false
    let timer: number | undefined
    const loop = () => {
      if (dead) return
      try {
        renderer.draw(cv, { variant, outcome, reducedMotion })
      } catch (e) {
        if (import.meta.env.DEV) console.error(e)
      }
      timer = window.setTimeout(loop, FRAME_MS)
    }
    loop()
    return () => {
      dead = true
      window.clearTimeout(timer)
    }
  }, [variant, outcome, reducedMotion])

  return (
    <div role="img" aria-label={sceneLabel(variant)} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#0d5460' }}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%', imageRendering: 'pixelated' }} />
    </div>
  )
}
