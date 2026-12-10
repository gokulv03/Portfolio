import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
import SigLine from './SigLine.jsx'
import { CUES, cycleAt, areaRatio, filterAt } from '../lib/buck.js'

gsap.registerPlugin(ScrollTrigger)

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

export default function BuckStory({ ready, onBack }) {
  const filmRef = useRef(null)
  const canvasRef = useRef(null)
  const sceneRef = useRef(null)
  const labelsRef = useRef(null)
  const progressRef = useRef(0)
  const [on, setOn] = useState(false)

  /* the scene: loaded on demand; without WebGL the words stand alone */
  useEffect(() => {
    let cancelled = false
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    import('../three/buck.js').then(({ createBuckScene }) => {
      if (cancelled || !canvasRef.current) return
      const tags = [...labelsRef.current.children]
      sceneRef.current = createBuckScene(canvasRef.current, {
        reduce,
        onFrame(at) {
          LABELS.forEach(([key], i) => {
            const [x, y] = at[key]
            tags[i].style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
          })
        },
      })
      sceneRef.current.setProgress(progressRef.current)
      setOn(true)
    }).catch(() => {})
    return () => {
      cancelled = true
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  /* scroll plays it */
  useEffect(() => {
    const film = filmRef.current
    const beats = [...film.querySelectorAll('.bk-beat')]
    const tags = [...labelsRef.current.children]
    const $ = (s) => film.querySelector(s)
    const time = $('.bk-time'), state = $('.bk-state'), area = $('.bk-area'), db = $('.bk-db'), after = $('.bk-after')

    const play = (p) => {
      progressRef.current = p
      sceneRef.current?.setProgress(p)
      beats.forEach((el) => {
        const [a, b] = CUES[el.dataset.cue]
        // in over the first stretch, out over the last; the title starts shown
        const inn = a === 0 ? 1 : Math.min(Math.max((p - a + 0.022) / 0.022, 0), 1)
        const out = Math.min(Math.max((b + 0.018 - p) / 0.018, 0), 1)
        const v = Math.min(inn, out)
        el.style.opacity = v.toFixed(3)
        el.style.transform = `translate3d(0, ${((1 - inn) * 26 - (1 - out) * 26).toFixed(1)}px, 0)`
      })
      LABELS.forEach(([, , a, b], i) => tags[i].classList.toggle('is-on', p >= a && p <= b))
      const c = cycleAt(p)
      time.textContent = c.us.toFixed(1)
      state.textContent = c.on ? 'Switch closed' : 'Switch open'
      state.classList.toggle('is-hot', c.on)
      area.textContent = `${areaRatio(p).toFixed(1)}×`
      const f = filterAt(Math.max(p, 0.5))
      db.textContent = `−${Math.round(f * 40)} dB`
      after.style.transform = `scaleX(${(10 ** (-(f * 40) / 20)).toFixed(4)})`
    }
    const st = ScrollTrigger.create({
      trigger: film, start: 'top top', end: 'bottom bottom',
      onUpdate: (self) => play(self.progress),
      onRefresh: (self) => play(self.progress),
    })
    play(0)
    return () => st.kill()
  }, [])

  return (
    <main className={`buck${ready ? ' is-ready' : ''}`}>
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
        <a className="bk-back" href="/#projects" onClick={(e) => { e.preventDefault(); onBack() }}>
          <span className="hero-cta-arrow" aria-hidden="true">←</span> Back to the work
        </a>
      </section>
    </main>
  )
}
