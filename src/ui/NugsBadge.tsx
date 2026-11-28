import { NUGS, type NugsVariant } from '../scene/nugs'

/** Nugs as a crisp pixel SVG, in the look for a finish (golden, silver, copper, fool's gold). */
export function NugsBadge({ variant, size = 64, label }: { variant: NugsVariant; size?: number; label: string }) {
  const { sprite, palette } = NUGS[variant]
  const runs: { x: number; y: number; w: number; c: string }[] = []
  sprite.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      let n = 1
      while (x + n < row.length && row[x + n] === row[x]) n++
      if (row[x] !== '.') runs.push({ x, y, w: n, c: palette[row[x]] })
      x += n
    }
  })
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className="nugs-badge" style={{ display: 'block' }}>
      {runs.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </svg>
  )
}
