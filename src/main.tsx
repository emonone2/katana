import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { start, type Game, type HUD } from './game'
import { stages } from './course'
import '@fontsource/cinzel/latin-600.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-700.css'
import './style.css'
import logoUrl from './assets/katana-logo.webp'
import notices from '../THIRD-PARTY.txt?raw'

document.head.appendChild(document.createComment(notices))

function Seal() {
  return <img src={logoUrl} alt="" aria-hidden="true" className="seal" draggable={false} />
}
function Icon({ name }: { name: string }) {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'strike' && <path d="M4 20l5-5m-4-2 6 6M8 13l10-10 3-.5-.5 3-10 10" />}
      {name === 'guard' && <path d="M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM12 6v12" />}
      {name === 'pause' && <path strokeWidth="3.3" d="M8.3 5.5v13m7.4-13v13" />}
      {name === 'jump' && <path d="m4 12 8-8 8 8M12 5v15M5 21h14" />}
      {name === 'run' && (
        <path d="m3 17 6-6-5-1m2-4 5-2 4 5 6 1m-7-2-2 5 5 2-1 6M9 13l-2 4H2M17 4a1.3 1.3 0 1 0-.1 0" />
      )}
      {name === 'mouse' && (
        <>
          <rect x="5" y="2" width="14" height="20" rx="7" />
          <path d="M12 6v4" />
        </>
      )}
      {(name === 'sound' || name === 'mute') && (
        <>
          <path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3Z" />
          <path d={name === 'sound' ? 'M15.5 8.5q3 3.5 0 7M18.4 5.3q6 6.7 0 13.4' : 'M16 9l6 6m0-6-6 6'} />
        </>
      )}
    </svg>
  )
}
function Guide() {
  return (
    <div className="guide">
      <span>
        {'WASD'.split('').map((k) => (
          <kbd key={k}>{k}</kbd>
        ))}{' '}
        Move
      </span>
      <span>
        <Icon name="mouse" /> Drag to look
      </span>
      <span>
        <kbd>Space</kbd> Jump
      </span>
      <span>
        <kbd>Shift</kbd> Run
      </span>
      <span>
        <kbd>E</kbd> Interact
      </span>
    </div>
  )
}
function TouchControls({ game, action }: { game: Game; action: boolean }) {
  const knob = useRef<HTMLSpanElement>(null)
  function move(e: PointerEvent<HTMLDivElement>) {
    const el = e.currentTarget
    if (!el.hasPointerCapture(e.pointerId)) return
    const r = el.getBoundingClientRect()
    const x = e.clientX - r.x - r.width / 2,
      z = e.clientY - r.y - r.height / 2
    const value = game.stick.set(x / 39, 0, z / 39).clampLength(0, 1)
    knob.current!.style.transform = 'translate(' + value.x * 35 + 'px,' + value.z * 35 + 'px)'
    if (value.length() < 0.12) value.setScalar(0)
  }
  function press(code: string) {
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        game.key(code, true)
      },
      onLostPointerCapture: () => game.key(code, false),
    }
  }
  return (
    <div className="touch">
      <div
        className="stick"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          move(e)
        }}
        onPointerMove={move}
        onLostPointerCapture={() => {
          game.stick.setScalar(0)
          knob.current!.style.transform = ''
        }}
      >
        <span ref={knob} />
      </div>
      <button className="jump" aria-label="Jump" {...press('Space')}>
        <Icon name="jump" />
      </button>
      <button className="run" aria-label="Run" {...press('ShiftLeft')}>
        <Icon name="run" />
      </button>
      <button className="guard" aria-label="Guard" {...press('KeyQ')}>
        <Icon name="guard" />
      </button>
      <button className="sneak" aria-label="Crouch" {...press('KeyC')}>
        Sneak
      </button>
      <button className="heavy" aria-label="Heavy attack" {...press('KeyG')}>
        Heavy
      </button>
      <button className="strike" aria-label="Attack" {...press('KeyF')}>
        <Icon name="strike" />
      </button>
      {action && (
        <button className="use" {...press('KeyE')}>
          Use
        </button>
      )}
    </div>
  )
}

