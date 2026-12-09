import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
import Decode from './Decode.jsx'
import SigLine from './SigLine.jsx'
import LoveScene from './LoveScene.jsx'
import { gap, lapTime, leaderAt, LAP_SECONDS, CORNERS, SECTORS } from '../lib/race.js'
import { SHOTS, FIELD, chaseAt, fieldFor, RALLY, POINT_AT, rallyAt } from '../lib/plays.js'
import { HOME, PLACES, tripAt } from '../lib/travel.js'

gsap.registerPlugin(ScrollTrigger)

/**
 * Personal — "Made in Bengaluru", a separate page (at /personal): the things
 * I love, one chapter each. Every chapter brings its own accent colour; as a
 * chapter takes the screen the page's accent tokens blend into it, so the
 * rail, the brand mark and the glow behind the page change mood with it.
 * Chapters with a 3D scene hold it on screen (sticky) while scroll plays it.
 */
const ACCENTS = {
  bengaluru: { '--sig': '#9b74e2', '--sig-br': '#cbb2f6', '--sig-mid': '#ab8aee' }, // jacaranda
  rcb:       { '--sig': '#e3283a', '--sig-br': '#ff7480', '--sig-mid': '#e2333f' }, // red and gold
  court:     { '--sig': '#3f7bff', '--sig-br': '#9cbcff', '--sig-mid': '#5b8eff' }, // volleyball blue
  ferrari:   { '--sig': '#e8251b', '--sig-br': '#ff6e5e', '--sig-mid': '#ef3b2c' }, // rosso corsa
  home:      { '--sig': '#efcf9f', '--sig-br': '#fff1db', '--sig-mid': '#efcf9f' }, // candle light
}
const CRICKET = { acc: 0xe3283a, gold: 0xd9a944 }
const F1 = { acc: 0xe8251b, alt: 0xffcf1f }
const VOLLEY = { acc: 0x3f7bff, ball: 0xffd23f }
const GLOBE = { acc: 0xab8aee, home: 0xffcf8a, land: 0xb3a6d6 }

