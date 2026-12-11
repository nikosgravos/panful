/**
 * A pan seen from the river bank, drawn like the scene (dark outline, flat shading): steel rim, sand
 * inside, a dark vein with gold in the middle. `empty`: a used pan, washed out to wet steel.
 */
export function MiniPan({ empty = false }: { empty?: boolean }) {
  return (
    <svg width={34} height={21} viewBox="0 0 28 17" aria-hidden="true">
      <ellipse cx={14} cy={10} rx={12.8} ry={6.6} fill="#2a1408" />
      <ellipse cx={14} cy={9.6} rx={12.6} ry={6.6} fill="#5e676d" />
      <ellipse cx={14} cy={8.4} rx={12.6} ry={6.6} fill="#c9d0d4" stroke="#2a1408" strokeWidth={1.4} />
      {empty ? (
        <ellipse cx={14} cy={8.9} rx={9.4} ry={4.4} fill="#7d8a90" stroke="#6a757b" strokeWidth={0.8} />
      ) : (
        <>
          <ellipse cx={14} cy={8.9} rx={9.4} ry={4.4} fill="#c9a86a" stroke="#8a6a3a" strokeWidth={0.8} />
          <ellipse cx={14} cy={9.3} rx={4.4} ry={2.1} fill="#3a3027" />
          <circle cx={12.4} cy={9.1} r={0.9} fill="#ffd34d" />
          <circle cx={15.3} cy={9.7} r={0.8} fill="#ffe98a" />
          <circle cx={14.4} cy={8.5} r={0.6} fill="#ffd34d" />
        </>
      )}
      <path d="M4 6.2 Q14 0.9 24 6.2" fill="none" stroke="#f4f7f8" strokeWidth={1} strokeLinecap="round" opacity={0.9} />
    </svg>
  )
}
