import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
import SplitHeading from './SplitHeading.jsx'
import SigLine from './SigLine.jsx'
import Miniature from './Miniature.jsx'

gsap.registerPlugin(ScrollTrigger)

const SKILLS = [
  ['Embedded', 'C and C++ on STM32, register-level: interrupts, DMA, timers. CAN, UART, SPI, I2C.'],
  ['Hardware', 'LTspice, KiCad, PCB layout and EMI, oscilloscope, JTAG / SWD.'],
  ['Automation', 'PLC in TIA Portal (IEC 61131-3, Structured Text), SCADA and HMI in WinCC.'],
  ['Software', 'Python with NumPy and Pandas, MATLAB / Simulink, Git, unit testing.'],
  ['Languages', 'English fluent (C2), German B1, working towards B2.'],
]

// [text, emphasised] runs; each word becomes a span so the copy can light up with scroll
const INTRO = [
  [
    ['Electrical engineering master’s student', true],
    [' at ', false],
    ['Deggendorf Institute of Technology', true],
    [', now writing my thesis in power electronics.', false],
  ],
  [
    ['I like working where hardware and software meet. I started in embedded systems, writing register-level C for STM32 microcontrollers, then added PLC control logic for industrial automation and simulation work in Python. The thesis is taking me further toward the hardware side: circuit simulation, PCB layout and EMI.', false],
  ],
]

const words = (text, strong, keyBase) =>
  text.split(/(\s+)/).map((token, i) =>
    token.trim()
      ? <span className={strong ? 'w w-strong' : 'w'} key={`${keyBase}-${i}`}>{token}</span>
      : token
  )

export default function About() {
  const sectionRef = useRef(null)
  const sceneRef = useRef(null)
  const miniRef = useRef(null)

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const mm = gsap.matchMedia()

    mm.add(
      {
        scene: '(min-width: 881px) and (min-height: 640px)',
        motion: '(prefers-reduced-motion: no-preference)',
        any: 'all',
      },
      (context) => {
        const { scene, motion } = context.conditions
        const words = el.querySelectorAll('.about-intro .w')
        const feed = (self) => miniRef.current?.setProgress(self.progress)

        if (motion && scene) {
          // Scroll scene: the section holds. The copy lights up word by word
          // while the board turns and comes apart, then settles back together.
          gsap.timeline({
            scrollTrigger: {
              trigger: sceneRef.current, start: 'top top', end: '+=130%',
              pin: true, scrub: 0.6, onUpdate: feed,
            },
          })
            .from(words, { opacity: 0.34, stagger: 0.05, ease: 'none' })
            .to({}, { duration: 0.7 })
        } else if (motion) {
          gsap.from(words, {
            opacity: 0.34, stagger: 0.05, ease: 'none',
            scrollTrigger: {
              trigger: el.querySelector('.about-intro'),
              start: 'top 82%', end: 'bottom 50%', scrub: 0.6,
            },
          })
          ScrollTrigger.create({
            trigger: el.querySelector('.about-mini'),
            start: 'top 92%', end: 'bottom 8%', onUpdate: feed,
          })
        }

        if (motion) {
          gsap.from(el.querySelectorAll('.skill'), {
            opacity: 0, y: 22, stagger: 0.06, ease: 'power2.out',
            scrollTrigger: { trigger: el.querySelector('.skills'), start: 'top 88%', end: 'top 50%', scrub: 1.2 },
          })
        }

        // rebuilt on breakpoint changes, so put it back in page order
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
      }
    )

    return () => mm.revert()
  }, [])

  return (
    <section className="about" id="about" ref={sectionRef}>
      <div className="about-scene" ref={sceneRef}>
        <SplitHeading as="h2" className="section-title">
          Profile
        </SplitHeading>
        <SigLine className="under-title" />

        <div className="about-top">
          <div className="about-intro">
            {INTRO.map((para, p) => (
              <p key={p}>
                {para.map(([text, strong], s) => words(text, strong, `${p}-${s}`))}
              </p>
            ))}
          </div>

          <div className="about-mini">
            <div className="mini-slot">
              <Miniature ref={miniRef} kind="mcu" label="3D model of an STM32 development board" />
            </div>
            <span className="mini-hint">Drag to rotate</span>
          </div>
        </div>
      </div>

      <dl className="skills">
        {SKILLS.map(([k, v]) => (
          <div className="skill" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
