import { ring } from './pixel'

/** A brief pixel note, e.g. for features that aren't in the demo. */
export function Toast({ message }: { message: string | null }) {
  return (
    <div role="status" aria-live="polite" style={{ position: 'absolute', top: 488, left: 0, right: 0, zIndex: 5, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      {message && (
        <span style={{ padding: '6px 10px', background: '#2a1a14', color: '#fbe8c0', fontSize: 12, letterSpacing: 1, boxShadow: ring(2, '#e8d3a8') }}>{message}</span>
      )}
    </div>
  )
}
