import { useFilm } from '../hooks/useFilm'
import SigLine from './SigLine.jsx'
import StoryEnd from './StoryEnd.jsx'
import { CUES, STATES, firedAt } from '../lib/rail.js'

/**
 * RailStory — the electromagnetic launcher as a film (/work/rail-launcher).
 * It follows the firmware's state machine. Scroll plays everything but the
 * shot itself, which goes off in real time when scroll crosses FIRE_AT; the
 * replay then puts it back under the reader's hand. Picture: src/three/rail.js.
 */
const LABELS = [
  ...STATES.flatMap((s, i) => [[`s${i}`, s, 0.125, 0.41]]),
  ['s3', STATES[3], 0.965, 1.01],
  ['bank', 'Capacitors', 0.43, 0.53],
  ['hall', 'Hall sensors', 0.76, 0.86],
  ['mcu', 'Microcontroller', 0.885, 0.94],
]
const FACTS = [
  ['State machine', 'Four states, one way through them. Over 50 fire cycles, zero unsafe transitions.'],
  ['Timing', 'STM32 timers switch the high-current stage with microsecond precision.'],
  ['Position', 'Hall-effect feedback tracks the projectile in real time.'],
  ['Interference', 'Interrupt-safe firmware, hardened against the noise of its own discharge.'],
]

function play(p, film) {
  film.classList.toggle('is-fired', firedAt(film.classList.contains('is-fired'), p))
}

export default function RailStory({ ready, onBack, onNext }) {
  const { filmRef, canvasRef, labelsRef, on } = useFilm({
    load: () => import('../three/rail.js'), cues: CUES, labels: LABELS, play,
  })

  return (
    <main id="content" className={`buck rail${ready ? ' is-ready' : ''}`}>
      <section className="bk-film" ref={filmRef}>
        <div className="bk-screen">
          <canvas
            ref={canvasRef}
            className={`bk-canvas${on ? ' is-on' : ''}`}
            role="img"
            aria-label="A line-drawn electromagnetic launcher. Scrolling walks through its four states, charges its capacitors and looks down the barrel; one more scroll fires it, and then the shot can be replayed slowly."
          />
          <div className="bk-labels" ref={labelsRef} aria-hidden="true">
            {LABELS.map(([key, text], i) => (
              <span key={i} className={`bk-label is-${key}`}><b>{text}</b></span>
            ))}
          </div>
          <i className="rl-flash" aria-hidden="true" />

          <div className="bk-words">
            <div className="bk-beat is-title" data-cue="title">
              <h1 className="bk-h1">Fire only <em>when told</em></h1>
              <div>
                <p className="bk-text">
                  An electromagnetic launcher stores up energy and lets go of it all at once.
                  I wrote the firmware that decides when.
                </p>
                <span className="bk-hint">Scroll to start it up</span>
              </div>
            </div>

            <div className="bk-beat" data-cue="init">
              <h2 className="bk-h2">Four states, <em>one way through</em></h2>
              <p className="bk-text">
                Initialise, arm, fire, shut down. The launcher is always in exactly one of them,
                and each one only opens the door to the next.
              </p>
            </div>

            <div className="bk-beat" data-cue="refuse">
              <h2 className="bk-h2">No <em>shortcuts</em></h2>
              <p className="bk-text">
                Ask it to fire before it is armed and it stays where it is. That was tested over more
                than 50 fire cycles, without one unsafe transition.
              </p>
            </div>

            <div className="bk-beat" data-cue="arm">
              <h2 className="bk-h2">Armed, <em>and filling</em></h2>
              <p className="bk-text">
                The capacitors take on charge. From here on, all that energy is waiting for a single signal.
              </p>
            </div>

            <div className="bk-beat is-hush" data-cue="hush">
              <p>Your scroll is the signal.</p>
            </div>

            <div className="bk-beat is-gone" data-cue="gone">
              <h2 className="bk-h2"><em>Gone.</em></h2>
              <p className="bk-text">Too quick to see anything. So, again, slowly. This time you move it.</p>
            </div>

            <div className="bk-beat" data-cue="replay">
              <h2 className="bk-h2">Timed to <em>the microsecond</em></h2>
              <p className="bk-text">
                Hardware timers switch the power stage, and Hall sensors report the projectile
                as it goes by. Every bump in the white line is one of them seeing it pass.
              </p>
            </div>

            <div className="bk-beat" data-cue="storm">
              <h2 className="bk-h2">Calm in <em>its own storm</em></h2>
              <p className="bk-text">
                Letting go of that much current throws off heavy interference, right next to the
                chip in charge. The firmware is hardened to keep its head.
              </p>
            </div>

            <div className="bk-beat" data-cue="safe">
              <h2 className="bk-h2">Shut down, <em>safe again</em></h2>
              <p className="bk-text">The last state. The energy is gone, and nothing moves until it is told to.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="bk-end">
        <h2 className="bk-h2">What <em>I built</em></h2>
        <SigLine />
        <dl className="bk-list rl-list">
          {FACTS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
        </dl>
        <p className="bk-note">
          Academic project, 2023. Written in C on an STM32. The launcher in this film is an
          illustration of how it works, not a drawing of the hardware.
        </p>
        <StoryEnd onBack={onBack} onNext={onNext} next="V2V Visible-Light Communication" href="/work/v2v-light" />
      </section>
    </main>
  )
}
