import { useEffect, useReducer } from 'react'
import { loadPuzzle, todaysPuzzle } from './content'
import { GameRuleError, commitAnswer, giveUp, repan, revealNext, salvage, stakeClaim, startGame, summarize, walkAway, type GameState, type Puzzle, type PuzzleContext } from './engine'
import type { SceneVariant } from './scene/drawScene'
import { Scene } from './scene/Scene'
import { Archive } from './screens/Archive'
import { Claim } from './screens/Claim'
import { Pan } from './screens/Pan'
import { Result } from './screens/Result'
import { Shake } from './screens/Shake'
import { Title } from './screens/Title'
import { WIDE_LAYOUT, useNow, useWide } from './ui/hooks'

// Screen state machine: title (or archive → title) → pan → shake ×5 (with rescues) → claim → result → title.

type Screen = 'title' | 'archive' | 'pan' | 'shake' | 'claim' | 'result'

interface AppState {
  screen: Screen
  /** The puzzle on the title screen or being played (today's unless picked from the archive). */
  puzzle: Puzzle
  /** Its pool, bound to it, once loaded. */
  ctx: PuzzleContext | null
  loadError: string | null
  game: GameState
}

type Action =
  | { type: 'loaded'; ctx: PuzzleContext }
  | { type: 'load-failed'; puzzleId: string; error: string }
  | { type: 'archive' }
  | { type: 'choose'; puzzle: Puzzle }
  | { type: 'start' }
  // `ms` = time the player took over the answer, for the pay clock.
  | { type: 'commit'; answerId: string; ms: number }
  // `at` = log length when the move was made, so a double click or a late timer can't act twice.
  | { type: 'hold'; at: number; ms: number }
  | { type: 'repan'; at: number; answerId: string; ms: number }
  | { type: 'salvage'; at: number; answerId: string; ms: number }
  | { type: 'give-up'; at: number }
  | { type: 'to-claim' }
  | { type: 'stake'; answerId: string }
  | { type: 'walk' }
  | { type: 'finish' }
  | { type: 'camp'; today: Puzzle }

const atTitle = (puzzle: Puzzle, keep: AppState | null): AppState => {
  const ctx = keep?.ctx?.puzzle.id === puzzle.id ? keep.ctx : null
  return { screen: 'title', puzzle, ctx, loadError: null, game: startGame({ puzzle }) }
}

function reducer(state: AppState, action: Action): AppState {
  const { screen, game, ctx } = state
  const fresh = 'at' in action && action.at === game.log.length
  try {
    switch (action.type) {
      case 'loaded':
        return action.ctx.puzzle.id === state.puzzle.id ? { ...state, ctx: action.ctx, loadError: null } : state
      case 'load-failed':
        return action.puzzleId === state.puzzle.id ? { ...state, loadError: action.error } : state
      case 'archive':
        return screen === 'title' ? { ...state, screen: 'archive' } : state
      case 'choose':
        return atTitle(action.puzzle, state)
      case 'camp':
        return atTitle(action.today, state)
      case 'finish':
        return game.status === 'done' ? { ...state, screen: 'result' } : state
    }
    if (!ctx) return state
    switch (action.type) {
      case 'start':
        return screen === 'title' ? { ...state, screen: 'pan', game: startGame(ctx) } : state
      case 'commit':
        // Dropping it in locks the answer and shakes the first filter.
        return screen === 'pan' ? { ...state, screen: 'shake', game: revealNext(commitAnswer(game, ctx, action.answerId), ctx, action.ms) } : state
      case 'hold':
        return screen === 'shake' && fresh ? { ...state, game: revealNext(game, ctx, action.ms) } : state
      case 'repan':
        return screen === 'shake' && fresh ? { ...state, game: revealNext(repan(game, ctx, action.answerId), ctx, action.ms) } : state
      case 'salvage':
        return screen === 'shake' && fresh ? { ...state, game: salvage(game, ctx, action.answerId, action.ms) } : state
      case 'give-up':
        return screen === 'shake' && fresh ? { ...state, game: giveUp(game) } : state
      case 'to-claim':
        return screen === 'shake' && game.status === 'claim' ? { ...state, screen: 'claim' } : state
      case 'stake':
        return screen === 'claim' ? { ...state, game: stakeClaim(game, ctx, action.answerId) } : state
      case 'walk':
        return screen === 'claim' ? { ...state, game: walkAway(game, ctx) } : state
    }
  } catch (e) {
    // The UI only offers legal moves; anything else (a stale click) is ignored.
    if (e instanceof GameRuleError) return state
    throw e
  }
  return state
}

