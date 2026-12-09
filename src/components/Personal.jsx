import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
import Decode from './Decode.jsx'
import SigLine from './SigLine.jsx'
import LoveScene from './LoveScene.jsx'
import { gap, lapTime, LAP_SECONDS } from '../lib/race.js'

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
  ferrari:   { '--sig': '#e8251b', '--sig-br': '#ff6e5e', '--sig-mid': '#ef3b2c' }, // rosso corsa
  home:      { '--sig': '#efcf9f', '--sig-br': '#fff1db', '--sig-mid': '#efcf9f' }, // candle light
}
const CRICKET = { acc: 0xe3283a, gold: 0xd9a944 }
const F1 = { acc: 0xe8251b, alt: 0xffcf1f }

export default function Personal({ ready, onHome }) {
  const rootRef = useRef(null)
  const cricketRef = useRef(null)
  const volleyRef = useRef(null)
  const f1Ref = useRef(null)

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
            if (el.dataset.scene === 'cricket') cricketRef.current?.setProgress(self.progress)
            if (el.dataset.scene === 'f1') race(el, self.progress)
          },
        })
      })

      // volleyball: the ball's arc over the net, drawn as you pass
      const v = volleyRef.current
      if (v) {
        const path = v.querySelector('.vb-arc')
        const ball = v.querySelector('.vb-ball')
        const len = path.getTotalLength()
        path.style.strokeDasharray = `${len}`
        const place = (p) => {
          path.style.strokeDashoffset = `${len * (1 - p)}`
          const pt = path.getPointAtLength(len * p)
          ball.setAttribute('transform', `translate(${pt.x} ${pt.y}) rotate(${p * 540})`)
        }
        place(reduce ? 1 : 0)
        if (!reduce) {
          ScrollTrigger.create({
            trigger: v,
            start: 'top 75%',
            end: 'bottom 45%',
            scrub: 0.6,
            onUpdate: (self) => place(self.progress),
          })
        }
      }
    }, root)

    ScrollTrigger.refresh()
    return () => {
      ctx.revert()
      ;['--sig', '--sig-br', '--sig-mid'].forEach((k) => html.style.removeProperty(k))
    }
  }, [])

  // the F1 readout: lap clock, gap, and which number leads
  const race = (el, p) => {
    f1Ref.current?.setProgress(p)
    const g = gap(p)
    const lead = g >= 0 ? '44' : '16'
    if (el.dataset.lead !== lead) el.dataset.lead = lead
    el.querySelector('.f1-clock').textContent = lapTime(p)
    el.querySelector('.f1-gap').textContent = `+${(Math.abs(g) * LAP_SECONDS).toFixed(3)}`
    el.querySelector('.f1-lead').textContent = lead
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

      {/* Cricket: RCB, Kohli, 18 */}
      <section className="lv-ch lv-cricket" data-acc="rcb" data-scene="cricket">
        <div className="lv-sticky">
          <span className="lv-18" aria-hidden="true">18</span>
          <LoveScene
            ref={cricketRef}
            kind="cricket"
            colors={CRICKET}
            className="lv-scene"
            label="A cricket ball bowled down the pitch, taking the middle stump"
          />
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
        </div>
      </section>

      {/* Volleyball: the sport I play */}
      <section className="lv-volley" data-acc="rcb" ref={volleyRef}>
        <div className="lv-copy">
          <span className="lv-tag">And the one I play</span>
          <h2 className="lv-title"><em>Volleyball</em></h2>
          <p className="lv-text">
            Cricket I watch. Volleyball I play. Through school and college that court was
            mine, and on it I felt a little like a celebrity.
          </p>
        </div>
        <svg className="vb-court" viewBox="0 0 640 280" aria-hidden="true">
          <line className="vb-floor" x1="20" y1="250" x2="620" y2="250" />
          <line className="vb-post" x1="320" y1="250" x2="320" y2="112" />
          <rect className="vb-net" x="314" y="112" width="12" height="74" />
          <line className="vb-band" x1="310" y1="112" x2="330" y2="112" />
          <path className="vb-arc" d="M 70 214 Q 320 -60 572 236" />
          <g className="vb-ball">
            <circle r="15" />
            <path d="M -15 0 Q 0 -8 15 0 M -8 -13 Q 2 0 -8 13 M 8 -13 Q -2 0 8 13" />
          </g>
        </svg>
      </section>

      {/* Formula 1: Ferrari, 44 and 16 */}
      <section className="lv-ch lv-f1" data-acc="ferrari" data-scene="f1" data-lead="44">
        <div className="lv-sticky">
          <div className="f1-nums" aria-hidden="true">
            <span className="f1-n f1-44">44</span>
            <span className="f1-n f1-16">16</span>
          </div>
          <LoveScene
            ref={f1Ref}
            kind="f1"
            colors={F1}
            className="lv-scene"
            label="Two cars, 44 and 16, racing a lap of Monza"
          />
          <div className="lv-copy">
            <span className="lv-tag">Formula 1</span>
            <h2 className="lv-title">Seeing red on <em>Sundays</em></h2>
            <p className="lv-text">
              Formula 1 came later, and it came in red. Ferrari, with two drivers I would watch anywhere:
            </p>
            <ul className="f1-drivers">
              <li><i className="f1-dot is-44" />Lewis Hamilton <span>44</span></li>
              <li><i className="f1-dot is-16" />Charles Leclerc <span>16</span></li>
            </ul>
          </div>
          <div className="f1-board" aria-hidden="true">
            <span className="f1-label">Monza · Lap 1</span>
            <span className="f1-clock">0:00.000</span>
            <span className="f1-label">Leader</span>
            <span className="f1-lead">44</span>
            <span className="f1-gap">+0.000</span>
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
