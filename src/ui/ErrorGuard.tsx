import { Component, type ReactNode } from 'react'
import { darkButton, label } from './pixel'

// If anything on screen throws, React would unmount the whole game and leave the bare page colour.
// Instead: say so, show the error (so it can be reported), and offer a fresh start.

interface State {
  error: Error | null
}

export class ErrorGuard extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('PANFUL crashed:', error)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div role="alert" style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, background: '#1a0f0b', color: '#fbe8c0', textAlign: 'center' }}>
        <p style={{ ...label('#ffd34d', 18), margin: 0 }}>The sluice jammed</p>
        <p style={{ margin: 0, maxWidth: 420, font: '400 16px/1.3 monospace', opacity: 0.8, wordBreak: 'break-word' }}>{error.message}</p>
        <button type="button" onClick={() => location.reload()} style={{ ...darkButton, height: 40, padding: '0 18px', fontSize: 18 }}>
          Back to camp
        </button>
      </div>
    )
  }
}
