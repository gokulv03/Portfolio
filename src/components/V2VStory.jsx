import { useState } from 'react'
import { useFilm } from '../hooks/useFilm'
import SigLine from './SigLine.jsx'
import StoryEnd from './StoryEnd.jsx'
import { CUES, DEFAULT, MAX, tidy, byteOf, bitsOf, heardAt } from '../lib/v2v.js'

/**
 * V2VStory — the visible-light link between two cars as a film
 * (/work/v2v-light). The visitor writes the message: it is turned into bits
 * and Manchester code, blinked across by the lead car's tail lamp as the page
 * scrolls, dug out of the noise, and read back. It never leaves the page.
 * Picture: src/three/v2v.js.
 */
const LABELS = [
  ['eye', 'Light sensor', 0.575, 0.60],
]
const FACTS = [
  ['Coding', 'Manchester encoding and decoding, written in bare-metal C on an STM32.'],
  ['Light', 'An LED stage driven by PWM, kept in step to the microsecond.'],
  ['Filtering', 'FIR and IIR filters pull the signal out of noisy ambient light.'],
  ['Result', '95% detection accuracy across the test runs.'],
]

/* one letter's eight bits, and the blinking they turn into */
function Rhythm({ letter }) {
  const bits = [...byteOf(letter)]
  let d = ''
  bits.forEach((b, i) => {
    const [a, z] = b === '1' ? [6, 34] : [34, 6]
    d += `${i ? 'L' : 'M'}${i * 40} ${a}H${i * 40 + 20}V${z}H${i * 40 + 40}`
  })
  return (
    <svg className="vl-rhythm" viewBox="-2 -22 324 62" aria-hidden="true">
      {bits.map((b, i) => (
        <g key={i}>
          <path className="vl-cell" d={`M${i * 40} -18V40`} />
          <text x={i * 40 + 20} y="-8">{b}</text>
        </g>
      ))}
      <path className="vl-cell" d="M320 -18V40" />
      <path className="vl-wave" d={d} pathLength="1" />
    </svg>
  )
}

function play(p, film, msg) {
  const $ = (s) => film.querySelector(s)
  const span = (a, b) => Math.min(Math.max((p - a) / (b - a), 0), 1)
  // the field can only be used while it is on screen
  const open = p > CUES.ask[0] - 0.015 && p < CUES.ask[1] + 0.012
  $('.vl-form').inert = !open
  // letters turn into bits one after the other
  const turned = span(0.28, 0.35) * msg.length
  film.querySelectorAll('.vl-letters li').forEach((li, i) => li.classList.toggle('is-on', i < turned))
  $('.vl-wave').style.strokeDashoffset = (1 - span(0.42, 0.5)).toFixed(3)
  // and the follower spells out what has reached it
  const heard = heardAt(p, bitsOf(msg))
  $('.vl-rx').textContent = heard
  $('.vl-rx').classList.toggle('is-on', heard !== '' && p < 0.725)
}

export default function V2VStory({ ready, onBack, onNext }) {
  const [text, setText] = useState(DEFAULT)
  const msg = tidy(text).trim() || DEFAULT
  const { filmRef, canvasRef, labelsRef, on } = useFilm({
    load: () => import('../three/v2v.js'), cues: CUES, labels: LABELS, play, value: msg,
    marks: { rx: '.vl-rx' },
  })

  // Enter, or the button: on to the next part of the story
  const send = (e) => {
    e.preventDefault()
    document.activeElement?.blur?.()
    const film = filmRef.current
    const y = film.getBoundingClientRect().top + window.scrollY + (film.offsetHeight - window.innerHeight) * 0.335
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 2.2 })
    else window.scrollTo({ top: y, behavior: 'smooth' })
  }
  const first = [...msg].find((c) => c !== ' ')

  return (
    <main id="content" className={`buck v2v${ready ? ' is-ready' : ''}`}>
      <section className="bk-film" ref={filmRef}>
        <div className="bk-screen">
          <canvas
            ref={canvasRef}
            className={`bk-canvas${on ? ' is-on' : ''}`}
            role="img"
            aria-label="Two line-drawn cars on a road at night. Scrolling sends a message from the tail lamp of the car in front to the one behind, where it is filtered out of the glare of passing headlights and read."
          />
          <div className="bk-labels" ref={labelsRef} aria-hidden="true">
            {LABELS.map(([key, label]) => (
              <span key={key} className={`bk-label is-${key}`}><b>{label}</b></span>
            ))}
          </div>
          <span className="vl-rx" aria-hidden="true" />

          <div className="bk-words">
            <div className="bk-beat is-title" data-cue="title">
              <h1 className="bk-h1">Say it <em>with light</em></h1>
              <p className="bk-text">
                Two cars on a dark road. The one in front talks to the one behind,
                using nothing but its tail lamp.
              </p>
              <span className="bk-hint">Scroll to drive</span>
            </div>

            <div className="bk-beat" data-cue="ask">
              <h2 className="bk-h2">What should <em>it say?</em></h2>
              <form className="vl-form" onSubmit={send}>
                <input
                  value={text}
                  onChange={(e) => setText(tidy(e.target.value))}
                  onFocus={(e) => e.target.select()}
                  maxLength={MAX}
                  placeholder={DEFAULT}
                  aria-label={`Your message, up to ${MAX} characters`}
                  autoComplete="off"
                  spellCheck="false"
                  enterKeyHint="send"
                />
                <button type="submit">Send it <span aria-hidden="true">→</span></button>
              </form>
              <p className="bk-text">Up to {MAX} characters. The tail lamp will do the talking.</p>
            </div>

            <div className="bk-beat" data-cue="bits">
              <h2 className="bk-h2">Letters become <em>ones and zeros</em></h2>
              <ol className="vl-letters" aria-hidden="true">
                {[...msg].map((c, i) => (
                  <li key={i}><b>{c === ' ' ? '␣' : c}</b><span>{byteOf(c)}</span></li>
                ))}
              </ol>
            </div>

            <div className="bk-beat" data-cue="beat">
              <h2 className="bk-h2">Then they get <em>a rhythm</em></h2>
              <Rhythm letter={first} />
              <p className="bk-text">
                A one goes from light to dark, a zero from dark to light. Something changes in every
                bit, so the receiver can keep time by the signal itself. This is Manchester coding.
              </p>
            </div>

            <div className="bk-beat" data-cue="send">
              <h2 className="bk-h2">Now <em>send it</em></h2>
              <p className="bk-text">
                Keep scrolling and the lamp blinks your words across, slowed down so you can watch.
              </p>
            </div>

            <div className="bk-beat" data-cue="noise">
              <h2 className="bk-h2">Then someone <em>drives past</em></h2>
              <p className="bk-text">
                Other lights drown the signal. Digital filters clear it up: they keep the rhythm
                and throw the rest away.
              </p>
            </div>

            <div className="bk-beat is-got" data-cue="got">
              <span className="bk-text">The car behind reads</span>
              <p className="bk-h1 vl-got"><em>{msg}</em></p>
              <p className="bk-text">In testing, the real link reached 95% detection accuracy.</p>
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
          Academic project, 2023. The cars and the road are an illustration. The coding and the
          filter in this film are small working versions, running on this page.
        </p>
        <StoryEnd onBack={onBack} onNext={onNext} next="Automotive IoT Monitoring System" href="/work/car-monitor" />
      </section>
    </main>
  )
}
