import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

/**
 * Preloader — the hero's scroll dive played in reverse. On black, a single
 * crimson point appears where the orb will be, stretches into the signature
 * line, and pulls back into the point once the fonts and the page (`until`) are in.
 * Then the black falls away and the orb grows out of that point (Hero.jsx).
 * Skipped entirely under prefers-reduced-motion.
 */
export default function Preloader({ onDone, until }) {
  const rootRef = useRef(null)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = { live: true }
      Promise.resolve(until).then(() => { if (id.live) { setGone(true); onDone() } })
      return () => { id.live = false }
    }

    let cancelled = false
    const fonts = Promise.race([
      document.fonts?.ready ?? Promise.resolve(),
      new Promise((resolve) => setTimeout(resolve, 2200)),
    ])
    const root = rootRef.current
    if (!root) return
    const point = root.querySelector('.boot-point')
    const line = root.querySelector('.boot-line')
    const black = root.querySelector('.boot-black')

    const ctx = gsap.context(() => {
      gsap.timeline()
        .fromTo(point, { autoAlpha: 0.6, scale: 0.3 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'power2.out' }, 0.15)
        .fromTo(line, { autoAlpha: 0, scaleX: 0 }, { autoAlpha: 1, scaleX: 1, duration: 0.75, ease: 'power3.inOut' }, 0.45)
        .to({}, { duration: 0.2 })
        .add(() => {
          Promise.all([fonts, until]).then(() => {
            if (cancelled) return
            gsap.timeline({ onComplete: () => setGone(true) })
              // the line pulls back into the point
              .to(line, { scaleX: 0, duration: 0.5, ease: 'power3.in' })
              .to(line, { autoAlpha: 0, duration: 0.1 })
              // the black falls away and the orb grows out of the point
              .add(() => onDone(), '-=0.05')
              .to(black, { autoAlpha: 0, duration: 0.7, ease: 'power2.inOut' }, '<')
              .to(point, { scale: 2.2, autoAlpha: 0, duration: 0.7, ease: 'power2.out' }, '<')
          })
        })
    }, root)

    return () => { cancelled = true; ctx.revert() }
  }, [onDone, until])

  if (gone) return null

  return (
    <div className="boot" ref={rootRef} aria-hidden="true">
      <i className="boot-black" />
      <i className="boot-line" />
      <i className="boot-point" />
    </div>
  )
}
