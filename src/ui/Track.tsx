import { Fragment } from 'react'
import { FILTER_COUNT, formatGold, sideOrder, type GameState, type Puzzle, type PuzzleContext } from '../engine'
import { PayChip } from './AnswerBar'
import { FONT, label, parchment } from './pixel'

/**
 * The next filter, shown as two halves face to face ("Born in North America" vs "Born in Europe").
 * One half stays in the pan; the shake reveals which. The order is mixed per puzzle (see
 * sideOrder), so the first half isn't always the one that stays.
 */
export function NextFilter({ puzzle, index, pay, caption = false }: { puzzle: Puzzle; index: number; pay?: { base: number; elapsed: number }; caption?: boolean }) {
  const filter = puzzle.filters[index]
  const [first, second] = sideOrder(puzzle, index).map((s) => filter.sides[s])
  return (
    <div className="sides" role="group" aria-label={`Filter ${index + 1}, ${filter.label}: one of these stays in the pan. ${first}, or ${second}.`}>
      <span className="sides-head">
        <span style={label('#7a4c22', 11)}>
          Filter {index + 1}/{FILTER_COUNT} · {filter.label}
        </span>
        {pay && <PayChip base={pay.base} elapsed={pay.elapsed} />}
      </span>
      <span className="sides-row" aria-hidden>
        <span className="side">{first}</span>
        <span className="vs">or</span>
        <span className="side">{second}</span>
      </span>
      {caption && <span className="sides-caption">One half stays in the pan. Which?</span>}
    </div>
  )
}

/** A revealed filter: the same two halves, the one that stayed in ticked and the other struck out. */
export function RevealedSides({ puzzle, index }: { puzzle: Puzzle; index: number }) {
  const filter = puzzle.filters[index]
  const order = sideOrder(puzzle, index)
  return (
    <span className="sides-row revealed" aria-label={`Stayed in: ${filter.sides.pass}. Knocked out: ${filter.sides.fail}.`}>
      {order.map((s, i) => (
        <Fragment key={s}>
          {i === 1 && <span className="vs">or</span>}
          <span className={`side ${s === 'pass' ? 'won' : 'lost'}`}>
            <span aria-hidden className="side-mark">
              {s === 'pass' ? '✓' : '✗'}
            </span>
            <span className="side-text">{filter.sides[s]}</span>
          </span>
        </Fragment>
      ))}
    </span>
  )
}

const gold = (n: number) => (n > 0 ? `+${formatGold(n)}` : n < 0 ? `−${formatGold(-n)}` : '')

/**
 * Every step so far, the gold it earned, and what's still to come. Always shown on wide screens; on
 * phones only when `open`. Screens place it twice: under the slip for phones (`placement="top"`, with
 * the id the toggle controls) and below your move on wide screens (`placement="bottom"`).
 */
export function Track({ ctx, game, open = false, placement }: { ctx: PuzzleContext; game: GameState; open?: boolean; placement?: 'top' | 'bottom' }) {
  const name = (id: string | null) => (id ? (ctx.byId.get(id)?.name ?? id) : '')
  const row = { display: 'flex', alignItems: 'baseline', gap: 8 } as const
  const num = { ...label('#7a4c22', 11), flex: 'none', width: 14 } as const
  const claimDone = game.log.some((e) => e.type === 'claim' || e.type === 'walk')
  return (
    <section id={placement === 'bottom' ? undefined : 'track'} aria-label="The pan so far" className={`track${placement === 'top' ? ' mobile-only' : placement === 'bottom' ? ' desktop-only' : ''}`} data-open={open} style={{ ...parchment, flexDirection: 'column', gap: 6, padding: '12px 14px' }}>
      <span style={label('#7a4c22')}>The pan</span>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
        {game.log.map((e, i) => {
          if (e.type === 'repan')
            return (
              <li key={i} style={{ ...row, ...label('#1d7f78', 11) }}>
                <span style={{ flex: 1 }}>
                  Re-panned · {name(e.from)} → {name(e.to)}
                </span>
              </li>
            )
          if (e.type === 'salvage')
            return (
              <li key={i} style={{ ...row, ...label(e.ok ? '#1d7f78' : '#a1301f', 11) }}>
                <span style={{ flex: 1 }}>{e.ok ? `Rescued with ${name(e.to)}` : e.to ? `Rescue missed · ${name(e.to)}` : 'Left the pan'}</span>
                <span>{e.ok ? gold(e.gold) : '✗'}</span>
              </li>
            )
          if (e.type === 'walk')
            return (
              <li key={i} style={{ ...row, marginTop: 4, paddingTop: 6, borderTop: '2px dashed #c9a46a' }}>
                <span style={{ flex: 1, fontFamily: FONT.elite, fontSize: 14 }}>Walked away from the Claim Jumper</span>
                <span style={{ ...label('#7a4c22', 11), flex: 'none' }}>{name(e.answerId)} · kept {formatGold(game.gold)}</span>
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
