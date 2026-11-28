import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../ui/hooks'
import { createSceneRenderer, sceneLabel, type SceneOutcome, type SceneRenderer, type SceneVariant } from './drawScene'

/** Frames per second: smooth motion while keeping the renderer cheap. */
const FPS = 30
const FPS_REDUCED = 15
/** Target art height in pixels: every screen shows the scene at about this resolution. */
const ART_HEIGHT = 440
/** Whole screen pixels per art pixel, so every art pixel is the same crisp block. */
const pixelSize = (h: number) => Math.max(1, Math.round(h / ART_HEIGHT))

export interface SceneProps {
  variant?: SceneVariant
  outcome?: SceneOutcome
}

/** The animated pixel-art scene. Fills its parent at any size. */
export function Scene({ variant = 'title', outcome = 'gold' }: SceneProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<SceneRenderer | null>(null)
  const reducedMotion = useReducedMotion()

  // Size the art buffer from the box, and the canvas to an exact multiple of it.
  useEffect(() => {
    const box = boxRef.current, cv = canvasRef.current
    if (!box || !cv) return
    const fit = () => {
      const { width, height } = box.getBoundingClientRect()
      const ps = pixelSize(height)
      cv.width = Math.max(4, Math.ceil(width / ps))
      cv.height = Math.max(4, Math.ceil(height / ps))
      cv.style.width = `${cv.width * ps}px`
      cv.style.height = `${cv.height * ps}px`
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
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
        renderer.draw(cv, { variant, outcome, reducedMotion })
      } catch (e) {
        if (import.meta.env.DEV) console.error(e)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [variant, outcome, reducedMotion])

  return (
    <div ref={boxRef} role="img" aria-label={sceneLabel(variant)} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#0d5460' }}>
      <canvas ref={canvasRef} style={{ position: 'absolute', left: 0, bottom: 0, display: 'block', imageRendering: 'pixelated' }} />
    </div>
  )
}
