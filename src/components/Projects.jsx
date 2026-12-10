import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'framer-motion'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
import SplitHeading from './SplitHeading.jsx'
import SigLine from './SigLine.jsx'
import Decode from './Decode.jsx'
import ProjectModal from './ProjectModal.jsx'
import Miniature from './Miniature.jsx'
import { useMedia } from '../hooks/useMedia'

gsap.registerPlugin(ScrollTrigger)

const FLAGSHIP = [
  {
    id: '01', mini: 'buck', story: 'buck', // opens as a page of its own (BuckStory)
    title: 'Buck Converter Layout Study', type: 'M.Sc. thesis · Ongoing',
    metric: '−40 dB noise, simulated', metricLabel: 'So far', role: 'Power electronics · EMC',
    desc: 'How PCB layout changes the conducted emissions of a 24 V to 12 V buck converter.',
    overview: 'My master’s thesis at Deggendorf Institute of Technology, currently in progress: a comparison of different layout configurations of buck converters. One 24 V to 12 V, 2 A converter switching at 200 kHz is laid out on two-layer boards, once carefully and then deliberately poorly, and the conducted emissions of each version are compared from 150 kHz to 110 MHz. The power stage, control loop and input filter are designed and simulated in LTspice, and the KiCad schematic of the first board is complete. Board layout, hardware and lab measurements come next.',
    highlights: [
      'Power stage designed for 24 V in and 12 V / 2 A out at 200 kHz, with parts rated for 3 A',
      'Closed loop simulated in LTspice: 6 ms soft start, and a 2 A to 3 A load step recovers in about 50 µs',
      'Own differential-mode input filter lowers the 200 kHz emission by 40 dB in simulation',
      'KiCad schematic complete: 32 parts, zero ERC errors',
    ],
    tags: ['Buck converter', 'LTspice', 'KiCad', 'EMI / EMC', 'PCB layout'], repo: null,
  },
  {
    id: '02', mini: 'rail', story: 'rail',
    title: 'Electromagnetic Rail Launcher', type: 'Academic · 2023',
    metric: '50+ cycles validated', role: 'Embedded firmware · State machines',
    desc: 'A safety-critical control core for a high-current electromagnetic actuator.',
    overview: 'An electromagnetic rail launcher driven by a safety-critical firmware core. A four-state machine (initialise → arm → fire → shutdown) governs a high-current actuator, switching the firing stage with microsecond-precise STM32 timers while a Hall-effect loop tracks projectile position. The firmware is hardened against the heavy electromagnetic interference generated at discharge.',
    highlights: [
      'Validated across 50+ fire cycles with zero unsafe transitions',
      'Microsecond timer-driven switching of the high-current stage',
      'Hall-effect feedback for real-time projectile position',
      'Interrupt-safe, EMI-hardened firmware architecture',
    ],
    tags: ['STM32', 'C', 'State Machine', 'Hall-Effect', 'EMI'], repo: null,
  },
  {
    id: '03', mini: 'v2v', story: 'v2v',
    title: 'V2V Visible-Light Communication', type: 'Academic · 2023',
    metric: '95% detection accuracy', role: 'Embedded firmware · DSP',
    desc: 'A vehicle-to-vehicle data link carried over visible light.',
    overview: 'A vehicle-to-vehicle link that carries data over visible light. Manchester-encoded bitstreams are pushed through a PWM-driven LED stage on STM32 and recovered with FIR/IIR filtering, holding reliable detection even under noisy ambient-light conditions.',
    highlights: [
      '95% detection accuracy across test runs',
      'Bare-metal Manchester encode / decode in C',
      'FIR/IIR filtering for ambient-noise rejection',
      'Microsecond LED-driver synchronisation via PWM',
    ],
    tags: ['STM32', 'Embedded C', 'FIR/IIR', 'Manchester', 'PWM'], repo: null,
  },
  {
    id: '04', mini: 'iot', story: 'iot',
    title: 'Automotive IoT Monitoring System', type: 'Academic · 2022',
    metric: '<500 ms fault detection', role: 'Firmware · Telemetry',
    desc: 'A telemetry and monitoring platform for automotive environments.',
    overview: 'A telemetry and monitoring platform for automotive environments. ESP8266 firmware fuses eight peripherals over UART and DMA, streaming sensor data through a custom TCP/IP protocol with sub-500 ms fault detection, verified across the full automotive temperature range.',
    highlights: [
      '8 peripherals integrated over UART / DMA',
      'Custom lightweight TCP/IP telemetry protocol',
      'Fault detection under 500 ms',
      'Validated from −10 °C to 85 °C',
    ],
    tags: ['ESP8266', 'C/C++', 'UART/DMA', 'TCP/IP'], repo: null,
  },
]

