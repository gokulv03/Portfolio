import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
import SplitHeading from './SplitHeading.jsx'
import SigLine from './SigLine.jsx'
import Decode from './Decode.jsx'
import { PAGES } from '../pages.js'

gsap.registerPlugin(ScrollTrigger)

/* Each opens as a page of its own (see pages.js). Its picture here is the
   first shot of that story, taken from the story itself (public/work), so
   entering one is a matter of the picture growing until it is the story.
   `focus` is where the drawing sits in the wide and tall pictures. */
const FLAGSHIP = [
  { id: '01', story: 'buck', title: 'Buck Converter Layout Study', type: 'M.Sc. thesis · Ongoing', metric: '−40 dB noise, simulated',
    lede: 'One converter laid out twice, carefully and carelessly, to measure what placement alone does to its noise.', focus: ['74% 42%', '50% 62%'] },
  { id: '02', story: 'rail', title: 'Electromagnetic Rail Launcher', type: 'Academic · 2023', metric: '50+ cycles validated',
    lede: 'A launcher that stores energy and lets it all go at once, and the firmware that decides when it is allowed to.', focus: ['78% 30%', '58% 56%'] },
  { id: '03', story: 'v2v', title: 'V2V Visible-Light Communication', type: 'Academic · 2023', metric: '95% detection accuracy',
    lede: 'One car talking to the one behind it through its tail lamp. Write a message and send it yourself.', focus: ['28% 82%', '30% 78%'] },
  { id: '04', story: 'iot', title: 'Automotive IoT Monitoring System', type: 'Academic · 2022', metric: '<500 ms fault detection',
    lede: 'Eight sensors and one small chip that notice trouble in under half a second. Break something and watch.', focus: ['40% 66%', '50% 72%'] },
]
const shot = (p, shape) => `/work/${PAGES[p.story].path.split('/').pop()}-${shape}.webp`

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

export default function Projects({ onStory }) {
  const sectionRef = useRef(null)
  const [more, setMore] = useState(null)

  // A project is entered, not opened: its picture grows until it fills the
  // screen, the story is set up behind it, and the picture gives way to the
  // live scene, which starts on the very same shot.
  const entering = useRef(false)
  const enter = (e, p) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return // a new tab: let the link be a link
    e.preventDefault()
    if (entering.current) return
    entering.current = true
    const img = e.currentTarget.querySelector('.wk-shot img')
    if (!img || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onStory(p.story); return }
    window.__lenis?.stop()
    const r = img.getBoundingClientRect()
    const tall = window.innerWidth <= 880
    const cover = document.createElement('img')
    cover.className = 'wk-cover'
    cover.alt = ''
    cover.src = img.currentSrc || img.src
    Object.assign(cover.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, objectPosition: p.focus[tall ? 1 : 0] })
    document.body.appendChild(cover)
    gsap.to(sectionRef.current, { opacity: 0, duration: 0.3 })
    gsap.to(cover, {
      left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, objectPosition: '50% 50%',
      duration: 0.6, ease: 'power3.inOut',
      onComplete: () => {
        // the story builds behind the picture; when it is drawing, the picture goes
        let done = false
        const reveal = () => {
          if (done) return
          done = true
          window.removeEventListener('film:ready', later)
          gsap.to(cover, { opacity: 0, duration: 0.5, delay: 0.25, ease: 'power1.out', onComplete: () => cover.remove() })
        }
        const later = () => setTimeout(reveal, 60)
        window.addEventListener('film:ready', later)
        setTimeout(reveal, 3000)
        onStory(p.story)
      },
    })
  }

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const ctx = gsap.context(() => {
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // each project arrives: its picture settles from a little closer, its words rise
        el.querySelectorAll('.wk').forEach((wk) => {
          gsap.fromTo(wk.querySelector('.wk-shot img'), { scale: 1.14 }, {
            scale: 1, ease: 'none',
            scrollTrigger: { trigger: wk, start: 'top bottom', end: 'center center', scrub: true },
          })
          gsap.from(wk.querySelectorAll('.wk-text > *'), {
            opacity: 0, y: 24, stagger: 0.06, ease: 'power2.out',
            scrollTrigger: { trigger: wk, start: 'top 78%', end: 'top 40%', scrub: 1 },
          })
        })
      }
      gsap.from(el.querySelectorAll('.arch-row'), {
        opacity: 0, y: 18, stagger: 0.07, ease: 'power2.out',
        scrollTrigger: { trigger: el.querySelector('.arch'), start: 'top 90%', end: 'top 60%', scrub: 1.2 },
      })
    }, el)
    ScrollTrigger.sort()
    ScrollTrigger.refresh()
    return () => ctx.revert()
  }, [])

  return (
    <section className="projects" id="projects" ref={sectionRef}>
      <SplitHeading as="h2" className="section-title" accent>
        Selected work
      </SplitHeading>
      <SigLine className="under-title" />

      {/* ── Four projects, each told as a story of its own ── */}
      <div className="wk-list">
        {FLAGSHIP.map((p) => (
          <a
            className="wk"
            key={p.id}
            href={PAGES[p.story].path}
            onClick={(e) => enter(e, p)}
            onPointerEnter={() => STORY_SCENES[p.story]()}
            onFocus={() => STORY_SCENES[p.story]()}
            style={{ '--focus': p.focus[0], '--focus-tall': p.focus[1] }}
          >
            <span className="wk-shot">
              <picture>
                <source media="(max-width: 880px)" srcSet={shot(p, 'tall')} />
                <img src={shot(p, 'wide')} alt="" loading="lazy" decoding="async" width="2160" height="1350" />
              </picture>
            </span>
            <span className="wk-text">
              <span className="wk-tag"><b>{p.id}</b>{p.type}</span>
              <span className="wk-title">{p.title}</span>
              <span className="wk-lede">{p.lede}</span>
              <span className="wk-foot">
                <span className="wk-metric">{p.metric}</span>
                <span className="wk-go">Enter the story <i aria-hidden="true">→</i></span>
              </span>
            </span>
          </a>
        ))}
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
