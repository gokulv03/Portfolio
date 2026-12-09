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
// a point on the arc the sun and moon travel, t in 0..1 (left to right),
// kept to the right of the page so it never crosses the copy
const arc = (t) => [36 + t * 60, 84 - Math.sin(t * Math.PI) * 66]

export default function DaySky({ rootRef }) {
  const skyARef = useRef(null)
  const skyBRef = useRef(null)
  const sunRef = useRef(null)
  const moonRef = useRef(null)
  const starsRef = useRef(null)
  const clockRef = useRef(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    // stars: drawn once into a canvas; scrolling only fades its opacity
    const stars = starsRef.current
    if (stars) {
      const w = 1600, h = 1000
      stars.width = w; stars.height = h
      const cx = stars.getContext('2d')
      let a = 18
      const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647)
      for (let i = 0; i < 160; i++) {
        cx.fillStyle = `rgba(255,255,255,${(0.25 + rnd() * 0.75).toFixed(2)})`
        cx.beginPath(); cx.arc(rnd() * w, rnd() * h * 0.72, 0.6 + rnd() * 0.7, 0, Math.PI * 2); cx.fill()
      }
    }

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

    // the sky is two stacked layers: the colour of the hour we are in and the
    // next one, crossfaded; their colours change only when the hour does, so
    // scrolling costs an opacity change, never a full-screen repaint
    let seg = -1
    const last = {}
    const put = (el, key, prop, val) => {
      if (!el || last[key] === val) return
      last[key] = val
      el.style[prop] = val
    }
    let raf = 0
    const paint = () => {
      raf = 0
      const m = minutesAt(window.scrollY + window.innerHeight * 0.2)
      let i = SKY.length - 2
      for (let k = 0; k < SKY.length - 1; k++) if (m <= SKY[k + 1][0]) { i = k; break }
      const t = Math.max(0, Math.min(1, (m - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0])))
      if (i !== seg) {
        seg = i
        skyARef.current?.style.setProperty('--sky', SKY[i][1].join(', '))
        skyBRef.current?.style.setProperty('--sky', SKY[i + 1][1].join(', '))
      }
      put(skyBRef.current, 'b', 'opacity', t.toFixed(3))
      // the sun crosses from sunrise to sunset, then the moon
      const sunT = (m - SUNRISE) / (SUNSET - SUNRISE)
      const [sx, sy] = arc(Math.max(0, Math.min(1, sunT)))
      put(sunRef.current, 'st', 'transform', `translate3d(${sx.toFixed(2)}vw, ${sy.toFixed(2)}vh, 0)`)
      put(sunRef.current, 'so', 'opacity', (sunT < -0.02 || sunT > 1.02 ? 0 : Math.min(1, Math.min(sunT, 1 - sunT) * 12 + 0.15)).toFixed(3))
      const moonT = (m - MOONRISE) / (24 * 60 + 6 * 60 - MOONRISE)
      const [mx, my] = arc(Math.max(0, Math.min(1, moonT)))
      put(moonRef.current, 'mt', 'transform', `translate3d(${mx.toFixed(2)}vw, ${my.toFixed(2)}vh, 0)`)
      put(moonRef.current, 'mo', 'opacity', (moonT < 0 ? 0 : Math.min(1, moonT * 10)).toFixed(3))
      put(starsRef.current, 'stars', 'opacity', Math.max(0, Math.min(1, (m - 19.5 * 60) / 90)).toFixed(3))
      const time = fmt(m)
      if (clockRef.current && last.clock !== time) { last.clock = time; clockRef.current.textContent = time }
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
      <div className="day-sky" aria-hidden="true">
        <div className="day-tint" ref={skyARef} />
        <div className="day-tint" ref={skyBRef} />
        <canvas className="day-stars" ref={starsRef} />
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
