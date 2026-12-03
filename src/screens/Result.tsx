import { useEffect, useRef, useState } from 'react'
import { sound } from '../audio/sound'
import { loadScores } from '../content'
import { MAX_GOLD, SHARE_EMOJI, TIER_NAME, formatGold, pickShare, shareMarks, shareText, summarize, type GameState, type PuzzleContext, type ScoreDistribution } from '../engine'
import { dateMs, formatPanDate, untilMidnight } from '../ui/format'
import { ScoreCurve } from '../ui/ScoreCurve'
import { SoundButton } from '../ui/SoundButton'
import { verdictLine } from '../ui/verdict'
import { useNow } from '../ui/hooks'
import { NugsBadge } from '../ui/NugsBadge'
import { FONT, darkButton, goldButton, label, parchment, walnut } from '../ui/pixel'
import { recordDay, saveResult, streakOn } from '../ui/results'
import { shareOrCopy } from '../ui/share'
import { TIER_COLOR } from '../ui/tiers'
import { Track } from '../ui/Track'

export interface ResultProps {
  ctx: PuzzleContext
  game: GameState
  /** Today's pan (vs one replayed from the archive). */
  isToday: boolean
  onBack: () => void
}

const signed = (n: number) => (n > 0 ? `+${formatGold(n)}` : n < 0 ? `−${formatGold(-n)}` : '0')

