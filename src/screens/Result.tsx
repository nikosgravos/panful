import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { sound } from '../audio/sound'
import { DAYS, loadScores, todaysDay } from '../content'
import { FILTER_COUNT, SWEEP_GOLD, TIER_NAME, formatGold, pickShare, shareText, summarizeDay, type Day, type GameState, type PuzzleContext, type ScoreDistribution } from '../engine'
import { dateMs, formatPanDate, untilMidnight } from '../ui/format'
import { ScoreCurve } from '../ui/ScoreCurve'
import { SoundButton } from '../ui/SoundButton'
import { useNow } from '../ui/hooks'
import { NugsBadge } from '../ui/NugsBadge'
import { FONT, darkButton, label, ring, tintButton, walnut } from '../ui/pixel'
import { recordDay, saveResult, streakOn } from '../ui/results'
import { shareOrCopy } from '../ui/share'
import { TIER_COLOR } from '../ui/tiers'

export interface ResultProps {
  day: Day
  ctxs: readonly (PuzzleContext | null)[]
  games: readonly GameState[]
  /** Today's day (vs one replayed from the archive). */
  isToday: boolean
  onBack: () => void
}

export function Result({ day, ctxs, games, isToday, onBack }: ResultProps) {
  const now = useNow()
  const [copied, setCopied] = useState<'Copied' | 'Copy failed' | null>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const sum = summarizeDay(games)
  const tier = sum.tier ?? 'fool'
  // Every gold accent on this screen takes the tier's colour (index.css: --accent).
  const accent = TIER_COLOR[tier]
  const tinted = { '--accent': accent } as CSSProperties

  // Saved before the first render reads the streak, so this pan counts straight away (any pan: one
  // played early joins the streak once the days before it are played).
  const [streak] = useState(() => {
    if (sum.tier) saveResult(day.id, { gold: sum.gold, tier: sum.tier })
    recordDay(day.date)
    return streakOn(todaysDay(Date.now()).date, undefined, DAYS[0].date)
  })
  useEffect(() => {
    sectionRef.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(null), 2500)
    return () => window.clearTimeout(id)
  }, [copied])

  // The day's score curve (mock values until plays are recorded; see src/content/scores.ts).
  const [scores, setScores] = useState<ScoreDistribution | null>(null)
  useEffect(() => {
    let live = true
    loadScores(day).then((d) => live && setScores(d), () => undefined)
    return () => {
      live = false
    }
  }, [day])

  const share = async () => {
    sound.cue({ cue: 'share' })
    const result = await shareOrCopy(shareText(games, day) + (isToday && streak >= 2 ? `\n${streak}-day streak` : ''))
    if (result === 'copied') setCopied('Copied')
    else if (result === 'failed') setCopied('Copy failed')
  }

  return (
    <>
      <div className="layout-col layout-top" style={tinted}>
        <section ref={sectionRef} tabIndex={-1} aria-label="Your result" style={{ ...walnut(TIER_COLOR[tier]), background: 'var(--walnut, #2a1a14)', display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 14px 12px', outline: 'none' }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={label('#e8d3a8', 11)}>
              #{day.number} · {isToday ? 'Today' : formatPanDate(dateMs(day.date))}
            </span>
            <SoundButton size={24} />
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <NugsBadge variant={tier} size={50} label={`Nugs as ${TIER_NAME[tier]}`} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
              <h1 style={{ margin: 0, fontFamily: FONT.rye, fontWeight: 400, fontSize: 'clamp(19px, 5.5vw, 30px)', lineHeight: 1.05, color: TIER_COLOR[tier], textShadow: '2px 2px 0 #1a0f0b' }}>{TIER_NAME[tier]}</h1>
              <span style={{ fontFamily: FONT.elite, fontSize: 14, color: '#e8d3a8' }}>
                <span className="struck-dots" aria-label={`${sum.struck} of ${games.length} struck`}>
                  {games.map((g, i) => (
                    <i key={i} className={g.end === 'struck' ? 'on' : undefined} />
                  ))}
                </span>
                {sum.bonus > 0 && ` +${SWEEP_GOLD}`}
              </span>
            </div>
            <span style={{ marginLeft: 'auto', flex: 'none', fontFamily: FONT.rye, fontSize: 32, lineHeight: 1, color: accent }}>{formatGold(sum.gold)}</span>
          </div>
          {/* One line a round: its prompt, a square per pan (how many rules it passed, or ✓ for the vein), its gold. */}
          <ol className="day-rounds" aria-label="Your rounds">
            {games.map((g, i) => {
              const ctx = ctxs[i]
              const r = day.rounds[i]
              const name = (id: string) => ctx?.byId.get(id)?.name ?? id
              const said = (p: GameState['pans'][number]) => (p.timedOut ? 'time ran out' : `${name(p.answerId)}: ${p.passed >= FILTER_COUNT ? 'struck gold' : `${p.passed} of ${FILTER_COUNT}`}`)
              return (
                <li key={g.puzzleId} className="day-round">
                  <span className="day-round-num" aria-hidden>
                    {i + 1}
                  </span>
                  <span className="day-round-prompt">{r.prompt}</span>
                  <span className="day-round-pans" role="img" aria-label={g.pans.map(said).join(', ')}>
                    {g.pans.map((p, j) => (
                      <i key={j} className={p.timedOut ? 'lost' : p.passed >= FILTER_COUNT ? 'struck' : undefined} title={said(p)}>
                        {p.timedOut ? '–' : p.passed >= FILTER_COUNT ? <Check /> : p.passed}
                      </i>
                    ))}
                  </span>
                  <span className={`day-round-gold${g.end === 'struck' ? '' : ' dry'}`}>{formatGold(g.gold)}</span>
                </li>
              )
            })}
          </ol>
          <p className="day-key" aria-hidden>
            <i>3</i> rules passed <i className="struck"><Check /></i> struck gold <i className="lost">–</i> out of time
          </p>
        </section>
        {/* Where you stand among today's panners, on a card of its own in the tier's colour. */}
        <ScoreCurve dist={scores} gold={sum.gold} color={accent} />
      </div>

      {/* On phones the pan and Nugs show through here; every accepted answer follows below the fold. */}
      <div className="layout-gap result-gap" />

      <div className="layout-col layout-bottom" style={tinted}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
          <button type="button" onClick={share} aria-live="polite" style={{ ...tintButton(accent), height: 48 }}>
            {copied ?? 'Share'}
          </button>
          <button type="button" onClick={onBack} style={{ ...darkButton, height: 48 }}>
            Camp
          </button>
        </div>
        <p style={{ ...label(accent, 11), margin: '2px 0', alignSelf: 'center', padding: '4px 10px 3px', background: 'var(--glass)', boxShadow: ring(2, '#1a0f0b') }}>{isToday ? `Next pan in ${untilMidnight(now)}` : formatPanDate(dateMs(day.date))}</p>
        {day.rounds.map((r, i) => {
          const ctx = ctxs[i]
          if (!ctx) return null
          const all = [...ctx.vein].sort((a, b) => pickShare(ctx, b) - pickShare(ctx, a))
          return (
            <details key={r.id} className="answers">
              <summary>
                <span className="answers-round">{i + 1}</span>
                <span className="answers-title">
                  <span className="answers-prompt">{r.prompt}</span>
                  <span className="answers-count">
                    {r.vein ? `The vein: ${r.vein}` : 'The vein'} · {formatGold(all.length)} {all.length === 1 ? 'answer' : 'answers'}
                  </span>
                </span>
              </summary>
              <ul className="vein-list">
                {all.map((id) => (
                  <li key={id}>{ctx.byId.get(id)?.name ?? id}</li>
                ))}
              </ul>
            </details>
          )
        })}
      </div>
    </>
  )
}

/** The ✓ on a struck pan's square, as on the pan's badges. */
function Check() {
  return (
    <svg viewBox="-5 -5 10 10" width="9" height="9" aria-hidden>
      <path d="M -3.6 0.2 L -1.1 2.8 L 3.8 -2.7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
