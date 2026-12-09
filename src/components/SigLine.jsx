import { useEffect, useRef } from 'react'

/**
 * SigLine — the site's signature mark: a thin hairline with one glowing point
 * of the accent colour. When the line scrolls into view the point travels a
 * short way along it, leaving a lit trace behind, like a signal running down
 * a copper track, and then rests.
 *
 * `center` makes it symmetric (fading at both ends, the point travelling out
 * to the middle) for centred layouts. Under reduced motion it simply appears
 * at rest.
 */
export default function SigLine({ center = false, className = '' }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.add('is-lit', 'is-still')
      return
    }
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      el.classList.add('is-lit')
      io.disconnect()
    }, { threshold: 1, rootMargin: '0px 0px -12% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return <span ref={ref} className={`sig-line${center ? ' is-center' : ''} ${className}`} aria-hidden="true" />
}
