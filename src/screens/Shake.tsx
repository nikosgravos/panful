import { useEffect, useRef, useState } from 'react'
import { TIER_NAME, fillReceipt, isClaimFilter, knockedOutShare, percent, repanOptions, summarize, tierForRepans, type GameState, type PuzzleContext } from '../engine'
import { Chip } from '../ui/Chip'
import { FilterTrack, NextCutoff } from '../ui/FilterTrack'
import { Hud, type Pip } from '../ui/Hud'
import { Icon } from '../ui/Icon'
import { CATEGORY_LABEL } from '../ui/labels'
import { FONT, buttonReset, drop, goldButton, key, ring, shadow } from '../ui/pixel'
import { TIER_COLOR, repanStakes } from '../ui/tiers'

// Ported from design/Shake.dc.html. One screen reused for filters 1–6: everything comes from state.
// The app remounts it (key = reveals so far) for each reveal, which resets the picker.

export interface ShakeProps {
  ctx: PuzzleContext
  game: GameState
  onHold: () => void
  onRepan: (answerId: string) => void
  onFinish: () => void
}

const STAMP = {
  survived: { text: 'SURVIVED', color: '#1f5a2a' },
  out: { text: 'KNOCKED OUT', color: '#a1301f' },
}

export function Shake({ ctx, game, onHold, onRepan, onFinish }: ShakeProps) {
  const { puzzle } = ctx
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState<string | null>(null)
  const slipRef = useRef<HTMLElement>(null)

  // Move focus to the new slip so screen readers announce each reveal.
  useEffect(() => {
    slipRef.current?.focus({ preventScroll: true })
  }, [])

  const n = game.revealed // filters revealed so far (1–6)
  const total = puzzle.filters.length
  const filter = puzzle.filters[n - 1]
  const sum = summarize(game, ctx)
  const answer = sum.answer
  const name = answer?.name ?? ''
  const reveal = game.log.findLast((e) => e.type === 'reveal')
  const survived = reveal?.type === 'reveal' && reveal.survived
  const panning = game.status === 'panning'
  const stamp = survived ? STAMP.survived : STAMP.out

  const pips: Pip[] = puzzle.filters.map((f, i) => ({
    kind: f.category,
    state: i < n ? (i === n - 1 && !survived ? 'out' : 'done') : i === n && panning ? 'next' : 'ahead',
  }))

  return (
    <>
      <div className="nugget">
        <span style={{ padding: '6px 10px', background: '#f3dfb4', color: '#3a1a1e', fontSize: 12, letterSpacing: 1, boxShadow: ring(2, '#7a4c22') }}>YOUR NUGGET · {name.toUpperCase()}</span>
        <span style={{ width: 2, height: 30, background: '#3a1a1e' }} />
      </div>

      <div className="layout-col layout-top">
        <Hud gold={sum.gold} total={total} pips={pips} label={`FILTER ${n} OF ${total}`} repans={game.repans} />

        <section
          ref={slipRef}
          tabIndex={-1}
          aria-label={`Assay slip for filter ${n}`}
          style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '16px 18px', background: '#f3dfb4', color: '#3a1a1e', outline: 'none', boxShadow: shadow(ring(3, '#7a4c22'), drop()) }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, letterSpacing: 3, color: '#7a4c22' }}>
              ASSAY SLIP · {n} OF {total}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#3a1a1e' }}>
              <Icon kind={filter.category} size={16} />
              {CATEGORY_LABEL[filter.category]}
            </span>
          </div>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 30, lineHeight: 1.15, color: '#3a1a1e' }}>{filter.text}</p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <p style={{ flex: 1, margin: 0, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35, color: '#5a3a2a' }}>This shake knocked out {percent(knockedOutShare(ctx, n - 1))}% of panners.</p>
            <span className="stamp" style={{ flex: 'none', padding: '4px 8px', border: `3px solid ${stamp.color}`, color: stamp.color, fontSize: 16, fontWeight: 700, letterSpacing: 2, transform: 'rotate(-6deg)' }}>
              {stamp.text}
            </span>
          </div>
        </section>

        <FilterTrack ctx={ctx} game={game} className="desktop-only" />
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section aria-label={panning ? 'Next move' : 'Pan result'} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, background: '#2a1a14', boxShadow: shadow(ring(3, '#f2b325'), drop()) }}>
          {panning ? (
            <NextMove ctx={ctx} game={game} name={name} open={open} pick={pick} onToggle={() => setOpen(!open)} onPick={setPick} onHold={onHold} onRepan={onRepan} />
          ) : (
            <Done
              tier={sum.tier === 'fool' || sum.tier === null ? 'fool' : sum.tier}
              byClaim={!survived && isClaimFilter(filter)}
              text={survived ? `${name} survived all ${total} shakes${game.repans ? ` with ${game.repans} re-pan${game.repans === 1 ? '' : 's'}` : ''}.` : answer ? fillReceipt(filter.receipt, answer) : ''}
              onFinish={onFinish}
            />
          )}
        </section>
      </div>
    </>
  )
}

