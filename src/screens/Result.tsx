import { useEffect, useRef, useState } from 'react'
import { fillReceipt, isClaimFilter, percent, poolFunnel, shareMarks, shareText, struckGoldShare, summarize, type GameState, type PuzzleContext } from '../engine'
import { numberWord, untilMidnight } from '../ui/format'
import { useNow } from '../ui/hooks'
import { Icon } from '../ui/Icon'
import { FONT, buttonReset, drop, goldButton, ring, shadow } from '../ui/pixel'
import { shareOrCopy } from '../ui/share'

// Ported from design/Result.dc.html: Golden Pan / Fool's Gold, pool funnel, claim ticket, share.

export interface ResultProps {
  ctx: PuzzleContext
  game: GameState
  onBack: () => void
}

export function Result({ ctx, game, onBack }: ResultProps) {
  const { puzzle } = ctx
  const now = useNow()
  const [shareLabel, setShareLabel] = useState<'SHARE' | 'COPIED' | 'COPY FAILED'>('SHARE')
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => sectionRef.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    if (shareLabel === 'SHARE') return
    const id = window.setTimeout(() => setShareLabel('SHARE'), 2500)
    return () => window.clearTimeout(id)
  }, [shareLabel])

  const sum = summarize(game, ctx)
  const gold = sum.outcome === 'gold'
  const total = puzzle.filters.length
  const goldPct = percent(struckGoldShare(ctx))
  const byClaim = !gold && sum.knockedOutBy !== null && isClaimFilter(sum.knockedOutBy)
  const survivedBeforeKo = (sum.knockedOutAt ?? 1) - 1
  const tierColor = gold ? '#ffd34d' : '#d8d27a'
  const marks = shareMarks(game, ctx)

  const line = gold
    ? `SURVIVED ${total} OF ${total} · ${sum.repansUsed === 0 ? 'NO RE-PANS' : `${sum.repansUsed} RE-PAN${sum.repansUsed === 1 ? '' : 'S'}`}`
    : byClaim
      ? `CLAIM-JUMPED ON SHAKE ${sum.knockedOutAt}`
      : `KNOCKED OUT ON SHAKE ${sum.knockedOutAt}`
  const flavor = gold ? `Only ${goldPct}% of panners struck gold today.` : sum.knockedOutBy && sum.answer ? fillReceipt(sum.knockedOutBy.receipt, sum.answer) : ''
  const rowLabel = gold
    ? `Survived all ${numberWord(total)} filters with ${sum.repansUsed === 0 ? 'no re-pans' : `${numberWord(sum.repansUsed)} re-pan${sum.repansUsed === 1 ? '' : 's'}`}`
    : survivedBeforeKo === 0
      ? 'Knocked out by the first filter'
      : `Survived ${numberWord(survivedBeforeKo)} filter${survivedBeforeKo === 1 ? '' : 's'}, then ${byClaim ? 'claim-jumped' : 'knocked out'}`
  const ticketLine = gold ? `GOLDEN PAN · ${goldPct}% STRUCK GOLD` : `FOOL'S GOLD · BUSTED AT #${sum.knockedOutAt}`

  const share = async () => {
    const result = await shareOrCopy(shareText(game, ctx))
    if (result === 'copied') setShareLabel('COPIED')
    else if (result === 'failed') setShareLabel('COPY FAILED')
  }

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <section
        ref={sectionRef}
        tabIndex={-1}
        aria-label="Your result"
        style={{ position: 'absolute', top: 22, left: 19, right: 19, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '16px 16px 18px', textAlign: 'center', background: '#2a1a14', outline: 'none', boxShadow: shadow(ring(3, tierColor), drop()) }}
      >
        <span style={{ fontSize: 11, letterSpacing: 2, color: '#e8d3a8' }}>
          PAN #{puzzle.number} · {puzzle.prompt.toUpperCase()}
        </span>
        <h1 style={{ margin: '4px 0 0', fontFamily: FONT.rye, fontWeight: 400, fontSize: 44, lineHeight: 1, color: tierColor, textShadow: '3px 3px 0 #1a0f0b' }}>{gold ? 'Golden Pan' : "Fool's Gold"}</h1>
        <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 26, color: '#fbe8c0' }}>“{sum.answer?.name}”</p>
        <p style={{ margin: 0, fontSize: 13, letterSpacing: 1, color: '#bff5ea' }}>{line}</p>
        <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 15, lineHeight: 1.4, color: '#e8d3a8' }}>{flavor}</p>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, marginTop: 4, paddingTop: 10, borderTop: '2px dashed #5e3a1a', alignSelf: 'stretch' }}>
          <span style={{ fontSize: 11, letterSpacing: 2, color: '#e8d3a8' }}>THE POOL</span>
          <span style={{ fontSize: 13, color: '#ffd34d' }}>{poolFunnel(ctx).join(' › ')}</span>
        </div>
      </section>

      <div style={{ position: 'absolute', left: 19, right: 19, bottom: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <section aria-label="Claim ticket" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '14px 16px', background: '#f3dfb4', color: '#3a1a1e', boxShadow: shadow(ring(3, '#7a4c22'), drop()) }}>
          <div style={{ alignSelf: 'stretch', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, letterSpacing: 3, color: '#7a4c22' }}>CLAIM TICKET</span>
            <span style={{ fontSize: 11, letterSpacing: 1, color: '#7a4c22' }}>NO. {puzzle.number}</span>
          </div>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 16, color: '#3a1a1e' }}>
            SIEVE #{puzzle.number} · {puzzle.prompt}
          </p>
          <div role="img" aria-label={rowLabel} style={{ display: 'flex', gap: 6, color: '#2bb3a8' }}>
            {marks.map((m, i) => (
              <Icon key={i} kind={m} size={28} />
            ))}
          </div>
          <p style={{ margin: 0, fontSize: 12, letterSpacing: 1, color: '#3a1a1e' }}>{ticketLine}</p>
        </section>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
          <button type="button" onClick={share} aria-live="polite" style={{ ...goldButton, fontSize: 14 }}>
            {shareLabel}
          </button>
          <button
            type="button"
            onClick={onBack}
            style={{ ...buttonReset, height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a0f0b', color: '#fbe8c0', fontSize: 13, letterSpacing: 1, boxShadow: ring(3, '#e8d3a8') }}
          >
            BACK TO CAMP
          </button>
        </div>
        <p style={{ margin: 0, alignSelf: 'center', padding: '2px 8px', background: '#0a2a2f', fontSize: 11, letterSpacing: 1, color: '#bff5ea' }}>NEXT PAN IN {untilMidnight(now)}</p>
      </div>
    </div>
  )
}
