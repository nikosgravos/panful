// Chunky pixel-art icons on a 9 × 9 grid ('X' is a filled pixel), in the manner of Krillion.

const GEAR = [
  '....X....',
  '.X.XXX.X.',
  '..XXXXX..',
  '.XXX.XXX.',
  'XXX...XXX',
  '.XXX.XXX.',
  '..XXXXX..',
  '.X.XXX.X.',
  '....X....',
]

const SPEAKER_ON = [
  '....X....',
  '...XX..X.',
  'XXXXX...X',
  'XXXXX.X.X',
  'XXXXX.X.X',
  'XXXXX.X.X',
  'XXXXX...X',
  '...XX..X.',
  '....X....',
]

const SPEAKER_OFF = [
  '....X....',
  '...XX....',
  'XXXXX....',
  'XXXXX.X.X',
  'XXXXX..X.',
  'XXXXX.X.X',
  'XXXXX....',
  '...XX....',
  '....X....',
]

/** One icon: a rect per run of filled pixels in a row, in currentColor, with crisp edges. */
function PixelIcon({ rows, size }: { rows: string[]; size: number }) {
  const runs: { x: number; y: number; w: number }[] = []
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== 'X') continue
      let w = 1
      while (row[x + w] === 'X') w++
      runs.push({ x, y, w })
      x += w - 1
    }
  })
  return (
    <svg aria-hidden width={size} height={size} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" fill="currentColor">
      {runs.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} />
      ))}
    </svg>
  )
}

export function GearIcon({ size }: { size: number }) {
  return <PixelIcon rows={GEAR} size={size} />
}

export function SpeakerIcon({ on, size }: { on: boolean; size: number }) {
  return <PixelIcon rows={on ? SPEAKER_ON : SPEAKER_OFF} size={size} />
}
