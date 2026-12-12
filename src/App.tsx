import { useEffect, useReducer } from 'react'
import type { Screen } from './audio/cues'
import { useGameSound } from './audio/useSound'
import { loadPuzzle, todaysDay } from './content'
import { GameRuleError, ROUND_COUNT, bestPassed, panAnswer, startGame, summarizeDay, timeOutPan, type Day, type GameState, type PuzzleContext } from './engine'
import type { SceneVariant } from './scene/drawScene'
import { Scene } from './scene/Scene'
import { Archive } from './screens/Archive'
import { preparePanArt } from './screens/panArt'
import { Play } from './screens/Play'
import { Result } from './screens/Result'
import { Title } from './screens/Title'
import { WIDE_LAYOUT, useToday, useWide } from './ui/hooks'

// Screen state machine: title (or archive → title) → play (five rounds, up to six pans each) →
// result → title.

interface AppState {
  screen: Screen
  /** The day on the title screen or being played (today's unless picked from the archive). */
  day: Day
  /** Each round's pool, bound to it, once loaded. */
  ctxs: (PuzzleContext | null)[]
  loadError: string | null
  /** The round being played (0-based). */
  round: number
  /** One game per round started so far. */
  games: GameState[]
}

type Action =
  | { type: 'loaded'; dayId: string; round: number; ctx: PuzzleContext }
  | { type: 'load-failed'; dayId: string; error: string }
  | { type: 'archive' }
  | { type: 'choose'; day: Day }
  | { type: 'start' }
  | { type: 'pan'; answerId: string }
  | { type: 'timeout' }
  | { type: 'next' }
  | { type: 'camp'; today: Day }

const atTitle = (day: Day, keep: AppState | null): AppState => {
  const ctxs = keep?.day.id === day.id ? keep.ctxs : day.rounds.map(() => null)
  return { screen: 'title', day, ctxs, loadError: null, round: 0, games: [] }
}

function reducer(state: AppState, action: Action): AppState {
  const { screen, games, round, ctxs, day } = state
  const game = games[round]
  try {
    switch (action.type) {
      case 'loaded':
        return action.dayId === day.id ? { ...state, ctxs: ctxs.map((c, i) => (i === action.round ? action.ctx : c)), loadError: null } : state
      case 'load-failed':
        return action.dayId === day.id ? { ...state, loadError: action.error } : state
      case 'archive':
        return screen === 'title' ? { ...state, screen: 'archive' } : state
      case 'choose':
        return atTitle(action.day, state)
      case 'camp':
        return atTitle(action.today, state)
      case 'start':
        return screen === 'title' && ctxs[0] ? { ...state, screen: 'play', round: 0, games: [startGame(ctxs[0])] } : state
      case 'pan': {
        const ctx = ctxs[round]
        return screen === 'play' && ctx && game ? { ...state, games: games.map((g, i) => (i === round ? panAnswer(g, ctx, action.answerId) : g)) } : state
      }
      case 'timeout':
        return screen === 'play' && game ? { ...state, games: games.map((g, i) => (i === round ? timeOutPan(g) : g)) } : state
      case 'next': {
        if (screen !== 'play' || game?.status !== 'done') return state
        if (round + 1 >= Math.min(ROUND_COUNT, day.rounds.length)) return { ...state, screen: 'result' }
        const ctx = ctxs[round + 1]
        return ctx ? { ...state, round: round + 1, games: [...games, startGame(ctx)] } : state
      }
    }
  } catch (e) {
    // The UI only offers legal moves; anything else (a stale click) is ignored.
    if (e instanceof GameRuleError) return state
    throw e
  }
  return state
}

const NO_GAME: GameState = { puzzleId: '', status: 'panning', end: null, pans: [], gold: 0 }

const sceneFor = (screen: Screen, game: GameState): SceneVariant => (screen === 'result' ? 'result' : screen === 'play' ? (game.pans.length ? 'shake' : 'pan') : 'title')

export default function App() {
  const [state, dispatch] = useReducer(reducer, null, () => atTitle(todaysDay(Date.now()), null))
  const { screen, day, ctxs, round, games } = state
  const game = games[round] ?? NO_GAME
  const ctx = ctxs[round]
  const wide = useWide()

  // Paint the pan's textures while the title is up, so the first round shows without a pause.
  useEffect(() => preparePanArt(), [])

  // Load every round's pool for the day on screen: the first one first, so play can start.
  useEffect(() => {
    let live = true
    day.rounds.forEach((puzzle, i) => {
      if (ctxs[i]) return
      loadPuzzle(puzzle).then(
        (loaded) => live && dispatch({ type: 'loaded', dayId: day.id, round: i, ctx: loaded }),
        (e: unknown) => live && dispatch({ type: 'load-failed', dayId: day.id, error: String(e) }),
      )
    })
    return () => {
      live = false
    }
    // Once per day: a loaded round never needs loading again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day])

  // Nugs stays golden through the day: how it ranks (its look and colour) is revealed on the result screen.
  const finished = screen === 'result' ? summarizeDay(games).tier : null
  const nugs = finished ?? 'golden'
  // How much of the pan's gravel is washed out: one step per sieve the latest answer got through.
  const stage = screen === 'result' ? 5 : screen === 'play' ? (game.pans.at(-1)?.passed ?? 0) : 0
  useGameSound({ screen, game }, screen === 'play' ? bestPassed(game) : stage, finished)
  const isToday = day.id === useToday().id

  return (
    <div className="layout">
      <div className="layout-scene">
        <Scene variant={sceneFor(screen, game)} outcome={nugs === 'fool' ? 'fool' : 'gold'} nugs={nugs} layout={wide ? WIDE_LAYOUT : undefined} stage={stage} shakeKey={screen === 'play' ? round * 10 + game.pans.length : undefined} />
      </div>
      <div className="layout-ui" data-screen={screen} key={screen}>
        {/* The old-TV lines: over the scene and the logo, under every panel (index.css: .crt). */}
        <div className="crt" aria-hidden />
        {screen === 'title' && (
          <Title
            day={day}
            isToday={isToday}
            ready={!!ctxs[0]}
            loadError={state.loadError}
            onStart={() => dispatch({ type: 'start' })}
            onArchive={() => dispatch({ type: 'archive' })}
            onToday={() => dispatch({ type: 'camp', today: todaysDay(Date.now()) })}
          />
        )}
        {screen === 'archive' && <Archive onChoose={(d) => dispatch({ type: 'choose', day: d })} onBack={() => dispatch({ type: 'choose', day })} />}
        {ctx && screen === 'play' && (
          <Play
            day={day}
            round={round}
            games={games}
            ctx={ctx}
            game={game}
            nextReady={round + 1 >= day.rounds.length || !!ctxs[round + 1]}
            onPan={(answerId) => dispatch({ type: 'pan', answerId })}
            onTimeout={() => dispatch({ type: 'timeout' })}
            onNext={() => dispatch({ type: 'next' })}
          />
        )}
        {screen === 'result' && <Result day={day} ctxs={ctxs} games={games} isToday={isToday} onBack={() => dispatch({ type: 'camp', today: todaysDay(Date.now()) })} />}
      </div>
    </div>
  )
}