export default function Personal({ ready, onHome }) {
  const rootRef = useRef(null)
  const cricketRef = useRef(null)
  const volleyRef = useRef(null)
  const f1Ref = useRef(null)
  const marksRef = useRef(null)
  const crMarks = useRef(null)
  const vbMarks = useRef(null)
  const globeRef = useRef(null)
  const glMarks = useRef(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const html = document.documentElement
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const ctx = gsap.context(() => {
      // the page's accent follows the chapter on screen
      root.querySelectorAll('[data-acc]').forEach((el) => {
        const acc = ACCENTS[el.dataset.acc]
        ScrollTrigger.create({
          trigger: el,
          start: 'top 55%',
          end: 'bottom 45%',
          onToggle: (self) => {
            if (self.isActive) gsap.to(html, { ...acc, duration: reduce ? 0 : 1.1, ease: 'power2.out', overwrite: 'auto' })
          },
        })
      })

      // chapters played by scroll: progress drives the scene and the copy
      root.querySelectorAll('.lv-ch').forEach((el) => {
        ScrollTrigger.create({
          trigger: el,
          start: 'top top',
          end: 'bottom bottom',
          onUpdate: (self) => {
            el.style.setProperty('--p', self.progress.toFixed(4))
            if (el.dataset.scene === 'cricket') chase(el, self.progress)
            if (el.dataset.scene === 'volley') rally(el, self.progress)
            if (el.dataset.scene === 'globe') trip(el, self.progress)
            if (el.dataset.scene === 'f1') race(el, self.progress)
          },
        })
      })

    }, root)

    // the scoreboards start from their first frame
    root.querySelectorAll('.lv-ch').forEach((el) => {
      if (el.dataset.scene === 'cricket') chase(el, 0)
      if (el.dataset.scene === 'volley') rally(el, 0)
      if (el.dataset.scene === 'globe') trip(el, 0)
    })
    ScrollTrigger.refresh()
    return () => {
      ctx.revert()
      ;['--sig', '--sig-br', '--sig-mid'].forEach((k) => html.style.removeProperty(k))
    }
  }, [])

  // the F1 readout: lap clock, sector splits, leader, gap, and the corner
  // the leader is taking
  const race = (el, p) => {
    f1Ref.current?.setProgress(p)
    const g = gap(p)
    const lead = g >= 0 ? '44' : '16'
    if (el.dataset.lead !== lead) el.dataset.lead = lead
    el.querySelector('.f1-clock').textContent = lapTime(p)
    el.querySelector('.f1-gap').textContent = `+${(Math.abs(g) * LAP_SECONDS).toFixed(3)}`
    el.querySelector('.f1-lead').textContent = lead
    const u = leaderAt(p)
    const bounds = [0, ...SECTORS, 1]
    el.querySelectorAll('.f1-split').forEach((s, i) => {
      const done = u >= bounds[i + 1] - 0.0005
      s.textContent = done ? ((bounds[i + 1] - bounds[i]) * LAP_SECONDS).toFixed(3) : '—'
      s.classList.toggle('is-done', done)
    })
    const marks = marksRef.current?.children
    if (marks) {
      // only the corner the leader is in: the nearest one within reach
      let on = -1, best = 0.035
      CORNERS.forEach((c, i) => { const d = Math.abs(u - c.u); if (d < best) { best = d; on = i } })
      CORNERS.forEach((c, i) => marks[i].classList.toggle('is-on', i === on))
    }
  }
  // labels ride on points the scenes project to the screen each frame
  const placer = (ref) => (pts) => {
    const box = ref.current
    if (!box) return
    const marks = box.children
    const edge = box.clientWidth - 190
    pts.forEach(([x, y, back], i) => {
      const m = marks[i]
      if (!m) return
      m.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      m.classList.toggle('is-flip', x > edge)
      m.classList.toggle('is-back', !!back)
    })
  }
  const placeMarks = placer(marksRef)
  const placeCricket = placer(crMarks)
  const placeVolley = placer(vbMarks)
  const placeGlobe = placer(glMarks)

  // the chase: scoreboard, and the field position the ball is going to
  const chase = (el, p) => {
    cricketRef.current?.setProgress(p)
    const c = chaseAt(p)
    el.querySelector('.cr-need').textContent = c.won ? 'Won' : `${c.need} off ${c.left}`
    el.querySelector('.cr-score').textContent = `${c.runs}`
    el.querySelector('.cr-4s').textContent = c.fours
    el.querySelector('.cr-6s').textContent = c.sixes
    el.querySelector('.cr-note').textContent = c.won ? `${c.left} balls to spare` : 'An imagined chase'
    el.dataset.won = c.won ? '1' : ''
    const on = c.i >= 0 ? fieldFor(SHOTS[c.i].a) : -1
    const marks = crMarks.current?.children
    if (marks) FIELD.forEach((f, i) => marks[i].classList.toggle('is-on', i === on))
  }

  // the rally: which touch is being played, and the set score
  const rally = (el, p) => {
    volleyRef.current?.setProgress(p)
    const { i } = rallyAt(p)
    const won = p >= POINT_AT
    el.querySelector('.vb-score').textContent = won ? '25–23' : '24–23'
    el.querySelector('.vb-state').textContent = won ? 'Set won' : 'Set point'
    el.dataset.won = won ? '1' : ''
    const marks = vbMarks.current?.children
    if (marks) [...marks].forEach((m, n) => {
      m.classList.toggle('is-on', n === Math.min(i, RALLY.length))
      m.classList.toggle('is-past', n < i)
    })
  }

  // the trip: where the flight is going, how far, and the places reached
  const trip = (el, p) => {
    globeRef.current?.setProgress(p)
    const { i, u, reached } = tripAt(p)
    const to = i >= 0 ? PLACES[i] : null
    el.querySelector('.gl-to').textContent = to ? to.name : HOME.name
    el.querySelector('.gl-km').textContent = to ? `${Math.round(to.km * Math.min(1, u)).toLocaleString('en-GB')} km` : '0 km'
    el.querySelector('.gl-count').textContent = `${reached} / ${PLACES.length}`
    el.querySelectorAll('.gl-list li').forEach((li, n) => li.classList.toggle('is-on', n < reached))
    const marks = glMarks.current?.children
    if (marks) PLACES.forEach((pl, n) => {
      const m = marks[n + 1]
      // only the latest landing is named; the list in the copy keeps the rest
      m.classList.toggle('is-past', n < reached)
      m.classList.toggle('is-on', n === reached - 1)
    })
  }

  const home = (e) => { e.preventDefault(); onHome() }

  return (
    <main className={`personal loves${ready ? ' is-ready' : ''}`} ref={rootRef}>
      <div className="lv-glow" aria-hidden="true" />

      <header className="lv-open" data-acc="bengaluru">
        <span className="pj-eyebrow"><Decode text="Personal" active={ready} /></span>
        <h1 className="lv-open-title">Made in <em>Bengaluru</em></h1>
        <SigLine className="pj-line" />
        <p className="pj-lede">The things I love when the lab lights are off.</p>
        <span className="pj-hint">Scroll</span>
      </header>

      {/* Cricket: RCB, Kohli, 18 — an imagined chase as a wagon wheel */}
      <section className="lv-ch lv-cricket" data-acc="rcb" data-scene="cricket">
        <div className="lv-sticky">
          <div className="lv-scene lv-stage">
            <LoveScene
              ref={cricketRef}
              kind="cricket"
              colors={CRICKET}
              className="lv-fill"
              label="A chase drawn as a wagon wheel: every shot from the bat to where it went"
              onMarkers={placeCricket}
            />
            <div className="lv-marks" ref={crMarks} aria-hidden="true">
              {FIELD.map((f) => <span className="lv-mark lv-pin lv-field" key={f.name}><em>{f.name}</em></span>)}
            </div>
          </div>
          <div className="lv-copy">
            <span className="lv-tag">Cricket</span>
            <h2 className="lv-title">Red, gold and <em>eighteen</em></h2>
            <p className="lv-text">
              I am from Bengaluru, so Royal Challengers Bengaluru was never really a choice.
              And above every other player there is one: Virat Kohli, number 18.
            </p>
            <div className="lv-quotes">
              <blockquote className="lv-q lv-q1">
                <p>“He reminds me of myself.”</p>
                <cite>Sir Viv Richards</cite>
              </blockquote>
              <blockquote className="lv-q lv-q2">
                <p>“In run chases, in the history of the game, there is Virat Kohli, there is daylight and then there is the rest.”</p>
                <cite>Nasser Hussain</cite>
              </blockquote>
            </div>
          </div>
          <div className="lv-board cr-board" aria-hidden="true">
            <span className="lv-label cr-note">An imagined chase</span>
            <span className="lv-label cr-bat">18 batting</span>
            <span className="lv-label">Need</span><span className="cr-need">37 off 18</span>
            <span className="lv-label">Runs</span><span className="cr-score">0</span>
            <span className="lv-label">4s · 6s</span><span className="cr-boundaries"><b className="cr-4s">0</b> · <b className="cr-6s">0</b></span>
          </div>
        </div>
      </section>

      {/* Volleyball: the sport I play — one rally */}
      <section className="lv-ch lv-volley" data-acc="court" data-scene="volley">
        <div className="lv-sticky">
          <div className="lv-scene lv-stage">
            <LoveScene
              ref={volleyRef}
              kind="volley"
              colors={VOLLEY}
              className="lv-fill"
              label="One volleyball rally: serve, pass, set and spike"
              onMarkers={placeVolley}
            />
            <div className="lv-marks" ref={vbMarks} aria-hidden="true">
              {RALLY.map((r, n) => (
                <span className="lv-mark lv-pin lv-touch" key={r.label}><b>{n + 1}</b><em>{r.label}</em></span>
              ))}
              <span className="lv-mark lv-pin lv-touch lv-point"><b>•</b><em>Point</em></span>
            </div>
          </div>
          <div className="lv-copy">
            <span className="lv-tag">And the one I play</span>
            <h2 className="lv-title"><em>Volleyball</em></h2>
            <p className="lv-text">
              Cricket I watch. Volleyball I play. Through school and college that court was
              mine, and on it I felt a little like a celebrity.
            </p>
          </div>
          <div className="lv-board vb-board" aria-hidden="true">
            <span className="lv-label vb-state">Set point</span>
            <span className="vb-score">24–23</span>
          </div>
        </div>
      </section>

      {/* Formula 1: Ferrari at Monza, 44 and 16 */}
      <section className="lv-ch lv-f1" data-acc="ferrari" data-scene="f1" data-lead="44">
        <div className="lv-sticky">
          <div className="lv-scene lv-stage">
            <LoveScene
              ref={f1Ref}
              kind="f1"
              colors={F1}
              className="lv-fill"
              label="Two cars, 44 and 16, racing a lap of Monza"
              onMarkers={placeMarks}
            />
            <div className="lv-marks" ref={marksRef} aria-hidden="true">
              {CORNERS.map((c) => (
                <span className="lv-mark lv-pin" key={c.n}><b>{c.n}</b><em>{c.name}</em></span>
              ))}
              <span className="lv-mark f1-sec">S2</span>
              <span className="lv-mark f1-sec">S3</span>
              <span className="lv-mark f1-sec">S1</span>
              <span className="lv-mark f1-note">Speed trap</span>
              <span className="lv-mark f1-note">Start</span>
            </div>
          </div>
          <div className="lv-copy">
            <span className="lv-tag">Formula 1</span>
            <h2 className="lv-title">Seeing red on <em>Sundays</em></h2>
            <p className="lv-text">
              Formula 1 came later, and it came in red. Ferrari, with two drivers I would watch anywhere:
            </p>
            <ul className="f1-drivers">
              <li className="is-44"><span className="f1-no">44</span>Lewis Hamilton</li>
              <li className="is-16"><span className="f1-no">16</span>Charles Leclerc</li>
            </ul>
            <dl className="f1-stats">
              <div><dt>Circuit</dt><dd>5.793<small> km</small></dd></div>
              <div><dt>Laps</dt><dd>53</dd></div>
              <div><dt>Corners</dt><dd>11</dd></div>
              <div><dt>Known as</dt><dd><i>Tempio della Velocità</i></dd></div>
            </dl>
          </div>
          <div className="lv-board" aria-hidden="true">
            <span className="lv-label">Monza · Lap 1</span>
            <span className="f1-clock">0:00.000</span>
            <span className="lv-label">S1</span><span className="f1-split">—</span>
            <span className="lv-label">S2</span><span className="f1-split">—</span>
            <span className="lv-label">S3</span><span className="f1-split">—</span>
            <span className="lv-label">Leader</span>
            <span className="f1-leadrow"><b className="f1-lead">44</b><span className="f1-gap">+0.000</span></span>
          </div>
        </div>
      </section>

      {/* Bengaluru and the world: home, and the flights out of it */}
      <section className="lv-ch lv-globe" data-acc="bengaluru" data-scene="globe">
        <div className="lv-sticky">
          <div className="lv-scene lv-stage">
            <LoveScene
              ref={globeRef}
              kind="globe"
              colors={GLOBE}
              className="lv-fill"
              label="A globe: flights from Bengaluru to Dubai and across Europe"
              onMarkers={placeGlobe}
            />
            <div className="lv-marks" ref={glMarks} aria-hidden="true">
              <span className="lv-mark lv-pin gl-home is-past"><em>{HOME.name}</em></span>
              {PLACES.map((pl) => (
                <span className="lv-mark lv-pin gl-place" key={pl.name}><em>{pl.name}</em></span>
              ))}
            </div>
          </div>
          <div className="lv-copy">
            <span className="lv-tag">Bengaluru &amp; the world</span>
            <h2 className="lv-title">Home, and <em>everywhere after</em></h2>
            <p className="lv-text">
              Bengaluru is home, the city I always come back to. From there I love going
              out and seeing the world, and the map keeps filling in:
            </p>
            <ul className="gl-list">
              {PLACES.map((pl) => <li key={pl.name}>{pl.name}</li>)}
            </ul>
          </div>
          <div className="lv-board gl-board" aria-hidden="true">
            <span className="lv-label">From Bengaluru</span>
            <span className="gl-count">0 / {PLACES.length}</span>
            <span className="lv-label">To</span><span className="gl-to">Bengaluru</span>
            <span className="lv-label">As the crow flies</span><span className="gl-km">0 km</span>
          </div>
        </div>
      </section>

      {/* People: family and friends */}
      <section className="lv-people" data-acc="home">
        <div className="lv-copy">
          <span className="lv-tag">People</span>
          <h2 className="lv-title">Five who became <em>family</em></h2>
          <p className="lv-text">
            Above everything, my family and my friends. I had many friends then and I still
            do, but a group of five became family and has stayed that way. Three of us are in
            Germany now.
          </p>
        </div>
      </section>

      <footer className="pj-end" data-acc="home">
        <a className="hero-cta pj-back" href="/" onClick={home}>
          <span className="hero-cta-arrow" aria-hidden="true">←</span>
          <span>Back to the work</span>
          <i className="hero-cta-line" aria-hidden="true" />
        </a>
      </footer>
    </main>
  )
}
