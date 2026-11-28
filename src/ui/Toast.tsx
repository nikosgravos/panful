import { ring } from './pixel'

/** A brief pixel note, e.g. for features that aren't in the demo. */
export function Toast({ message }: { message: string | null }) {
  return (
    <div role="status" aria-live="polite" className="toast">
      {message && (
        <span style={{ padding: '6px 10px', background: '#2a1a14', color: '#fbe8c0', fontSize: 12, letterSpacing: 1, boxShadow: ring(2, '#e8d3a8') }}>{message}</span>
      )}
    </div>
  )
}
