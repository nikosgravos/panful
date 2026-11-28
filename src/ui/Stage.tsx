import type { ReactNode } from 'react'
import { ARTBOARD_H, ARTBOARD_W, useArtboardScale } from './hooks'
import { FONT } from './pixel'

/**
 * Centers the 390×844 phone artboard in the window, scaled up by whole numbers where it fits
 * (and scaled down to fit on screens smaller than the artboard).
 */
export function Stage({ children }: { children: ReactNode }) {
  const scale = useArtboardScale()
  return (
    <div className="stage">
      <div style={{ position: 'relative', flex: 'none', width: ARTBOARD_W * scale, height: ARTBOARD_H * scale }}>
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: ARTBOARD_W,
            height: ARTBOARD_H,
            overflow: 'hidden',
            transform: scale === 1 ? undefined : `scale(${scale})`,
            transformOrigin: '0 0',
            background: '#0d5460',
            fontFamily: FONT.silk,
            color: '#fbe8c0',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
