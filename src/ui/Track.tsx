import { FILTER_COUNT, FILTER_GOLD, formatGold, type Filter, type GameState, type PuzzleContext } from '../engine'
import { FONT, inset, label, parchment } from './pixel'

/** The upcoming filter: its label and hint (never the exact cutoff), and what it pays. */
export function NextFilter({ filter, index, pay }: { filter: Filter; index: number; pay?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '7px 10px', background: '#f3dfb4', color: '#3a1a1e', boxShadow: inset(2, '#7a4c22') }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <span style={label('#7a4c22', 11)}>
          Next · {index + 1} of {FILTER_COUNT} · {filter.label}
        </span>
        <span style={{ ...label('#1f5a2a', 11), fontWeight: 600 }}>{pay ?? `Pays ${formatGold(FILTER_GOLD[index])}`}</span>
      </span>
      <span style={{ fontFamily: FONT.elite, fontSize: 16, lineHeight: 1.25 }}>{filter.hint}</span>
    </div>
  )
}

const gold = (n: number) => (n > 0 ? `+${formatGold(n)}` : n < 0 ? `−${formatGold(-n)}` : '')

/** Every step so far, the gold it earned, and what's still to come. Always shown on wide screens; on phones only when `open`. */
export function Track({ ctx, game, open = false }: { ctx: PuzzleContext; game: GameState; open?: boolean }) {
  const name = (id: string | null) => (id ? (ctx.byId.get(id)?.name ?? id) : '')
  const row = { display: 'flex', alignItems: 'baseline', gap: 8 } as const
  const num = { ...label('#7a4c22', 11), flex: 'none', width: 14 } as const
  const claimDone = game.log.some((e) => e.type === 'claim')
  return (
    <section id="track" aria-label="The sieve so far" className="track" data-open={open} style={{ ...parchment, flexDirection: 'column', gap: 6, padding: '12px 14px' }}>
      <span style={label('#7a4c22')}>The sieve</span>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
        {game.log.map((e, i) => {
          if (e.type === 'repan')
            return (
              <li key={i} style={{ ...row, ...label('#1d7f78', 11) }}>
                <span style={{ flex: 1 }}>
                  Re-pan · {name(e.from)} → {name(e.to)}
                </span>
                <span>next pays ½</span>
              </li>
            )
          if (e.type === 'salvage')
            return (
              <li key={i} style={{ ...row, ...label(e.ok ? '#1d7f78' : '#a1301f', 11) }}>
                <span style={{ flex: 1 }}>{e.ok ? `Salvaged · ${name(e.to)}` : e.to ? `Salvage missed · ${name(e.to)}` : 'Out of time'}</span>
                <span>{e.ok ? gold(e.gold) : '✗'}</span>
              </li>
            )
          if (e.type === 'claim')
            return (
              <li key={i} style={{ ...row, marginTop: 4, paddingTop: 6, borderTop: '2px dashed #c9a46a' }}>
                <span style={{ flex: 1, fontFamily: FONT.elite, fontSize: 14 }}>Claim Jumper took {name(e.target)}</span>
                <span style={{ ...label(e.jumped ? '#a1301f' : '#1f5a2a', 11), flex: 'none' }}>
                  {name(e.answerId)} {e.jumped ? `✗ ${gold(e.gold)}` : `✓ ${gold(e.gold)}`}
                </span>
              </li>
            )
          return (
            <li key={i} style={row}>
              <span style={num}>{e.filterIndex + 1}</span>
              <span style={{ flex: 1, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.3 }}>{ctx.puzzle.filters[e.filterIndex].text}</span>
              <span style={{ ...label(e.survived ? '#1f5a2a' : '#a1301f', 11), flex: 'none' }}>
                {name(e.answerId)} {e.survived ? `✓ ${gold(e.gold)}` : '✗'}
              </span>
            </li>
          )
        })}
        {ctx.puzzle.filters.slice(game.revealed).map((f, i) => (
          <li key={`h${i}`} style={{ ...row, color: '#9a7a52' }}>
            <span style={{ ...num, color: '#9a7a52' }}>{game.revealed + i + 1}</span>
            <span style={{ flex: 1, fontFamily: FONT.elite, fontSize: 14 }}>{f.label}</span>
            <span style={label('#9a7a52', 11)}>{i === 0 && (game.status === 'panning' || game.status === 'commit') ? 'next' : 'hidden'}</span>
          </li>
        ))}
        {!claimDone && game.end !== 'busted' && (
          <li style={{ ...row, color: '#9a5a3a', marginTop: 4, paddingTop: 6, borderTop: '2px dashed #c9a46a' }}>
            <span style={{ flex: 1, fontFamily: FONT.elite, fontSize: 14 }}>The Claim Jumper</span>
            <span style={label('#9a5a3a', 11)}>{game.status === 'claim' ? 'now' : 'last'}</span>
          </li>
        )}
      </ol>
    </section>
  )
}
