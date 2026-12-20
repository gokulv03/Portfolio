import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
import Decode from './Decode.jsx'
import SigLine from './SigLine.jsx'
import LoveScene from './LoveScene.jsx'
import DaySky from './DaySky.jsx'
import { gap, lapTime, leaderAt, LAP_SECONDS, CORNERS, SECTORS } from '../lib/race.js'
import { RALLY, POINT_AT, rallyAt } from '../lib/plays.js'
import { HOME, PLACES, tripAt } from '../lib/travel.js'

gsap.registerPlugin(ScrollTrigger)

/**
 * Personal — "Made in Bengaluru", a separate page (at /personal): one Sunday,
 * dawn to midnight, spent on the things I love. Each chapter has its time of
 * day (data-time); DaySky turns that into a sky, a sun, a moon and a clock.
 * Every chapter also brings its own accent colour; as a chapter takes the screen the page's accent tokens blend into it, so the
 * rail, the brand mark and the glow behind the page change mood with it.
 * Chapters with a 3D scene hold it on screen (sticky) while scroll plays it.
 */
const ACCENTS = {
  bengaluru: { '--sig': '#9b74e2', '--sig-br': '#cbb2f6', '--sig-mid': '#ab8aee' }, // jacaranda
  rcb:       { '--sig': '#e3283a', '--sig-br': '#ff7480', '--sig-mid': '#e2333f' }, // red and gold
  court:     { '--sig': '#3f7bff', '--sig-br': '#9cbcff', '--sig-mid': '#5b8eff' }, // volleyball blue
  ferrari:   { '--sig': '#e8251b', '--sig-br': '#ff6e5e', '--sig-mid': '#ef3b2c' }, // rosso corsa
  saffron:   { '--sig': '#f0932b', '--sig-br': '#ffc47a', '--sig-mid': '#f4a043' }, // saffron
  home:      { '--sig': '#efcf9f', '--sig-br': '#fff1db', '--sig-mid': '#efcf9f' }, // candle light
}
const F1 = { acc: 0xe8251b, alt: 0xffcf1f }
const VOLLEY = { acc: 0x3f7bff, ball: 0xffd23f }
const GLOBE = { acc: 0xab8aee, home: 0xffcf8a, land: 0xb3a6d6 }
const STADIUM = { gold: 0xffc861 }

