import type { Filter, GameState, PuzzleContext } from '../engine'
import { FONT, inset, label, parchment } from './pixel'

/** The upcoming filter: its label and hint, never the exact cutoff. */
export function NextFilter({ filter, index, total }: { filter: Filter; index: number; total: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 12px', background: '#f3dfb4', color: '#3a1a1e', boxShadow: inset(2, '#7a4c22') }}>
      <span style={label('#7a4c22', 12)}>
        Next · filter {index + 1} of {total} · {filter.label}
      </span>
      <span style={{ fontFamily: FONT.elite, fontSize: 17, lineHeight: 1.3 }}>{filter.hint}</span>
    </div>
  )
}

/** Wide screens: every filter so far, how the pan fared, and re-pans where they happened. */
export function Track({ ctx, game }: { ctx: PuzzleContext; game: GameState }) {
  const name = (id: string) => ctx.byId.get(id)?.name ?? id
  return (
    <section aria-label="The sieve so far" className="desktop-only" style={{ ...parchment, flexDirection: 'column', gap: 6, padding: '14px 16px' }}>
      <span style={label('#7a4c22')}>The sieve</span>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {game.log.map((e, i) =>
          e.type === 'repan' ? (
            <li key={i} style={{ ...label('#1d7f78', 11) }}>
              Re-pan · {name(e.from)} → {name(e.to)}
            </li>
          ) : (
            <li key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ ...label('#7a4c22', 11), flex: 'none', width: 14 }}>{e.filterIndex + 1}</span>
              <span style={{ flex: 1, fontFamily: FONT.elite, fontSize: 15, lineHeight: 1.3 }}>{ctx.puzzle.filters[e.filterIndex].text}</span>
              <span style={{ ...label(e.survived ? '#1f5a2a' : '#a1301f', 11), flex: 'none' }}>
                {name(e.answerId)} {e.survived ? '✓' : '✗'}
              </span>
            </li>
          ),
        )}
        {ctx.puzzle.filters.slice(game.revealed).map((f, i) => (
          <li key={`h${i}`} style={{ display: 'flex', alignItems: 'baseline', gap: 8, color: '#9a7a52' }}>
            <span style={{ ...label('#9a7a52', 11), flex: 'none', width: 14 }}>{game.revealed + i + 1}</span>
            <span style={{ flex: 1, fontFamily: FONT.elite, fontSize: 15 }}>{f.label}</span>
            <span style={label('#9a7a52', 11)}>{i === 0 && game.status === 'panning' ? 'next' : 'hidden'}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
