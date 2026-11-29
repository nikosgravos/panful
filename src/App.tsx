import { useReducer } from 'react'
import { TODAY } from './content'
import { GameRuleError, abandonSalvage, commitAnswer, repan, revealNext, salvage, stakeClaim, startGame, summarize, type GameState } from './engine'
import type { SceneVariant } from './scene/drawScene'
import { Scene } from './scene/Scene'
import { Claim } from './screens/Claim'
import { Pan } from './screens/Pan'
import { Result } from './screens/Result'
import { Shake } from './screens/Shake'
import { Title } from './screens/Title'

// Screen state machine: title → pan → shake ×5 (with salvages) → claim → result → title.

type Screen = 'title' | 'pan' | 'shake' | 'claim' | 'result'

interface AppState {
  screen: Screen
  game: GameState
}

type Action =
  | { type: 'start' }
  | { type: 'commit'; answerId: string }
  // `at` = log length when the move was made, so a double click or a late timer can't act twice.
  | { type: 'hold'; at: number }
  | { type: 'repan'; at: number; answerId: string }
  | { type: 'salvage'; at: number; answerId: string }
  | { type: 'time-out'; at: number }
  | { type: 'to-claim' }
  | { type: 'stake'; answerId: string }
  | { type: 'finish' }
  | { type: 'camp' }

const ctx = TODAY

function reducer(state: AppState, action: Action): AppState {
  const { screen, game } = state
  const fresh = 'at' in action && action.at === game.log.length
  try {
    switch (action.type) {
      case 'start':
        return { screen: 'pan', game: startGame(ctx) }
      case 'commit':
        // Dropping it in locks the answer and shakes the first filter.
        return screen === 'pan' ? { screen: 'shake', game: revealNext(commitAnswer(game, ctx, action.answerId), ctx) } : state
      case 'hold':
        return screen === 'shake' && fresh ? { screen, game: revealNext(game, ctx) } : state
      case 'repan':
        return screen === 'shake' && fresh ? { screen, game: revealNext(repan(game, ctx, action.answerId), ctx) } : state
      case 'salvage':
        return screen === 'shake' && fresh ? { screen, game: salvage(game, ctx, action.answerId) } : state
      case 'time-out':
        return screen === 'shake' && fresh ? { screen, game: abandonSalvage(game) } : state
      case 'to-claim':
        return screen === 'shake' && game.status === 'claim' ? { screen: 'claim', game } : state
      case 'stake':
        return screen === 'claim' ? { screen, game: stakeClaim(game, ctx, action.answerId) } : state
      case 'finish':
        return game.status === 'done' ? { screen: 'result', game } : state
      case 'camp':
        return { screen: 'title', game: startGame(ctx) }
    }
  } catch (e) {
    // The UI only offers legal moves; anything else (a stale click) is ignored.
    if (e instanceof GameRuleError) return state
    throw e
  }
}

const SCENE_FOR: Record<Screen, SceneVariant> = { title: 'title', pan: 'pan', shake: 'shake', claim: 'pan', result: 'result' }

export default function App() {
  const [{ screen, game }, dispatch] = useReducer(reducer, { screen: 'title', game: startGame(ctx) })
  const sum = summarize(game, ctx)
  const nugs = sum.tier ?? sum.onTrackFor
  const at = game.log.length

  return (
    <div className="layout">
      <div className="layout-scene">
        <Scene variant={SCENE_FOR[screen]} outcome={nugs === 'fool' ? 'fool' : 'gold'} nugs={nugs} />
      </div>
      <div className="layout-ui" key={screen}>
        {screen === 'title' && <Title puzzle={ctx.puzzle} onStart={() => dispatch({ type: 'start' })} />}
        {screen === 'pan' && <Pan ctx={ctx} game={game} onCommit={(answerId) => dispatch({ type: 'commit', answerId })} />}
        {screen === 'shake' && (
          <Shake
            key={game.revealed}
            ctx={ctx}
            game={game}
            onHold={() => dispatch({ type: 'hold', at })}
            onRepan={(answerId) => dispatch({ type: 'repan', at, answerId })}
            onSalvage={(answerId) => dispatch({ type: 'salvage', at, answerId })}
            onTimeOut={() => dispatch({ type: 'time-out', at })}
            onClaim={() => dispatch({ type: 'to-claim' })}
            onFinish={() => dispatch({ type: 'finish' })}
          />
        )}
        {screen === 'claim' && <Claim ctx={ctx} game={game} onStake={(answerId) => dispatch({ type: 'stake', answerId })} onFinish={() => dispatch({ type: 'finish' })} />}
        {screen === 'result' && <Result ctx={ctx} game={game} onBack={() => dispatch({ type: 'camp' })} />}
      </div>
    </div>
  )
}