function Menu({ game, h }: { game: Game; h: HUD }) {
  const won = h.mode === 'won',
    settings = h.mode === 'settings'
  return (
    <div className="backdrop">
      <section className="panel" role="dialog" aria-modal="true" aria-label={h.mode}>
        <Seal />
        <div className="eyebrow">Katana</div>
        <h1>{won ? 'Summit reached' : settings ? 'Settings' : 'Journey paused'}</h1>
        {settings ? (
          <>
            <label>Graphics</label>
            <div className="options">
              {['Low', 'Medium', 'High', 'Ultra'].map((label, i) => (
                <button key={label} aria-pressed={h.quality === i} onClick={() => game.quality(i)}>
                  {label}
                </button>
              ))}
            </div>
            <label>Light</label>
            <div className="options">
              {['Dawn', 'Dusk', 'Night', 'Morning', 'Afternoon', 'Cycle'].map((label, i) => (
                <button key={label} aria-pressed={h.lighting === i} onClick={() => game.sky(i)}>
                  {label}
                </button>
              ))}
            </div>
            <label>Weather</label>
            <div className="options">
              {['Auto', 'Clear', 'Heavy rain', 'Cloudy', 'Light rain', 'Mist', 'Wind'].map((label, i) => (
                <button key={label} aria-pressed={h.weather === i} onClick={() => game.climate(i)}>
                  {label}
                </button>
              ))}
            </div>
            <label htmlFor="volume">Volume · {Math.round(h.volume * 100)}%</label>
            <input
              id="volume"
              type="range"
              min="0"
              max="1"
              step=".01"
              value={h.volume}
              onChange={(e) => game.volume(+e.target.value)}
            />
            <button onClick={game.sound}>Sound {h.sound ? 'on' : 'off'}</button>
            <button className="primary" onClick={game.pause}>
              Back
            </button>
          </>
        ) : won ? (
          <>
            <p>You rang all three bells and crossed the seven mountain passes.</p>
            <p>Mountain seals found · {h.seals} / 3</p>
            <button className="primary" onClick={() => game.restart(0)}>
              Play again
            </button>
          </>
        ) : (
          <>
            <button className="primary" onClick={game.pause}>
              Resume
            </button>
            <button onClick={() => game.setMode('settings')}>Settings</button>
            <button onClick={() => game.restart(h.stage)}>Return to checkpoint</button>
            {h.stage !== 0 && <button onClick={() => game.restart(0)}>Restart journey</button>}
            <p>Mountain seals · {h.seals} / 3</p>
            {h.blessed && <p>Amber blessing · Survive one fatal blow</p>}
            <div className="desktop">
              <Guide />
              <small>
                F to attack · G for heavy · Tap Q to parry or hold to guard · C to crouch · R to center camera
                · Esc to pause
              </small>
            </div>
            <small className="mobile">
              Drag to look · Double tap to recenter · Tap shield to parry, then strike to counter
            </small>
          </>
        )}
      </section>
    </div>
  )
}
function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [h, setHud] = useState<HUD>()
  const [error, setError] = useState(false)
  const game = useRef<Game | undefined>(undefined)
  useEffect(() => {
    start(canvas.current!, setHud)
      .then((g) => {
        game.current = g
        g.hud()
      })
      .catch((e) => {
        console.error(e)
        setError(true)
      })
  }, [])
  const g = game.current
  return (
    <main>
      <canvas ref={canvas} aria-label="Katana, third-person mountain platformer" />
      <div className="wash" />
      {!h || !g ? (
        <div className="loading">
          <Seal />
          <h1>Katana</h1>
          {error ? (
            <>
              <p>Unable to start the game. Use a browser with WebGL 2 enabled.</p>
              <button onClick={() => location.reload()}>Retry</button>
            </>
          ) : (
            <div className="loader" />
          )}
        </div>
      ) : h.mode === 'playing' ? (
        <>
          <header>
            <div className="location">
              <Seal />
              <div>
                <h1 key={h.stage}>{stages[h.stage].name}</h1>
                <div className="progress" aria-label={'Checkpoint ' + (h.stage + 1) + ' of 7'}>
                  {stages.map((s, i) => (
                    <i key={s.name} className={i <= h.stage ? 'passed' : ''} />
                  ))}
                </div>
              </div>
            </div>
            <div className="tools">
              <button
                aria-label={h.sound ? 'Mute' : 'Enable sound'}
                title={h.sound ? 'Mute' : 'Enable sound'}
                onClick={g.sound}
              >
                <Icon name={h.sound ? 'sound' : 'mute'} />
              </button>
              <button aria-label="Pause" title="Pause (Esc)" onClick={g.pause}>
                <Icon name="pause" />
              </button>
            </div>
          </header>
          {(h.hp < 100 || h.enemy > 0) && (
            <aside className="status">
              <div>
                {h.blocking ? 'Guarding' : 'Health'} <meter min="0" max="100" value={h.hp} />
              </div>
              {h.enemy > 0 && (
                <div>
                  Sentinel <meter min="0" max="90" value={h.enemy} />
                </div>
              )}
            </aside>
          )}
          {h.hurt && <div className="hurt" />}
          {h.enemy > 0 && !h.hint && (
            <footer>
              <div className="guide">
                <span>
                  <kbd>F</kbd> Chain strikes · <kbd>G</kbd> Heavy
                </span>
                <span>
                  <kbd>Q</kbd> Parry / hold to guard
                </span>
              </div>
            </footer>
          )}
          {h.guide && !h.enemy && !h.hint && (
            <footer>
              <Guide />
            </footer>
          )}
          {h.hint && (
            <div className="hint">
              {h.action && <kbd>E</kbd>}
              {h.hint}
            </div>
          )}
          <TouchControls game={g} action={h.action} />
          <div className={h.fall ? 'fade fall' : 'fade'} />
        </>
      ) : (
        <Menu game={g} h={h} />
      )}
      <a
        className="credit"
        href="https://web.facebook.com/md.ar.emon.2024"
        target="_blank"
        rel="noopener noreferrer"
      >
        made by AR Emon
      </a>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