const SCENE_FOR: Record<Screen, SceneVariant> = { title: 'title', archive: 'title', pan: 'pan', shake: 'shake', claim: 'pan', result: 'result' }

export default function App() {
  const [state, dispatch] = useReducer(reducer, null, () => atTitle(todaysPuzzle(Date.now()), null))
  const { screen, puzzle, ctx, game } = state
  const now = useNow()
  const wide = useWide()

  // Load the pool for the puzzle on screen (once per puzzle).
  useEffect(() => {
    if (ctx) return
    let live = true
    loadPuzzle(puzzle).then(
      (loaded) => live && dispatch({ type: 'loaded', ctx: loaded }),
      (e: unknown) => live && dispatch({ type: 'load-failed', puzzleId: puzzle.id, error: String(e) }),
    )
    return () => {
      live = false
    }
  }, [puzzle, ctx])

  const sum = ctx ? summarize(game, ctx) : null
  // During play Nugs is gold at best; the platinum and diamond looks are rewards on the result screen.
  const reached = sum ? (sum.tier ?? sum.onTrackFor) : 'golden'
  const nugs = (reached === 'diamond' || reached === 'platinum') && screen !== 'result' ? 'golden' : reached
  // How much of the pan's gravel is washed out: one step per filter revealed.
  const stage = screen === 'claim' || screen === 'result' ? 5 : screen === 'shake' ? game.revealed : 0
  const at = game.log.length
  const isToday = puzzle.id === todaysPuzzle(now).id

  return (
    <div className="layout">
      <div className="layout-scene">
        <Scene variant={SCENE_FOR[screen]} outcome={nugs === 'fool' ? 'fool' : 'gold'} nugs={nugs} layout={wide ? WIDE_LAYOUT : undefined} stage={stage} shakeKey={screen === 'shake' ? game.revealed : undefined} />
      </div>
      <div className="layout-ui" key={screen}>
        {screen === 'title' && (
          <Title
            puzzle={puzzle}
            isToday={isToday}
            ready={!!ctx}
            loadError={state.loadError}
            onStart={() => dispatch({ type: 'start' })}
            onArchive={() => dispatch({ type: 'archive' })}
            onToday={() => dispatch({ type: 'camp', today: todaysPuzzle(Date.now()) })}
          />
        )}
        {screen === 'archive' && <Archive onChoose={(p) => dispatch({ type: 'choose', puzzle: p })} onBack={() => dispatch({ type: 'choose', puzzle })} />}
        {ctx && screen === 'pan' && <Pan ctx={ctx} game={game} onCommit={(answerId, ms) => dispatch({ type: 'commit', answerId, ms })} />}
        {ctx && screen === 'shake' && (
          <Shake
            key={game.revealed}
            ctx={ctx}
            game={game}
            onHold={(ms) => dispatch({ type: 'hold', at, ms })}
            onRepan={(answerId, ms) => dispatch({ type: 'repan', at, answerId, ms })}
            onSalvage={(answerId, ms) => dispatch({ type: 'salvage', at, answerId, ms })}
            onGiveUp={() => dispatch({ type: 'give-up', at })}
            onClaim={() => dispatch({ type: 'to-claim' })}
            onFinish={() => dispatch({ type: 'finish' })}
          />
        )}
        {ctx && screen === 'claim' && <Claim ctx={ctx} game={game} onStake={(answerId) => dispatch({ type: 'stake', answerId })} onWalk={() => dispatch({ type: 'walk' })} onFinish={() => dispatch({ type: 'finish' })} />}
        {ctx && screen === 'result' && <Result ctx={ctx} game={game} isToday={isToday} onBack={() => dispatch({ type: 'camp', today: todaysPuzzle(Date.now()) })} />}
      </div>
    </div>
  )
}
