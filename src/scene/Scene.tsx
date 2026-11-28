import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../ui/hooks'
import { SCENE_H, SCENE_W, createSceneRenderer, sceneLabel, type SceneOutcome, type SceneRenderer, type SceneVariant } from './drawScene'

const FRAME_MS = 83 // ~12 fps, as in the design

export interface SceneProps {
  variant?: SceneVariant
  outcome?: SceneOutcome
}

/** The animated pixel-art background. Fills its parent (a 130:281 portrait box). */
export function Scene({ variant = 'title', outcome = 'gold' }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<SceneRenderer | null>(null)
  const reducedMotion = useReducedMotion()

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
    <div role="img" aria-label={sceneLabel(variant)} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#0d5460' }}>
      <canvas ref={canvasRef} width={SCENE_W} height={SCENE_H} style={{ display: 'block', width: '100%', height: '100%', imageRendering: 'pixelated' }} />
    </div>
  )
}