interface NextMoveProps {
  ctx: PuzzleContext
  game: GameState
  name: string
  open: boolean
  pick: string | null
  onToggle: () => void
  onPick: (id: string) => void
  onHold: () => void
  onRepan: (answerId: string) => void
}

function NextMove({ ctx, game, name, open, pick, onToggle, onPick, onHold, onRepan }: NextMoveProps) {
  const n = game.revealed
  const total = ctx.puzzle.filters.length
  const next = ctx.puzzle.filters[n]
  const tier = tierForRepans(game.repans)
  const options = repanOptions(game, ctx)
  const picked = options.find((o) => o.id === pick)
  const confirmRef = useRef<HTMLButtonElement>(null)
  // On short screens the confirm button can land below the fold: bring it into view.
  // (Block body: newer browsers return a Promise from scrollIntoView, which must not become the cleanup.)
  useEffect(() => {
    confirmRef.current?.scrollIntoView({ block: 'nearest' })
  }, [pick])
  const soFar = n === 1 ? 'the first filter' : `all ${n} filters so far`

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11, letterSpacing: 3, color: '#2bb3a8' }}>NEXT SHAKE</span>
        <span style={{ fontSize: 11, letterSpacing: 1, color: TIER_COLOR[tier] }}>ON TRACK · {TIER_NAME[tier].toUpperCase()}</span>
      </div>
      <NextCutoff filter={next} index={n} total={total} />
      <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 16, lineHeight: 1.4, color: '#fbe8c0' }}>
        Stick with {name}, or re-pan to an answer that fits {soFar}?
      </p>
      <p style={{ margin: 0, fontSize: 11, letterSpacing: 1, lineHeight: 1.4, color: '#e8d3a8' }}>{repanStakes(game.repans).toUpperCase()}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
        <button type="button" onClick={onHold} style={goldButton}>
          HOLD
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls="repan-picker"
          style={{ height: 52, border: 'none', padding: 0, background: open ? '#145a63' : '#0f3f47', color: '#bff5ea', fontFamily: FONT.silk, fontSize: 13, fontWeight: 700, letterSpacing: 2, boxShadow: ring(3, '#2bb3a8') }}
        >
          RE-PAN
        </button>
      </div>
      {open && (
        <div id="repan-picker" style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 12, borderTop: '2px dashed #5e3a1a' }}>
          <span style={{ fontSize: 11, letterSpacing: 1, color: '#e8d3a8' }}>
            FITS:{' '}
            {ctx.puzzle.filters
              .slice(0, n)
              .map((f) => f.short)
              .join(' · ')}
          </span>
          {options.length > 0 ? (
            <div
              role="group"
              aria-label="Answers that fit every filter so far"
              style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: 2, maxHeight: 148, overflowY: 'auto', scrollbarWidth: 'thin', scrollbarColor: '#7a4c22 #1a0f0b' }}
            >
              {options.map((o) => (
                <Chip key={o.id} selected={o.id === pick} onClick={() => onPick(o.id)}>
                  {o.name}
                </Chip>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 15, color: '#e8d3a8' }}>Nothing else in the pool fits {soFar}.</p>
          )}
          {picked && (
            <button
              ref={confirmRef}
              type="button"
              onClick={() => onRepan(picked.id)}
              style={{ ...buttonReset, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, background: '#2bb3a8', color: '#0a2a2f', fontSize: 13, fontWeight: 700, letterSpacing: 1, boxShadow: key('#1d7f78', 4) }}
            >
              <Icon kind="repan" size={16} />
              RE-PAN TO {picked.name.toUpperCase()}
            </button>
          )}
        </div>
      )}
    </>
  )
}

function Done({ tier, byClaim, text, onFinish }: { tier: 'golden' | 'silver' | 'copper' | 'fool'; byClaim: boolean; text: string; onFinish: () => void }) {
  const survived = tier !== 'fool'
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11, letterSpacing: 3, color: survived ? '#2bb3a8' : '#ffb3a6' }}>{survived ? 'ALL SHAKES DONE' : byClaim ? 'CLAIM JUMPED' : 'KNOCKED OUT'}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: TIER_COLOR[tier] }}>
          <Icon kind={survived ? 'coin' : 'fool'} size={16} />
          {TIER_NAME[tier].toUpperCase()}
        </span>
      </div>
      <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 16, lineHeight: 1.4, color: '#fbe8c0' }}>{text}</p>
      <button type="button" onClick={onFinish} style={goldButton}>
        SEE RESULT
      </button>
    </>
  )
}
