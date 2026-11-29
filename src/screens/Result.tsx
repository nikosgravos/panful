import { useEffect, useRef, useState } from 'react'
import { GOLD, MAX_GOLD, SHARE_EMOJI, TIER_NAME, percent, poolFunnel, shareMarks, shareText, struckGoldShare, summarize, type GameState, type PuzzleContext } from '../engine'
import { untilMidnight } from '../ui/format'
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

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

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
  const goldPct = percent(struckGoldShare(ctx))
  const marks = shareMarks(game)
  const claimed = game.log.findLast((e) => e.type === 'claim')
  const rows: { what: string; gold: number; muted?: boolean }[] = [
    { what: `Filters passed · ${sum.passed} × ${GOLD.pass}`, gold: sum.passed * GOLD.pass },
    ...(sum.rescued ? [{ what: `Rescued · ${sum.rescued} × ${GOLD.rescue}`, gold: sum.rescued * GOLD.rescue }] : []),
    ...(sum.repans ? [{ what: `Re-pans · ${sum.repans}`, gold: -sum.repanGold }] : []),
    claimed?.type === 'claim'
      ? { what: claimed.jumped ? 'Claim Jumper · jumped' : 'Claim Jumper · held', gold: claimed.gold }
      : { what: `Claim Jumper · not reached`, gold: 0, muted: true },
  ]
  const line =
    sum.end === 'busted'
      ? `The pan ended at filter ${sum.bustedAt}.`
      : sum.end === 'jumped'
        ? `The Claim Jumper took ${sum.claimTarget?.name}.`
        : tier === 'golden'
          ? `Only ${goldPct}% of panners struck gold today.`
          : `Dodged the Claim Jumper. He took ${sum.claimTarget?.name}.`

  const share = async () => {
    const result = await shareOrCopy(shareText(game, ctx))
    if (result === 'copied') setCopied('Copied')
    else if (result === 'failed') setCopied('Copy failed')
  }

  return (
    <>
      <div className="layout-col layout-top">
        <section ref={sectionRef} tabIndex={-1} aria-label="Your result" style={{ ...walnut(TIER_COLOR[tier]), display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 14px', outline: 'none' }}>
          <span style={label('#e8d3a8', 11)}>
            Pan #{puzzle.number} · {puzzle.prompt}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <NugsBadge variant={tier} size={56} label={`Nugs as ${TIER_NAME[tier]}`} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <h1 style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 32, lineHeight: 1, color: TIER_COLOR[tier], textShadow: '2px 2px 0 #1a0f0b' }}>{TIER_NAME[tier]}</h1>
              <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 18, color: '#fbe8c0' }}>“{sum.answer?.name}”</p>
            </div>
            <div style={{ marginLeft: 'auto', textAlign: 'right', flex: 'none' }}>
              <span style={{ display: 'block', fontFamily: FONT.rye, fontSize: 30, lineHeight: 1, color: '#ffd34d' }}>{game.gold}</span>
              <span style={label('#a8916c', 10)}>/ {MAX_GOLD} gold</span>
            </div>
          </div>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35, color: '#e8d3a8' }}>{line}</p>
          <ul aria-label="Gold breakdown" style={{ listStyle: 'none', margin: 0, padding: '8px 0 0', borderTop: '2px dashed #5e3a1a', display: 'flex', flexDirection: 'column', gap: 3 }}>
            {rows.map((r) => (
              <li key={r.what} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, ...label(r.muted ? '#8a7458' : '#e8d3a8', 12), letterSpacing: 1 }}>
                <span>{r.what}</span>
                <span style={{ color: r.muted ? '#8a7458' : r.gold < 0 ? '#ffb3a6' : r.gold > 0 ? '#ffd34d' : '#e8d3a8', fontWeight: 600 }}>{signed(r.gold)}</span>
              </li>
            ))}
          </ul>
        </section>
        <Track ctx={ctx} game={game} />
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section aria-label="Claim ticket" style={{ ...parchment, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '10px 14px' }}>
          <span style={label('#7a4c22', 11)}>Claim ticket · SIEVE #{puzzle.number}</span>
          <p aria-label={`${game.gold} gold, ${TIER_NAME[tier]}`} style={{ margin: 0, fontSize: 24, letterSpacing: 2, lineHeight: 1.2, textAlign: 'center' }}>
            {marks.filters.map((m) => SHARE_EMOJI[m]).join('')}
            {marks.claim && <span style={{ marginLeft: 10 }}>{SHARE_EMOJI[marks.claim]}</span>}
          </p>
          <span style={label('#3a1a1e', 11)}>
            {game.gold}/{MAX_GOLD} · Pool {poolFunnel(ctx).join(' › ')}
          </span>
        </section>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
          <button type="button" onClick={share} aria-live="polite" style={{ ...goldButton, height: 48 }}>
            {copied ?? 'Share'}
          </button>
          <button type="button" onClick={onBack} style={{ ...darkButton, height: 48 }}>
            Back to camp
          </button>
        </div>
        <p style={{ ...label('#bff5ea', 11), margin: 0, alignSelf: 'center', padding: '3px 8px', background: '#0a2a2fcc' }}>Next pan in {untilMidnight(now)}</p>
      </div>
    </>
  )
}
