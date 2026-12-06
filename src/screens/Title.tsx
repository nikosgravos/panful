import { useCallback, useState } from 'react'
import { TIER_NAME, formatGold, type Day } from '../engine'
import { dateMs, formatPanDate } from '../ui/format'
import { FONT, darkButton, drop, goldButton, label, ring, shadow } from '../ui/pixel'
import { Settings, SettingsButton } from '../ui/Settings'
import { SoundButton } from '../ui/SoundButton'
import { TIER_COLOR } from '../ui/tiers'
import { Tutorial } from '../ui/Tutorial'
import { tutorialSeen } from '../ui/tutorialSeen'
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
  const [{ best, streak }] = useState(() => ({ best: loadResults()[day.id], streak: streakOn(day.date) }))
  // The picture guide: opened from Settings, and by itself the first time someone taps Pan (then it
  // ends by starting).
  const [tutorial, setTutorial] = useState<'guide' | 'start' | null>(null)
  const closeTutorial = useCallback(() => setTutorial(null), [])
  const [settings, setSettings] = useState(false)
  const closeSettings = useCallback(() => setSettings(false), [])

  return (
    <>
      <div className="sound-corner">
        <SoundButton size={36} />
        <SettingsButton size={36} onClick={() => setSettings(true)} />
      </div>
      <div className="layout-col layout-top title-top">
        <h1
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
          PANFUL
        </h1>
        <div style={{ padding: '7px 16px', background: '#2a1a14', boxShadow: shadow(ring(3, '#f2b325'), drop('#1a0f0b', 7)) }}>
          <p style={{ ...label('#ffd34d', 14), margin: 0, letterSpacing: 6 }}>The daily pan</p>
        </div>
      </div>

      <div className="layout-gap" />

      <div className="layout-col layout-bottom">
        <section aria-label="Today's pan" style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
          <span style={{ ...label('#ffd34d', 11), textAlign: 'center', textShadow: '1px 1px 0 #0a2a2f, 0 0 4px #0a2a2f' }}>
            #{day.number} · {isToday ? 'Today' : formatPanDate(dateMs(day.date))}
          </span>
          <div className="how-row">
            <details className="how-menu">
              <summary>
                <span>How to play</span>
              </summary>
              <ol className="how">
                <li>Name anything that fits the prompt.</li>
                <li>Each ring of the pan hides a rule. Red: it caught you. Gold: you got through.</li>
                <li>Clear all five to strike gold. Fewer pans, more gold.</li>
                <li>5 prompts a day, 6 pans each, 45 seconds per pan. Run out of time and the prompt ends.</li>
              </ol>
            </details>
          </div>
          {best && (
            <span style={{ ...label(TIER_COLOR[best.tier], 11), marginTop: 2, textAlign: 'center', textShadow: '1px 1px 0 #0a2a2f, 0 0 4px #0a2a2f' }}>
              {formatGold(best.gold)} · {TIER_NAME[best.tier]}
            </span>
          )}
        </section>
        <button type="button" onClick={() => (tutorialSeen() ? onStart() : setTutorial('start'))} disabled={!ready} aria-busy={!ready} style={{ ...goldButton, height: 60, fontSize: 22, letterSpacing: 5, opacity: ready ? 1 : 0.7 }}>
          {loadError ? "Couldn't load" : ready ? 'Pan' : '…'}
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {isToday && streak > 0 && (
            <span aria-label={`${streak}-day streak`} style={{ ...label('#ffd34d', 13), padding: '0 12px', height: 40, display: 'flex', alignItems: 'center', background: '#1a0f0bcc', boxShadow: ring(2, '#7a4c22') }}>
              {streak}-day streak
            </span>
          )}
          <button type="button" onClick={isToday ? onArchive : onToday} style={{ ...darkButton, flex: 1, height: 40, fontSize: 13 }}>
            {isToday ? 'Previous pans' : 'Today'}
          </button>
        </div>
      </div>
      {settings && (
        <Settings
          onClose={closeSettings}
          onGuide={() => {
            setSettings(false)
            setTutorial('guide')
          }}
        />
      )}
      {tutorial && (
        <Tutorial
          doneLabel={tutorial === 'start' ? 'Start panning' : 'Got it'}
          onClose={closeTutorial}
          onDone={() => {
            setTutorial(null)
            if (tutorial === 'start') onStart()
          }}
        />
      )}
    </>
  )
}
