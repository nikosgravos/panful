import { useEffect, useReducer, useState } from 'react'
import { TODAY } from './content'
import { GameRuleError, commitAnswer, isOver, repan, revealNext, startGame, type GameState } from './engine'
import type { SceneVariant } from './scene/drawScene'
import { Scene } from './scene/Scene'
import { Pan } from './screens/Pan'
import { Result } from './screens/Result'
import { Shake } from './screens/Shake'
import { Title } from './screens/Title'
import { Toast } from './ui/Toast'

// Screen state machine: title → pan → shake ×N → result → title.

type Screen = 'title' | 'pan' | 'shake' | 'result'

interface AppState {
  screen: Screen
  game: GameState
}

type Action =
  | { type: 'start' }
  | { type: 'commit'; answerId: string }
  // `at` = reveals seen when the button was pressed, so a double click can't skip a reveal.
  | { type: 'hold'; at: number }
  | { type: 'repan'; at: number; answerId: string }
  | { type: 'finish' }
  | { type: 'camp' }

const ctx = TODAY

function reducer(state: AppState, action: Action): AppState {
  const { screen, game } = state
  try {
    switch (action.type) {
      case 'start':
        return { screen: 'pan', game: startGame(ctx) }
      case 'commit':
        // Dropping it in locks the answer and shakes the first filter.
        return screen === 'pan' ? { screen: 'shake', game: revealNext(commitAnswer(game, ctx, action.answerId), ctx) } : state
      case 'hold':
        return screen === 'shake' && game.revealed === action.at ? { screen, game: revealNext(game, ctx) } : state
      case 'repan':
        return screen === 'shake' && game.revealed === action.at ? { screen, game: revealNext(repan(game, ctx, action.answerId), ctx) } : state
      case 'finish':
        return screen === 'shake' && isOver(game) ? { screen: 'result', game } : state
      case 'camp':
        return { screen: 'title', game: startGame(ctx) }
    }
  } catch (e) {
    // The UI only offers legal moves; anything else (a stale click) is ignored.
    if (e instanceof GameRuleError) return state
    throw e
  }
}

const SCENE_FOR: Record<Screen, SceneVariant> = { title: 'title', pan: 'pan', shake: 'shake', result: 'result' }

export default function App() {
  const [{ screen, game }, dispatch] = useReducer(reducer, { screen: 'title', game: startGame(ctx) })
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 1800)
    return () => window.clearTimeout(id)
  }, [toast])

  return (
    <div className="layout">
      <div className="layout-scene">
        <Scene variant={SCENE_FOR[screen]} outcome={game.status === 'survived' ? 'gold' : 'fool'} />
      </div>
      <div className="layout-ui">
        {screen === 'title' && (
          <>
            <Title puzzle={ctx.puzzle} onStart={() => dispatch({ type: 'start' })} onSoon={(feature) => setToast(`${feature.toUpperCase()} · COMING SOON`)} />
            <Toast message={toast} />
          </>
        )}
        {screen === 'pan' && <Pan ctx={ctx} onCommit={(answerId) => dispatch({ type: 'commit', answerId })} />}
        {screen === 'shake' && (
          <Shake
            key={game.revealed}
            ctx={ctx}
            game={game}
            onHold={() => dispatch({ type: 'hold', at: game.revealed })}
            onRepan={(answerId) => dispatch({ type: 'repan', at: game.revealed, answerId })}
            onFinish={() => dispatch({ type: 'finish' })}
          />
        )}
        {screen === 'result' && <Result ctx={ctx} game={game} onBack={() => dispatch({ type: 'camp' })} />}
      </div>
    </div>
  )
}