export function Result({ ctx, game, isToday, onBack }: ResultProps) {
  const { puzzle } = ctx
  const now = useNow()
  const [copied, setCopied] = useState<'Copied' | 'Copy failed' | null>(null)
  const sectionRef = useRef<HTMLElement>(null)

  // Saved before the first render reads the streak, so today counts straight away.
  const [streak] = useState(() => {
    const s = summarize(game, ctx)
    if (s.tier) saveResult(ctx.puzzle.id, { gold: game.gold, tier: s.tier })
    if (isToday && puzzle.date) recordDay(puzzle.date)
    return puzzle.date ? streakOn(puzzle.date) : 0
  })
  useEffect(() => {
    sectionRef.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(null), 2500)
    return () => window.clearTimeout(id)
  }, [copied])

  // Today's score curve (mock values until plays are recorded; see src/content/scores.ts).
  const [scores, setScores] = useState<ScoreDistribution | null>(null)
  useEffect(() => {
    let live = true
    loadScores(puzzle).then((d) => live && setScores(d), () => undefined)
    return () => {
      live = false
    }
  }, [puzzle])

  const sum = summarize(game, ctx)
  const tier = sum.tier ?? 'fool'
  const marks = shareMarks(game)
  // The reveal: what today's gold answers had in common, with a few of the best known.
  const famousGold = [...ctx.finalists].sort((a, b) => pickShare(ctx, b) - pickShare(ctx, a)).slice(0, 4).map((id) => ctx.byId.get(id)?.name)
  // One row per filter (passed, salvaged or missed), then the Claim Jumper.
  const rows: { what: string; gold: number | null; muted?: boolean }[] = []
  for (const e of game.log) {
    const f = (k: number) => `${k + 1} · ${puzzle.filters[k].label}`
    const slow = (pace: number) => (pace < 1 ? ' · half pay (slow)' : '')
    if (e.type === 'reveal' && e.survived) rows.push({ what: f(e.filterIndex) + slow(e.pace), gold: e.gold })
    else if (e.type === 'salvage') rows.push(e.ok ? { what: `${f(e.filterIndex)} · rescued, half${slow(e.pace)}`, gold: e.gold } : { what: `${f(e.filterIndex)} · missed`, gold: null })
    else if (e.type === 'claim') rows.push({ what: e.jumped ? 'Claim Jumper · stole half' : 'Claim Jumper · dodged', gold: e.gold })
    else if (e.type === 'walk') rows.push({ what: 'Claim Jumper · walked away', gold: 0, muted: true })
  }
  if (sum.end === 'busted') rows.push({ what: 'Claim Jumper · not reached', gold: null, muted: true })
  const line = verdictLine(game, ctx)

  const share = async () => {
    sound.cue({ cue: 'share' })
    const result = await shareOrCopy(shareText(game, ctx) + (isToday && streak >= 2 ? `
🔥 ${streak}-day streak` : ''))
    if (result === 'copied') setCopied('Copied')
    else if (result === 'failed') setCopied('Copy failed')
  }

  return (
    <>
      <div className="layout-col layout-top">
        <section ref={sectionRef} tabIndex={-1} aria-label="Your result" style={{ ...walnut(TIER_COLOR[tier]), display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 14px', outline: 'none' }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={label('#e8d3a8', 11)}>
              Pan #{puzzle.number} · {puzzle.prompt}
            </span>
            <SoundButton size={26} />
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <NugsBadge variant={tier} size={50} label={`Nugs as ${TIER_NAME[tier]}`} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <h1 style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 'clamp(19px, 5.5vw, 32px)', lineHeight: 1.05, color: TIER_COLOR[tier], textShadow: '2px 2px 0 #1a0f0b' }}>{TIER_NAME[tier]}</h1>
              <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 17, lineHeight: 1.15, color: '#fbe8c0' }}>“{sum.answer?.name}”</p>
            </div>
            <div style={{ marginLeft: 'auto', textAlign: 'right', flex: 'none' }}>
              <span style={{ display: 'block', fontFamily: FONT.rye, fontSize: 30, lineHeight: 1, color: '#ffd34d' }}>{formatGold(game.gold)}</span>
              <span style={label('#a8916c', 10)}>/ {formatGold(MAX_GOLD)} gold</span>
            </div>
          </div>
          <p style={{ margin: 0, fontFamily: FONT.elite, fontSize: 14, lineHeight: 1.35, color: '#e8d3a8' }}>{line}</p>
          <ScoreCurve dist={scores} gold={game.gold} />
        </section>
      </div>

      {/* On phones the pan and Nugs show through here; the details follow below the fold. */}
      <div className="layout-gap result-gap" />

      <div className="layout-col layout-bottom">
        {puzzle.vein && (
          <section aria-label="The vein" style={{ ...walnut('#7a4c22'), padding: '9px 14px 10px' }}>
            <span style={label('#ffd34d', 10)}>The vein</span>
            <p style={{ margin: '2px 0 0', fontFamily: FONT.elite, fontSize: 17, lineHeight: 1.25, color: '#fbe8c0' }}>{puzzle.vein}</p>
            {famousGold.length > 0 && <p style={{ margin: '3px 0 0', fontFamily: FONT.elite, fontSize: 13, color: '#c9b48c' }}>Gold: {famousGold.join(', ')}…</p>}
          </section>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
          <button type="button" onClick={share} aria-live="polite" style={{ ...goldButton, height: 48 }}>
            {copied ?? 'Share'}
          </button>
          <button type="button" onClick={onBack} style={{ ...darkButton, height: 48 }}>
            Back to camp
          </button>
        </div>
        <p style={{ ...label('#bff5ea', 11), margin: 0, alignSelf: 'center', padding: '3px 8px', background: '#0a2a2fcc' }}>{isToday ? `Next pan in ${untilMidnight(now)}` : `Pan #${puzzle.number} · ${formatPanDate(dateMs(puzzle.date!))}`}</p>
        <section aria-label="Gold breakdown" style={{ ...walnut('#7a4c22'), padding: '10px 14px' }}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
            {rows.map((r) => (
              <li key={r.what} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, ...label(r.muted ? '#8a7458' : '#e8d3a8', 12), letterSpacing: 1 }}>
                <span>{r.what}</span>
                <span style={{ color: r.muted ? '#8a7458' : r.gold === null ? '#ffb3a6' : r.gold < 0 ? '#ffb3a6' : '#ffd34d', fontWeight: 600 }}>{r.gold === null ? (r.muted ? '–' : '✗') : signed(r.gold)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-label="Claim ticket" style={{ ...parchment, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '10px 14px' }}>
          <span style={label('#7a4c22', 11)}>Claim ticket · PANFUL #{puzzle.number}</span>
          <p aria-label={`${formatGold(game.gold)} gold, ${TIER_NAME[tier]}`} style={{ margin: 0, fontSize: 24, letterSpacing: 2, lineHeight: 1.2, textAlign: 'center' }}>
            {marks.filters.map((m) => SHARE_EMOJI[m]).join('')}
            {marks.claim && <span style={{ marginLeft: 10 }}>{SHARE_EMOJI[marks.claim]}</span>}
          </p>
          <span style={label('#3a1a1e', 11)}>
            {formatGold(game.gold)} gold{isToday && streak > 0 ? ` · 🔥 ${streak}-day streak` : ''}
          </span>
        </section>
        {/* The whole pan, step by step: below the fold on phones (scroll down to it), beside the pan on wide screens. */}
        <Track ctx={ctx} game={game} open />
      </div>
    </>
  )
}