const MORE = [
  {
    id: '05', title: 'PID Digital Twin', cat: 'Simulation · Controls',
    desc: 'Discrete-time PID on a thermodynamic plant model, with SIL methodology and telemetry validation.',
    tags: ['Python', 'PID', 'SIL'], repo: 'https://github.com/gokulv03/pid_digital_twin',
  },
  {
    id: '06', title: 'Predictive Maintenance', cat: 'Industrial IoT',
    desc: 'SIL simulation of a vibration sensor network with edge anomaly detection and failure dashboards.',
    tags: ['Python', 'Anomaly Detection', 'OOP'], repo: 'https://github.com/gokulv03/predictive_maintenance_pipeline',
  },
  {
    id: '07', title: 'SCADA Dashboard', cat: 'Industrial Monitoring',
    desc: 'Real-time process visualisation and system overview dashboard for industrial automation.',
    tags: ['Python', 'SCADA', 'Data Viz'], repo: 'https://github.com/gokulv03/scada_dashboard',
  },
  {
    id: '08', title: 'PLC Conveyor System', cat: 'Automation · IEC 61131-3',
    desc: 'Sequencing, motor control and safety interlocks with a WinCC HMI in Siemens TIA Portal.',
    tags: ['TIA Portal', 'Structured Text', 'WinCC'], repo: null,
  },
]

// fetched on hover, so a story's picture is ready when it is entered
const STORY_SCENES = { buck: () => import('../three/buck.js'), rail: () => import('../three/rail.js'), v2v: () => import('../three/v2v.js'), iot: () => import('../three/iot.js') }
const MINIS = FLAGSHIP.map((p) => p.mini)

