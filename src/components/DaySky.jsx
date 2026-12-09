import { useEffect, useRef } from 'react'

/**
 * The personal page is one Sunday, dawn to midnight. Sections carry a
 * data-time ("07:30"); as you scroll, the time is interpolated between
 * them and drives a quiet sky behind the page: a horizon glow that warms
 * and cools through the day, a sun crossing a faint arc and setting,
 * the moon after it, stars at night, and a small clock in the corner.
 */

// sky colours through the day (minutes since midnight → horizon colour)
const SKY = [
  [6 * 60, [64, 34, 86]], // dawn, jacaranda
  [8 * 60, [30, 44, 86]], // morning
  [13 * 60, [22, 50, 78]], // midday
  [16 * 60, [44, 56, 82]], // afternoon
  [18 * 60, [120, 52, 26]], // golden hour
  [19 * 60, [96, 22, 40]], // sunset, red
  [20 * 60 + 30, [34, 18, 62]], // dusk
  [22 * 60, [10, 12, 30]], // night
  [24 * 60, [4, 5, 12]],
]
const SUNRISE = 6 * 60 + 15, SUNSET = 18 * 60 + 45, MOONRISE = 19 * 60 + 15

const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }
const fmt = (m) => {
  const h = Math.floor(m / 60) % 24, mm = Math.floor(m % 60)
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}
const skyAt = (m) => {
  for (let i = 0; i < SKY.length - 1; i++) {
    const [m0, c0] = SKY[i], [m1, c1] = SKY[i + 1]
    if (m <= m1) {
      const t = Math.max(0, Math.min(1, (m - m0) / (m1 - m0)))
      return c0.map((v, k) => Math.round(v + (c1[k] - v) * t))
    }
  }
  return SKY[SKY.length - 1][1]
}
// a point on the arc the sun and moon travel, t in 0..1 (left to right),
// kept to the right of the page so it never crosses the copy
const arc = (t) => [36 + t * 60, 84 - Math.sin(t * Math.PI) * 66]

export default function DaySky({ rootRef }) {
  const skyRef = useRef(null)
  const sunRef = useRef(null)
  const moonRef = useRef(null)
  const starsRef = useRef(null)
  const clockRef = useRef(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    // stars: one layer of tiny points, placed once
    const pts = []
    let a = 18
    const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 140; i++) {
      const x = (rnd() * 100).toFixed(2), y = (rnd() * 72).toFixed(2), o = (0.25 + rnd() * 0.75).toFixed(2)
      pts.push(`radial-gradient(1px 1px at ${x}% ${y}%, rgba(255,255,255,${o}), transparent)`)
    }
    if (starsRef.current) starsRef.current.style.backgroundImage = pts.join(',')

    let anchors = []
    const measure = () => {
      anchors = [...root.querySelectorAll('[data-time]')]
        .map((el) => ({ y: el.getBoundingClientRect().top + window.scrollY, m: toMin(el.dataset.time) }))
        .sort((p, q) => p.y - q.y)
    }
    const minutesAt = (y) => {
      if (!anchors.length) return SUNRISE
      if (y <= anchors[0].y) return anchors[0].m
      for (let i = 0; i < anchors.length - 1; i++) {
        const p = anchors[i], q = anchors[i + 1]
        if (y < q.y) return p.m + ((q.m - p.m) * (y - p.y)) / (q.y - p.y)
      }
      return anchors[anchors.length - 1].m
    }

    let raf = 0
    const paint = () => {
      raf = 0
      const m = minutesAt(window.scrollY + window.innerHeight * 0.2)
      const [r, g, b] = skyAt(m)
      const sky = skyRef.current
      if (sky) sky.style.setProperty('--sky', `${r}, ${g}, ${b}`)
      // the sun crosses from sunrise to sunset, then the moon
      const sunT = (m - SUNRISE) / (SUNSET - SUNRISE)
      const sun = sunRef.current
      if (sun) {
        const [x, y] = arc(Math.max(0, Math.min(1, sunT)))
        sun.style.transform = `translate(${x}vw, ${y}vh)`
        sun.style.opacity = sunT < -0.02 || sunT > 1.02 ? 0 : Math.min(1, Math.min(sunT, 1 - sunT) * 12 + 0.15)
      }
      const moonT = (m - MOONRISE) / (24 * 60 + 6 * 60 - MOONRISE)
      const moon = moonRef.current
      if (moon) {
        const [x, y] = arc(Math.max(0, Math.min(1, moonT)))
        moon.style.transform = `translate(${x}vw, ${y}vh)`
        moon.style.opacity = moonT < 0 ? 0 : Math.min(1, moonT * 10)
      }
      if (starsRef.current) starsRef.current.style.opacity = Math.max(0, Math.min(1, (m - 19.5 * 60) / 90))
      if (clockRef.current) clockRef.current.textContent = fmt(m)
    }
    const queue = () => { if (!raf) raf = requestAnimationFrame(paint) }
    const remeasure = () => { measure(); queue() }

    measure()
    paint()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', remeasure)
    const ro = new ResizeObserver(remeasure)
    ro.observe(root)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', remeasure)
      ro.disconnect()
    }
  }, [rootRef])

  return (
    <>
      <div className="day-sky" ref={skyRef} aria-hidden="true">
        <div className="day-stars" ref={starsRef} />
        <svg className="day-arc" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M36 84 Q66 -48 96 84" />
        </svg>
        <i className="day-sun" ref={sunRef} />
        <i className="day-moon" ref={moonRef} />
      </div>
      <div className="day-clock" aria-hidden="true">
        <span className="day-day">Sunday</span>
        <span className="day-time" ref={clockRef}>06:40</span>
      </div>
    </>
  )
}
