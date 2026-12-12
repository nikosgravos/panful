import { useCallback, useState, type CSSProperties } from 'react'
import { DAYS } from '../content'
import { TIER_NAME, formatGold, type Day } from '../engine'
import { dateMs, formatPanDate } from '../ui/format'
import { FONT, darkButton, drop, goldButton, label, ring, shadow } from '../ui/pixel'
import { Settings, SettingsButton } from '../ui/Settings'
import { SoundButton } from '../ui/SoundButton'
import { TIER_COLOR } from '../ui/tiers'
import { Tutorial } from '../ui/Tutorial'
import { loadResults, streakOn } from '../ui/results'

export interface TitleProps {
  day: Day
  /** Today's pan, or one picked from the archive. */
  isToday: boolean
  /** The first round's answer pool has loaded. */
  ready: boolean
  loadError: string | null
  onStart: () => void
  onArchive: () => void
  onToday: () => void
}

/** The logo, one big button, and how to play behind a toggle. */
export function Title({ day, isToday, ready, loadError, onStart, onArchive, onToday }: TitleProps) {
  // Read once per visit to the title screen: your best on this pan, and your daily streak.
  const [{ best, streak }] = useState(() => ({ best: loadResults()[day.id], streak: streakOn(day.date, undefined, DAYS[0].date) }))
  // The picture guide, opened from Settings.
  const [tutorial, setTutorial] = useState(false)
  const closeTutorial = useCallback(() => setTutorial(false), [])
  const [settings, setSettings] = useState(false)
  const closeSettings = useCallback(() => setSettings(false), [])

  return (
    <>
      <div className="sound-corner">
        <SoundButton size={28} />
        <SettingsButton size={28} onClick={() => setSettings(true)} />
      </div>
      <div className="layout-col layout-top title-top">
        <h1
          className="logo"
          aria-label="PANFUL"
          style={{
            margin: 0,
            fontFamily: FONT.rye,
            fontWeight: 400,
            // Six letters: shrink on narrow phones so the title never overflows.
            fontSize: 'clamp(52px, 17vw, 76px)',
            lineHeight: 1,
            letterSpacing: 4,
            color: '#ffd34d',
            textShadow: '-2px 0 0 #3a1a1e, 2px 0 0 #3a1a1e, 0 -2px 0 #3a1a1e, 0 2px 0 #3a1a1e, 4px 4px 0 #b8650a, 7px 7px 0 #3a1a1e',
          }}
        >
          {/* The letters bob in a gentle wave, under the screen lines like the scene (index.css: .logo). */}
          {'PANFUL'.split('').map((ch, i) => (
            <span key={i} aria-hidden style={{ '--i': i } as CSSProperties}>
              {ch}
            </span>
          ))}
        </h1>
        <div style={{ padding: '7px 16px', background: '#2a1a14', boxShadow: shadow(ring(2, '#f2b325'), drop('#1a0f0b', 7)) }}>
          <p style={{ ...label('#ffd34d', 14), margin: 0, letterSpacing: 6 }}>The daily pan</p>
        </div>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section aria-label="How to play" style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
          <div className="how-row">
            <details className="how-menu">
              <summary>
                <span>How to play</span>
              </summary>
              <ol className="how">
                <li>Name anything that fits the prompt.</li>
                <li>Each ring of the pan hides a rule. Red: it caught you. Gold: you got through.</li>
                <li>Clear all five to strike gold. Fewer pans, more gold.</li>
                <li>5 prompts a day, 6 pans each: 40 seconds for the first pan, 30 for each after. Run out of time and the prompt ends.</li>
              </ol>
            </details>
          </div>
        </section>
        {/* The big button bobs gently in a soft gold glow (index.css: .pan-cta). */}
        <button type="button" className="pan-cta" onClick={onStart} disabled={!ready} aria-busy={!ready} style={{ ...goldButton, height: 60, fontSize: 32, letterSpacing: 6, opacity: ready ? 1 : 0.7 }}>
          {loadError ? "Couldn't load" : ready ? 'Pan' : '…'}
        </button>
        {/* Under it, as on Krillion: the day (and your best on it) on the left, small buttons on the right. */}
        <div className="title-foot">
          <span className="title-day" style={label('#ffd34d', 11)}>
            #{day.number} · {isToday ? 'Today' : formatPanDate(dateMs(day.date))}
            {best && (
              <span style={{ display: 'block', marginTop: 3, color: TIER_COLOR[best.tier] }}>
                {formatGold(best.gold)} · {TIER_NAME[best.tier]}
              </span>
            )}
          </span>
          <span className="title-actions">
            {isToday && streak > 0 && (
              <span className="title-streak" aria-label={`${streak}-day streak`} style={{ ...label('#ffd34d', 11), padding: '0 10px', height: 32, display: 'flex', alignItems: 'center', background: '#1a0f0b', boxShadow: ring(2, '#7a4c22') }}>
                Streak {streak}
              </span>
            )}
            <button type="button" className="title-prev" onClick={isToday ? onArchive : onToday} style={{ ...darkButton, height: 32, padding: '0 12px', fontSize: 16, letterSpacing: 1.5 }}>
              {isToday ? 'All pans' : 'Today'}
            </button>
          </span>
        </div>
      </div>
      {settings && (
        <Settings
          onClose={closeSettings}
          onGuide={() => {
            setSettings(false)
            setTutorial(true)
          }}
        />
      )}
      {tutorial && <Tutorial onClose={closeTutorial} />}
    </>
  )
}
