import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
import SplitHeading from './SplitHeading.jsx'
import SigLine from './SigLine.jsx'
import Decode from './Decode.jsx'
import Miniature from './Miniature.jsx'
import { useMedia } from '../hooks/useMedia'

gsap.registerPlugin(ScrollTrigger)

// each opens as a page of its own (see pages.js); `mini` is its 3D drawing here
const FLAGSHIP = [
  { id: '01', mini: 'buck', story: 'buck', title: 'Buck Converter Layout Study', type: 'M.Sc. thesis · Ongoing', metric: '−40 dB noise, simulated' },
  { id: '02', mini: 'rail', story: 'rail', title: 'Electromagnetic Rail Launcher', type: 'Academic · 2023', metric: '50+ cycles validated' },
  { id: '03', mini: 'v2v', story: 'v2v', title: 'V2V Visible-Light Communication', type: 'Academic · 2023', metric: '95% detection accuracy' },
  { id: '04', mini: 'iot', story: 'iot', title: 'Automotive IoT Monitoring System', type: 'Academic · 2022', metric: '<500 ms fault detection' },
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
  const [active, setActive] = useState(FLAGSHIP[0])
  const [more, setMore] = useState(null)
  const wide = useMedia('(min-width: 1000px)')

  // A project is entered, not opened: its drawing grows towards
  // the viewer while the rest of the page falls away, then the story begins.
  const entering = useRef(false)
  const enter = (p) => {
    if (entering.current) return
    entering.current = true
    setActive(p)
    const el = sectionRef.current
    const frame = el.querySelector('.proj-view-frame')
    if (!frame || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onStory(p.story); return }
    window.__lenis?.stop()
    const r = frame.getBoundingClientRect()
    gsap.to(el.querySelectorAll('.section-title, .under-title, .proj-index, .proj-view-meta, .scope-corner'), { opacity: 0, duration: 0.25 })
    gsap.to(frame, {
      x: window.innerWidth * 0.6 - (r.left + r.width / 2),
      y: window.innerHeight * 0.5 - (r.top + r.height / 2),
      scale: 2.1, borderColor: 'transparent', background: 'none', duration: 0.75, ease: 'power2.out',
    })
    // the fade to black starts while it is still growing
    setTimeout(() => onStory(p.story), 160)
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
            // how far scroll is through this project's step: draws the row's line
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
          3D miniature shows alongside. A project opens as a page of its own. ── */}
      <div className={`proj-stage${wide ? ' has-view' : ''}`}>
        <div className="proj-index">
          {FLAGSHIP.map((p) => (
            <button
              className={`proj-row${wide && active.id === p.id ? ' is-active' : ''}`}
              key={p.id}
              onMouseEnter={() => { setActive(p); STORY_SCENES[p.story]() }}
              onFocus={() => setActive(p)}
              onClick={() => enter(p)}
            >
              <span className="proj-row-num">{p.id}</span>
              <span className="proj-row-title">{p.title}</span>
              <span className="proj-row-cat">{p.type}</span>
              <span className="proj-row-go">Enter →</span>
            </button>
          ))}
        </div>

        {wide && (
          <aside className="proj-view">
            <div className="proj-view-frame">
              <Miniature kind={active.mini} preload={MINIS} label={`3D model: ${active.title}`} />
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
    </section>
  )
}
