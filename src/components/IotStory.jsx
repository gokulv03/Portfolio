import { useEffect, useRef, useState } from 'react'
import { useFilm } from '../hooks/useFilm'
import SigLine from './SigLine.jsx'
import StoryEnd from './StoryEnd.jsx'
import { CUES, SENSORS, LIVE_FROM, LIMIT, ALARM, COLD, HOT, heatAt, slowAt } from '../lib/iot.js'

/**
 * IotStory — the automotive monitor as a film (/work/car-monitor). The visitor
 * breaks something on a see-through car. Scroll plays the half second that
 * follows slowly, then every further fault runs at its real speed.
 * Picture: src/three/iot.js.
 */
const LABELS = [
  ['hub', 'ESP8266', 0.14, 0.235],
  ['panel', 'Live readings', 0.285, 0.37],
]
const MARKS = {
  active: '.io-active',
  ...Object.fromEntries(SENSORS.map((_, i) => [`d${i}`, `.io-dot:nth-child(${i + 1})`])),
}
const STEPS = [['', 0.01], ['The chip hears', 0.4], ['The word goes out', 0.54], ['Alarm', ALARM]]
const FACTS = [
  ['Firmware', 'One ESP8266 reading eight peripherals over UART and DMA.'],
  ['Protocol', 'A lightweight telemetry protocol of its own, on top of TCP/IP.'],
  ['Detection', 'Faults found in under 500 ms.'],
  ['Temperature', 'Validated from −10 °C to 85 °C.'],
]

function play(p, film, { hover }) {
  const $ = (s) => film.querySelector(s)
  const shows = ([a, b]) => p > a - 0.015 && p < b + 0.012
  const pick = shows(CUES.pick), live = shows(CUES.live)
  // the buttons can only be used while they are on screen
  $('.io-pick').inert = !pick
  $('.io-live').inert = !live
  film.classList.toggle('is-breakable', pick || live)
  film.dataset.live = p >= LIVE_FROM ? '1' : ''
  const tau = slowAt(p)
  $('.io-active').classList.toggle('is-on', (hover >= 0 && (pick || live)) || (tau > 0 && shows(CUES.slow)))
  const deg = Math.round(COLD + (HOT - COLD) * heatAt(p))
  $('.io-deg').textContent = `${deg < 0 ? '−' : ''}${Math.abs(deg)}`
  $('.io-fill').style.transform = `scaleX(${tau.toFixed(4)})`
  film.querySelectorAll('.io-steps li').forEach((li, i) => li.classList.toggle('is-on', tau >= STEPS[i][1]))
}

function Breaker({ className, onBreak, onHover, current }) {
  return (
    <div className={`io-list ${className}`} role="group" aria-label="Things to break">
      {SENSORS.map((s, i) => (
        <button
          key={s.name}
          type="button"
          className={i === current ? 'is-current' : undefined}
          onClick={() => onBreak(i)}
          onPointerEnter={(e) => e.pointerType !== 'touch' && onHover(i)}
          onPointerLeave={() => onHover(-1)}
        >
          {s.name}
        </button>
      ))}
    </div>
  )
}