export default function Projects({ onStory }) {
  const sectionRef = useRef(null)
  const sceneRef = useRef(null)
  const [open, setOpen] = useState(null)
  const [active, setActive] = useState(FLAGSHIP[0])
  const [more, setMore] = useState(null)
  const wide = useMedia('(min-width: 1000px)')

  // A project with a story is entered, not opened: its drawing grows towards
  // the viewer while the rest of the page falls away, then the story begins.
  const entering = useRef(false)
  const enter = (p) => {
    if (!p.story) { setOpen(p); return }
    if (entering.current) return
    entering.current = true
    setActive(p)
    const el = sectionRef.current
    const frame = el.querySelector('.proj-view-frame')
    if (!frame || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onStory(p.story); return }
    window.__lenis?.stop()
    const r = frame.getBoundingClientRect()
    gsap.to(el.querySelectorAll('.section-title, .under-title, .proj-index, .proj-view-meta, .scope-corner'), { opacity: 0, duration: 0.35 })
    gsap.to(frame, {
      x: window.innerWidth * 0.6 - (r.left + r.width / 2),
      y: window.innerHeight * 0.5 - (r.top + r.height / 2),
      scale: 2.1, borderColor: 'transparent', background: 'none', duration: 0.85, ease: 'power2.in',
    })
    setTimeout(() => onStory(p.story), 480)
  }

  // Scroll scene (wide, tall-enough screens): the section holds while scroll
  // steps through the flagship projects, swapping the 3D miniature as it goes.
  const scene = useMedia('(min-width: 1000px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)')

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const ctx = gsap.context(() => {
      if (scene) {
        let last = 0
        const stage = el.querySelector('.proj-stage')
        ScrollTrigger.create({
          trigger: sceneRef.current,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * 0.55 * FLAGSHIP.length)}`,
          pin: true,
          onUpdate(self) {
            const i = Math.min(Math.floor(self.progress * FLAGSHIP.length), FLAGSHIP.length - 1)
            // how far scroll is through this project's step: draws the row's amber line
            stage.style.setProperty('--step', (self.progress * FLAGSHIP.length - i).toFixed(3))
            if (i !== last) {
              last = i
              setActive(FLAGSHIP[i])
            }
          },
        })
      }
      gsap.from(el.querySelectorAll('.proj-row'), {
        opacity: 0, y: 26, stagger: 0.1, ease: 'power2.out',
        scrollTrigger: { trigger: el.querySelector('.proj-index'), start: 'top 88%', end: 'top 55%', scrub: 1.2 },
      })
      gsap.from(el.querySelectorAll('.arch-row'), {
        opacity: 0, y: 18, stagger: 0.07, ease: 'power2.out',
        scrollTrigger: { trigger: el.querySelector('.arch'), start: 'top 90%', end: 'top 60%', scrub: 1.2 },
      })
    }, el)
    // this section's triggers may be rebuilt after later sections' ones exist
    ScrollTrigger.sort()
    ScrollTrigger.refresh()
    return () => ctx.revert()
  }, [scene])

  return (
    <section className="projects" id="projects" ref={sectionRef}>
      <div className="proj-scene" ref={sceneRef}>
      <SplitHeading as="h2" className="section-title" accent>
        Selected work
      </SplitHeading>
      <SigLine className="under-title" />

      {/* ── Flagship — clickable index; on wide screens the hovered project's
          3D miniature shows alongside. Details open in a modal. ── */}
      <div className={`proj-stage${wide ? ' has-view' : ''}`}>
        <div className="proj-index">
          {FLAGSHIP.map((p) => (
            <button
              className={`proj-row${wide && active.id === p.id ? ' is-active' : ''}`}
              key={p.id}
              onMouseEnter={() => { setActive(p); STORY_SCENES[p.story]?.() }}
              onFocus={() => setActive(p)}
              onClick={() => enter(p)}
            >
              <span className="proj-row-num">{p.id}</span>
              <span className="proj-row-title">{p.title}</span>
              <span className="proj-row-cat">{p.type}</span>
              <span className="proj-row-go">{p.story ? 'Enter →' : 'View ↗'}</span>
            </button>
          ))}
        </div>

        {wide && (
          <aside className="proj-view">
            <div className="proj-view-frame">
              <Miniature kind={active.mini} preload={MINIS} paused={!!open} label={`3D model: ${active.title}`} />
              <div className="scope-corner tl" />
              <div className="scope-corner tr" />
              <div className="scope-corner bl" />
              <div className="scope-corner br" />
            </div>
            <div className="proj-view-meta">
              <Decode text={active.type} />
              <Decode text={active.metric} />
            </div>
          </aside>
        )}
      </div>
      </div>

      {/* ── More projects — an archive: one thin line each; a line opens in
          place to its description, tools and source ── */}
      <div className="arch">
        <div className="arch-head">
          <Decode text="More projects" />
          <span className="arch-count">{String(MORE.length).padStart(2, '0')}</span>
        </div>
        {MORE.map((p) => {
          const on = more === p.id
          return (
            <div className={`arch-row${on ? ' is-open' : ''}`} key={p.id}>
              <button
                className="arch-line"
                aria-expanded={on}
                aria-controls={`arch-${p.id}`}
                onClick={() => setMore(on ? null : p.id)}
              >
                <span className="arch-num">{p.id}</span>
                <span className="arch-title">{p.title}</span>
                <span className="arch-cat">{p.cat}</span>
                <span className="arch-mark" aria-hidden="true" />
                <i className="arch-rule" aria-hidden="true" />
              </button>
              <div className="arch-body" id={`arch-${p.id}`} role="region" aria-label={p.title} inert={on ? undefined : ''}>
                <div className="arch-body-in">
                  <span className="arch-cat-sm">{p.cat}</span>
                  <p className="arch-desc">{p.desc}</p>
                  <div className="arch-foot">
                    <span className="arch-tags">{p.tags.join('  /  ')}</span>
                    {p.repo
                      ? <a className="arch-src" href={p.repo} target="_blank" rel="noreferrer">Source on GitHub <span aria-hidden="true">↗</span></a>
                      : <span className="arch-nosrc">Academic · no public code</span>}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* portalled to <body> so it stacks above the fixed nav, not inside this section */}
      {createPortal(
        <AnimatePresence>
          {open && <ProjectModal project={open} onClose={() => setOpen(null)} />}
        </AnimatePresence>,
        document.body
      )}
    </section>
  )
}