export default function Personal({ ready, onHome }) {
  const rootRef = useRef(null)
  const volleyRef = useRef(null)
  const f1Ref = useRef(null)
  const marksRef = useRef(null)
  const vbMarks = useRef(null)
  const globeRef = useRef(null)
  const stadiumRef = useRef(null)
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
            if (el.dataset.scene === 'volley') rally(el, self.progress)
            if (el.dataset.scene === 'globe') trip(el, self.progress)
            if (el.dataset.scene === 'stadium') stadiumRef.current?.setProgress(self.progress)
            if (el.dataset.scene === 'f1') race(el, self.progress)
          },
        })
      })

      // the five lights come on once, one after another, and stay on
      ScrollTrigger.create({
        trigger: '.fv',
        start: 'top 72%',
        once: true,
        onEnter: () => root.querySelector('.fv').classList.add('is-lit'),
      })
    }, root)

    // the scoreboards start from their first frame
    root.querySelectorAll('.lv-ch').forEach((el) => {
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
  // (the box's width is cached: reading layout every frame forces the
  // browser to recalculate it mid-frame)
  const placer = (ref) => {
    let width = 0
    let ro = null
    return (pts) => {
      const box = ref.current
      if (!box) return
      if (!ro) {
        ro = new ResizeObserver(([e]) => { width = e.contentRect.width })
        ro.observe(box)
        width = box.clientWidth
      }
      const marks = box.children
      const edge = width - 190
    pts.forEach(([x, y, back], i) => {
      const m = marks[i]
      if (!m) return
      m.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      m.classList.toggle('is-flip', x > edge)
      m.classList.toggle('is-back', !!back)
    })
    }
  }
  const placeMarks = placer(marksRef)
  const placeVolley = placer(vbMarks)
  const placeGlobe = placer(glMarks)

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
    <main id="content" className={`personal loves${ready ? ' is-ready' : ''}`} ref={rootRef}>
      <div className="lv-glow" aria-hidden="true" />
      <DaySky rootRef={rootRef} />

      <header className="lv-open" data-acc="bengaluru" data-time="06:40">
        <span className="pj-eyebrow"><Decode text="Personal" active={ready} /></span>
        <h1 className="lv-open-title">Made in <em>Bengaluru</em></h1>
        <SigLine className="pj-line" />
        <p className="pj-lede">One Sunday, spent on everything I love. Dawn to midnight.</p>
        <span className="pj-hint">Scroll to start the day</span>
      </header>

      {/* Bengaluru and the world: home, and the flights out of it */}
      <section className="lv-ch lv-globe" data-time="07:30" data-acc="bengaluru" data-scene="globe">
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
            <span className="lv-tag"><time>07:30</time>Morning, Bengaluru</span>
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

      {/* 16:00 Volleyball: the sport I play — one rally */}
      <section className="lv-ch lv-volley" data-time="16:00" data-acc="court" data-scene="volley">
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
            <span className="lv-tag"><time>16:00</time>Afternoon, on court</span>
            <h2 className="lv-title"><em>Volleyball</em></h2>
            <p className="lv-text">
              The sports I watch come later in the day. Volleyball is the one I play. Through
              school and college that court was mine, and on it I felt a little like a celebrity.
            </p>
          </div>
          <div className="lv-board vb-board" aria-hidden="true">
            <span className="lv-label vb-state">Set point</span>
            <span className="vb-score">24–23</span>
          </div>
        </div>
      </section>

      {/* Formula 1: Ferrari at Monza, 44 and 16 */}
      <section className="lv-ch lv-f1" data-time="17:30" data-acc="ferrari" data-scene="f1" data-lead="44">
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
            <span className="lv-tag"><time>17:30</time>Lights out, Formula 1</span>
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

      {/* 19:30 Cricket: an IPL evening under the floodlights */}
      <section className="lv-ch lv-cricket" data-time="19:30" data-acc="rcb" data-scene="stadium">
        <div className="lv-sticky">
          <div className="lv-scene lv-stage">
            <LoveScene
              ref={stadiumRef}
              kind="stadium"
              colors={STADIUM}
              className="lv-fill"
              label="A stadium at night: the floodlights come on, the crowd's phone lights fill the stands, and a six sails out into the sky"
            />
          </div>
          <div className="lv-copy">
            <span className="lv-tag"><time>19:30</time>Evening, the IPL</span>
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
        </div>
      </section>

      {/* Biryani: comfort food */}
      <section className="lv-people lv-biryani" data-time="21:30" data-acc="saffron">
        <div className="lv-copy">
          <span className="lv-tag"><time>21:30</time>Dinner</span>
          <h2 className="lv-title">Comfort, in <em>layers</em></h2>
          <p className="lv-text">
            I love Indian food, and nothing comes close to biryani. It is my all-time
            favourite and my comfort food: whatever kind of day it was, a plate of it fixes it.
          </p>
        </div>
      </section>

      {/* People: family and friends */}
      <section className="lv-people lv-five" data-acc="home" data-time="23:00">
        <div className="lv-copy">
          <span className="lv-tag"><time>23:00</time>Late, with my people</span>
          <h2 className="lv-title">Five who became <em>family</em></h2>
          <p className="lv-text">
            Above everything, my family and my friends. I had many friends then and I still
            do, but a group of five became family and has stayed that way. Three of us are in
            Germany now.
          </p>
        </div>
        {/* five lights: three near each other, two further off, all of them on */}
        <div className="fv" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      </section>

      <footer className="pj-end" data-acc="home" data-time="23:59">
        <a className="hero-cta pj-back" href="/" onClick={home}>
          <span className="hero-cta-arrow" aria-hidden="true">←</span>
          <span>Back to the work</span>
          <i className="hero-cta-line" aria-hidden="true" />
        </a>
      </footer>
    </main>
  )
}