export default function IotStory({ ready, onBack, onNext }) {
  // what is broken, how many times something has been, and what is pointed at
  const [value, setValue] = useState({ id: 0, n: 0, hover: -1 })
  const [caught, setCaught] = useState(-1)
  const timer = useRef(0)
  const { filmRef, canvasRef, labelsRef, on } = useFilm({
    load: () => import('../three/iot.js'), cues: CUES, labels: LABELS, play, value, marks: MARKS,
  })
  useEffect(() => () => clearTimeout(timer.current), [])

  const onHover = (hover) => setValue((v) => (v.hover === hover ? v : { ...v, hover }))
  const onBreak = (id) => {
    const film = filmRef.current
    setValue((v) => ({ id, n: v.n + 1, hover: -1 }))
    if (film.dataset.live) {
      // the words wait for the alarm, like everyone else
      setCaught(-1)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCaught(id), LIMIT * ALARM * 1000)
      return
    }
    // the first one is watched slowly: on to that part of the story
    const y = film.getBoundingClientRect().top + window.scrollY + (film.offsetHeight - window.innerHeight) * 0.716
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.8 })
    else window.scrollTo({ top: y, behavior: 'smooth' })
  }
  const broken = SENSORS[value.id]
  const named = SENSORS[value.hover >= 0 ? value.hover : value.id]

  return (
    <main id="content" className={`buck iot${ready ? ' is-ready' : ''}`}>
      <section className="bk-film" ref={filmRef}>
        <div className="bk-screen">
          <canvas
            ref={canvasRef}
            className={`bk-canvas${on ? ' is-on' : ''}`}
            role="img"
            aria-label="A see-through car drawn in thin slices, with eight sensors wired to one chip. Breaking something sends a red signal down the wire to the chip and on to a panel of readings, which raises the alarm."
          />
          <div className="bk-labels" ref={labelsRef} aria-hidden="true">
            {LABELS.map(([key, text]) => (
              <span key={key} className={`bk-label is-${key}`}><b>{text}</b></span>
            ))}
          </div>
          <span className="io-active" aria-hidden="true">{named.name}</span>

          <div className="bk-words">
            <div className="bk-beat is-title" data-cue="title">
              <h1 className="bk-h1">Give a car <em>nerves</em></h1>
              <p className="bk-text">
                Eight sensors, one small chip, and a habit of noticing trouble in under half a second.
              </p>
              <span className="bk-hint">Scroll to look inside</span>
            </div>

            <div className="bk-beat" data-cue="nerves">
              <h2 className="bk-h2">Eight senses, <em>one brain</em></h2>
              <p className="bk-text">
                Everything is wired back to one chip. Readings drop straight into its memory,
                which is called DMA, so it stays free to think about them.
              </p>
            </div>

            <div className="bk-beat" data-cue="stream">
              <h2 className="bk-h2">It never <em>stops talking</em></h2>
              <p className="bk-text">
                The chip packs its readings small and streams them out, using a lightweight
                protocol made for this job.
              </p>
            </div>

            <div className="bk-beat" data-cue="weather">
              <h2 className="bk-h2">Frost or <em>furnace</em></h2>
              <p className="io-temp" aria-hidden="true"><span className="io-deg">−10</span><small>°C</small></p>
              <p className="bk-text">
                Electronics in a car get frozen and baked. This was tested from −10 °C all the way to 85 °C.
              </p>
            </div>

            <div className="bk-beat" data-cue="pick">
              <h2 className="bk-h2">Go on, <em>break something</em></h2>
              <Breaker className="io-pick" onBreak={onBreak} onHover={onHover} current={-1} />
            </div>

            <div className="bk-beat" data-cue="slow">
              <h2 className="bk-h2">Half a second, <em>slowed down</em></h2>
              <div className="io-clock" aria-hidden="true">
                <div className="io-bar"><i className="io-fill" /></div>
                <span>0</span><span>500 ms</span>
              </div>
              <ol className="io-steps">
                {STEPS.map(([s], i) => <li key={i}>{s || `${broken.name}: ${broken.fault}`}</li>)}
              </ol>
            </div>

            <div className="bk-beat" data-cue="live">
              <h2 className="bk-h2">Now at <em>full speed</em></h2>
              <p className="bk-text">Break anything you like, and count to half a second.</p>
              <Breaker className="io-live" onBreak={onBreak} onHover={onHover} current={caught} />
              <p className="io-caught" role="status">
                {caught >= 0 && <><em>Caught.</em> {SENSORS[caught].name}: {SENSORS[caught].fault}</>}
              </p>
            </div>
          </div>

          {/* the same eight, on the car itself */}
          <div className="io-dots" aria-hidden="true">
            {SENSORS.map((s, i) => (
              <button
                key={s.name}
                type="button"
                tabIndex={-1}
                className="io-dot"
                onClick={() => onBreak(i)}
                onPointerEnter={() => onHover(i)}
                onPointerLeave={() => onHover(-1)}
              />
            ))}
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
          Academic project, 2022. The car and its eight sensors are examples, and the faults here are
          acted out: the steps come in the right order, but only the 500 ms limit is from the project.
        </p>
        <StoryEnd onBack={onBack} onNext={onNext} next="Buck Converter Layout Study" href="/work/buck-converter" />
      </section>
    </main>
  )
}
