import { useEffect, useRef } from 'react'
import Decode from './Decode.jsx'
import SigLine from './SigLine.jsx'

/**
 * Personal — a separate page (at /personal), off the main scroll: the part
 * of the story that is not the work. Blue on black, words only. As each
 * moment reaches the middle of the screen it comes into focus.
 */
const MOMENTS = [
  {
    tag: 'Growing up',
    title: 'Courts and sketchbooks',
    text: 'Alongside school there were two constants: sport, and sketching and painting. I was good at most sports, but volleyball was the one. On that court, through school and college, I felt a little like a celebrity.',
  },
  {
    tag: 'Bangalore',
    title: 'An engineer, reluctantly',
    text: 'I started a bachelor’s in Electronics and Communication at Dayananda Sagar College of Engineering. To be honest, it did not interest me much at first.',
  },
  {
    tag: 'People',
    title: 'Five who became family',
    text: 'Those years also gave me my people. I had many friends then and I still do, but a group of five became family and has stayed that way. Three of us are in Germany now.',
  },
]

export default function Personal({ ready, onHome }) {
  const rootRef = useRef(null)

  // whichever moment is crossing the middle of the screen is in focus
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const items = [...root.querySelectorAll('.pj-moment')]
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) items.forEach((el) => el.classList.toggle('is-active', el === entry.target))
      })
    }, { rootMargin: '-45% 0px -45% 0px' })
    items.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  const home = (e) => { e.preventDefault(); onHome() }

  return (
    <main className={`personal${ready ? ' is-ready' : ''}`} ref={rootRef}>
      <header className="pj-head">
        <span className="pj-eyebrow"><Decode text="Personal" active={ready} /></span>
        <h1 className="pj-title">How I got <em>here</em></h1>
        <SigLine className="pj-line" />
        <p className="pj-lede">The part of the story that does not fit on a CV.</p>
        <span className="pj-hint">Scroll</span>
      </header>

      <ol className="pj-list">
        {MOMENTS.map((m, i) => (
          <li className="pj-moment" key={m.title}>
            <span className="pj-num">{String(i + 1).padStart(2, '0')}</span>
            <div className="pj-moment-body">
              <span className="pj-tag">{m.tag}</span>
              <h2 className="pj-moment-title">{m.title}</h2>
              <p className="pj-moment-text">{m.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <footer className="pj-end">
        <p className="pj-end-line">That is the road so far.</p>
        <a className="hero-cta pj-back" href="/" onClick={home}>
          <span className="hero-cta-arrow" aria-hidden="true">←</span>
          <span>Back to the work</span>
          <i className="hero-cta-line" aria-hidden="true" />
        </a>
      </footer>
    </main>
  )
}
