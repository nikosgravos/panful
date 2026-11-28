import type { CSSProperties, ReactNode } from 'react'
import { isClaimFilter, type Filter, type GameState, type PuzzleContext } from '../engine'
import { Icon } from './Icon'
import { CATEGORY_LABEL } from './labels'
import { FONT, drop, inset, ring, shadow } from './pixel'

/** The upcoming filter: category and hint, never the exact cutoff. */
export function NextCutoff({ filter, index, total }: { filter: Filter; index: number; total: number }) {
  const claim = isClaimFilter(filter)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', background: '#f3dfb4', color: '#3a1a1e', boxShadow: ring(2, '#7a4c22') }}>
      <span style={{ flex: 'none', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#2a1a14', color: '#ffd34d', boxShadow: inset(2, '#ffd34d') }}>
        <Icon kind={filter.category} size={24} />
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 11, letterSpacing: 2, color: '#7a4c22' }}>
          FILTER {index + 1} OF {total} · {claim ? 'CLAIM JUMPER' : CATEGORY_LABEL[filter.category]}
        </span>
        <span style={{ fontFamily: FONT.elite, fontSize: 16, lineHeight: 1.25 }}>{filter.hint}</span>
      </span>
    </div>
  )
}

/**
 * The whole sieve at a glance: revealed filters with how the pan fared, re-pans where they
 * happened, the next filter's hint, and what's still hidden.
 */
export function FilterTrack({ ctx, game, className }: { ctx: PuzzleContext; game: GameState; className?: string }) {
  const { filters } = ctx.puzzle
  const name = (id: string) => ctx.byId.get(id)?.name ?? id
  const rows: ReactNode[] = []

  filters.forEach((f, i) => {
    const reveal = game.log.find((e) => e.type === 'reveal' && e.filterIndex === i)
    const isNext = i === game.revealed && game.status === 'panning'
    if (reveal?.type === 'reveal') {
      rows.push(
        <li key={`f${i}`} style={rowStyle}>
          <Icon kind={f.category} size={16} />
          <span style={{ flex: 1, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.3 }}>{f.text}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: reveal.survived ? '#1f5a2a' : '#a1301f' }}>
            {name(reveal.answerId).toUpperCase()}
            <Icon kind={reveal.survived ? 'coin' : isClaimFilter(f) ? 'claim' : 'rock'} size={16} />
          </span>
        </li>,
      )
    } else {
      rows.push(
        <li key={`f${i}`} style={{ ...rowStyle, color: isNext ? '#3a1a1e' : '#9a7a52', background: isNext ? '#ffe9a8' : undefined, boxShadow: isNext ? inset(2, '#c97a0e') : undefined }}>
          <Icon kind={f.category} size={16} />
          <span style={{ flex: 1, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.3 }}>{isNext ? f.hint : 'Hidden'}</span>
          <span style={{ fontSize: 10, letterSpacing: 1 }}>{isNext ? 'NEXT' : CATEGORY_LABEL[f.category]}</span>
        </li>,
      )
    }
    for (const e of game.log) {
      if (e.type === 'repan' && e.afterReveal === i + 1) {
        rows.push(
          <li key={`r${i}-${e.to}`} style={{ ...rowStyle, padding: '2px 8px', color: '#1d7f78', fontSize: 11, letterSpacing: 1 }}>
            <Icon kind="repan" size={14} />
            RE-PAN · {name(e.from).toUpperCase()} → {name(e.to).toUpperCase()}
          </li>,
        )
      }
    }
  })

  return (
    <section aria-label="The sieve so far" className={className} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 14px 12px', background: '#f3dfb4', color: '#3a1a1e', boxShadow: shadow(ring(3, '#7a4c22'), drop()) }}>
      <span style={{ fontSize: 11, letterSpacing: 3, color: '#7a4c22' }}>THE SIEVE</span>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>{rows}</ol>
    </section>
  )
}

const rowStyle: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px', color: '#3a1a1e' }
