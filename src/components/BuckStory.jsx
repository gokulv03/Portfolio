import { useFilm } from '../hooks/useFilm'
import SigLine from './SigLine.jsx'
import StoryEnd from './StoryEnd.jsx'
import { CUES, cycleAt, areaRatio, filterAt } from '../lib/buck.js'

/**
 * BuckStory — the master's thesis as a film (/work/buck-converter). One board
 * fills the screen and stays there while scroll flies the camera through it
 * (src/three/buck.js); the words come and go beside it. Below the film, the
 * plain facts and where the work stands.
 *
 * Timing comes from CUES in src/lib/buck.js, shared with the scene.
 */
const DONE = [
  ['Power stage', '24 V in, 12 V and 2 A out, at 200 kHz. Parts rated for 3 A.'],
  ['Control loop', 'In simulation: a 6 ms soft start, and a step from 2 A to 3 A recovers in about 50 µs.'],
  ['Input filter', 'My own design. 40 dB less at 200 kHz, in simulation.'],
  ['Schematic', '32 parts in KiCad, zero rule errors.'],
]
const NEXT = [
  ['Board layout', 'Two-layer boards: one careful, then ones that are poor on purpose.'],
  ['Hardware', 'Build them.'],
  ['Measurement', 'Compare the conducted noise of each, from 150 kHz to 110 MHz.'],
]

/* labels that hang on parts of the board: [point, text, from, to] */
const LABELS = [
  ['switch', 'Switch', CUES.cycle[0], CUES.loop[1]],
  ['inductor', 'Inductor', CUES.cycle[0], CUES.cycle[1]],
  ['high', '24 V', CUES.cycle[0], CUES.cycle[1]],
  ['low', '0 V', CUES.cycle[0], CUES.cycle[1]],
  ['cin', 'Capacitor', CUES.loop[0], CUES.ruin[1]],
  ['diode', 'Diode', CUES.cycle[0], CUES.ruin[1]],
  ['filter', 'Filter', 0.78, CUES.filter[1]],
  ['careful', 'Careful', CUES.both[0], 2],
  ['careless', 'Careless', CUES.both[0], 2],
]

/* the readouts that run with the film */
function play(p, film) {
  const $ = (s) => film.querySelector(s)
  const c = cycleAt(p), state = $('.bk-state')
  $('.bk-time').textContent = c.us.toFixed(1)
  state.textContent = c.on ? 'Switch closed' : 'Switch open'
  state.classList.toggle('is-hot', c.on)
  $('.bk-area').textContent = `${areaRatio(p).toFixed(1)}×`
  const db = filterAt(Math.max(p, 0.5)) * 40
  $('.bk-db').textContent = `−${Math.round(db)} dB`
  $('.bk-after').style.transform = `scaleX(${(10 ** (-db / 20)).toFixed(4)})`
}

export default function BuckStory({ ready, onBack, onNext }) {
  const { filmRef, canvasRef, labelsRef, on } = useFilm({
    load: () => import('../three/buck.js'), cues: CUES, labels: LABELS, play,
  })

  return (
    <main id="content" className={`buck${ready ? ' is-ready' : ''}`}>
      <section className="bk-film" ref={filmRef}>
        <div className="bk-screen">
          <canvas
            ref={canvasRef}
            className={`bk-canvas${on ? ' is-on' : ''}`}
            role="img"
            aria-label="A line-drawn buck converter board. Scrolling flies the camera from the whole board down to its switching loop, pulls the loop apart, adds the input filter, and ends on two versions of the board side by side."
          />
          <div className="bk-labels" ref={labelsRef} aria-hidden="true">
            {LABELS.map(([key, text]) => (
              <span key={key} className={`bk-label is-${key}`}><b>{text}</b></span>
            ))}
          </div>

          <div className="bk-words">
            <div className="bk-beat is-title" data-cue="title">
              <span className="bk-tag">Master’s thesis, ongoing</span>
              <h1 className="bk-h1">One circuit, <em>drawn twice</em></h1>
              <p className="bk-text">
                A buck converter turns 24 volts into 12. The parts never change here.
                Only where they sit does, and I want to know how much that matters.
              </p>
              <span className="bk-hint">Scroll to go in</span>
            </div>

            <div className="bk-beat" data-cue="cycle">
              <span className="bk-tag">200 kHz</span>
              <h2 className="bk-h2">On, off, <em>every five microseconds</em></h2>
              <p className="bk-text">
                Closed, the switch feeds the inductor from 24 volts. Open, the inductor keeps the
                current going on its own, through the diode. Half and half makes 12.
              </p>
              <p className="bk-clock" aria-hidden="true">
                <span className="bk-time">0.0</span><span className="bk-unit">µs</span>
                <span className="bk-state">Switch closed</span>
              </p>
            </div>

            <div className="bk-beat" data-cue="loop">
              <span className="bk-tag">The loop</span>
              <h2 className="bk-h2">Follow <em>the red</em></h2>
              <p className="bk-text">
                This current does not flow, it jumps: all there, then gone. Capacitor, switch,
                diode, and back. Any loop like that is a small antenna, so on a careful board
                it is kept as tight as the parts allow.
              </p>
            </div>

            <div className="bk-beat" data-cue="ruin">
              <span className="bk-tag">Same parts, same schematic</span>
              <h2 className="bk-h2">Now spoil it, <em>on purpose</em></h2>
              <p className="bk-text">
                Move two parts a little further away and the loop opens up. Nothing in the
                schematic has changed, and the board has become a better antenna.
              </p>
              <p className="bk-big" aria-hidden="true">
                <span className="bk-area">1.0×</span>
                <small>the loop’s area, as drawn here.<br />What it does to the noise is what I will measure.</small>
              </p>
            </div>

            <div className="bk-beat" data-cue="filter">
              <span className="bk-tag">The input filter</span>
              <h2 className="bk-h2">A wall <em>for the noise</em></h2>
              <p className="bk-text">
                Noise also runs back out through the supply cable. The filter I designed stands in
                the way. At 200 kHz, in simulation, one part in a hundred gets past it.
              </p>
              <div className="bk-scale">
                <span className="bk-db">−0 dB</span>
                <div className="bk-bars" aria-hidden="true">
                  <i className="bk-before" /><span>Before</span>
                  <i className="bk-after" /><span>After, to the same scale</span>
                </div>
              </div>
            </div>

            <div className="bk-beat" data-cue="both">
              <span className="bk-tag">What comes next</span>
              <h2 className="bk-h2">Build both, <em>and listen</em></h2>
              <p className="bk-text">
                One careful board and one careless one, with the same parts, on the same bench.
                Then the measurement gets the last word.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="bk-end">
        <h2 className="bk-h2">Where it <em>stands</em></h2>
        <SigLine />
        <div className="bk-cols">
          <div>
            <h3 className="bk-tag">Done</h3>
            <dl className="bk-list">
              {DONE.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
            </dl>
          </div>
          <div className="is-next">
            <h3 className="bk-tag">Next</h3>
            <dl className="bk-list">
              {NEXT.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
            </dl>
          </div>
        </div>
        <p className="bk-note">
          Deggendorf Institute of Technology. Designed and simulated in LTspice, drawn in KiCad.
          The board in this film is my illustration of the idea, not the finished layout.
        </p>
        <StoryEnd onBack={onBack} onNext={onNext} next="Electromagnetic Rail Launcher" href="/work/rail-launcher" />
      </section>
    </main>
  )
}
