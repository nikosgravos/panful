import { useEffect, useRef, useState } from 'react'
import { SHARE_EMOJI, TIER_NAME, fillReceipt, isClaimFilter, percent, poolFunnel, shareMarks, shareText, struckGoldShare, summarize, type GameState, type PuzzleContext } from '../engine'
import { numberWord, untilMidnight } from '../ui/format'
import { useNow } from '../ui/hooks'
import { NugsBadge } from '../ui/NugsBadge'
import { FONT, darkButton, goldButton, label, parchment, walnut } from '../ui/pixel'
import { shareOrCopy } from '../ui/share'
import { TIER_COLOR } from '../ui/tiers'
import { Track } from '../ui/Track'

export interface ResultProps {
  ctx: PuzzleContext
  game: GameState
  onBack: () => void
}

export function Result({ ctx, game, onBack }: ResultProps) {
  const { puzzle } = ctx
  const now = useNow()
  const [copied, setCopied] = useState<'Copied' | 'Copy failed' | null>(null)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    sectionRef.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(null), 2500)
    return () => window.clearTimeout(id)
  }, [copied])

  const sum = summarize(game, ctx)
  const tier = sum.tier ?? 'fool'
  const survived = tier !== 'fool'
  const total = puzzle.filters.length
  const goldPct = percent(struckGoldShare(ctx))
  const byClaim = !survived && sum.knockedOutBy !== null && isClaimFilter(sum.knockedOutBy)
  const repansText = sum.repans === 0 ? 'no re-pans' : `${numberWord(sum.repans)} re-pan${sum.repans === 1 ? '' : 's'}`

  const line = survived ? `Survived ${total} of ${total} · ${repansText}` : byClaim ? `Claim-jumped on shake ${sum.knockedOutAt}` : `Knocked out on shake ${sum.knockedOutAt}`
  const flavor =
    tier === 'golden'
      ? `Only ${goldPct}% of panners struck gold today.`
      : survived
        ? `Made it through with ${repansText}. Hold your nerve for gold.`
        : sum.knockedOutBy && sum.answer
          ? fillReceipt(sum.knockedOutBy.receipt, sum.answer)
          : ''
  const marks = shareMarks(game, ctx)

  const share = async () => {
    const result = await shareOrCopy(shareText(game, ctx))
    if (result === 'copied') setCopied('Copied')
    else if (result === 'failed') setCopied('Copy failed')
  }

  return (
    <>
      <div className="layout-col layout-top">
        <section ref={sectionRef} tabIndex={-1} aria-label="Your result" style={{ ...walnut(TIER_COLOR[tier]), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '18px 16px', textAlign: 'center', outline: 'none' }}>
          <span style={label('#e8d3a8')}>
            Pan #{puzzle.number} · {puzzle.prompt}
          </span>
          <NugsBadge variant={tier} size={72} label={`Nugs as ${TIER_NAME[tier]}`} />
          <h1 style={{ margin: '0', fontFamily: FONT.rye, fontWeight: 400, fontSize: 46, lineHeight: 1, color: TIER_COLOR[tier], textShadow: '3px 3px 0 #1a0f0b' }}>{TIER_NAME[tier]}</h1>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 26, color: '#fbe8c0' }}>“{sum.answer?.name}”</p>
          <p style={{ ...label('#bff5ea', 13), margin: 0 }}>{line}</p>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 16, lineHeight: 1.4, color: '#e8d3a8' }}>{flavor}</p>
          <p style={{ ...label('#ffd34d', 13), margin: '4px 0 0', paddingTop: 10, borderTop: '2px dashed #5e3a1a', alignSelf: 'stretch' }}>Pool {poolFunnel(ctx).join(' › ')}</p>
        </section>
        <Track ctx={ctx} game={game} />
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section aria-label="Claim ticket" style={{ ...parchment, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '14px 16px' }}>
          <span style={label('#7a4c22')}>
            Claim ticket · SIEVE #{puzzle.number}
          </span>
          <p aria-label={line} style={{ margin: 0, fontSize: 26, letterSpacing: 2, lineHeight: 1.2, textAlign: 'center' }}>
            {marks.map((m) => SHARE_EMOJI[m]).join('')}
          </p>
          <span style={label('#3a1a1e')}>
            {TIER_NAME[tier]} · {goldPct}% struck gold
          </span>
        </section>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
          <button type="button" onClick={share} aria-live="polite" style={goldButton}>
            {copied ?? 'Share'}
          </button>
          <button type="button" onClick={onBack} style={darkButton}>
            Back to camp
          </button>
        </div>
        <p style={{ ...label('#bff5ea'), margin: 0, alignSelf: 'center', padding: '3px 8px', background: '#0a2a2fcc' }}>Next pan in {untilMidnight(now)}</p>
      </div>
    </>
  )
}
