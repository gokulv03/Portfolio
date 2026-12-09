import { useEffect, useRef } from 'react'

/**
 * SignalOrb — the live signal on the face of an orb: a crimson trace drawn
 * like phosphor (a soft halo, a bright body and a hot core) on its own layer
 * that fades instead of being wiped, so it leaves a short afterglow. Behind
 * it, faint instrument marks: the signal's axis with ticks and two thin
 * rings. The orb's round edge comes from its container (overflow hidden).
 *
 * A composed signal (carrier, harmonic and a slow envelope, with a little
 * jitter), so it reads as a captured waveform. Given a `probe` ref
 * ({ x, near }), it swells under the pointer. Stops drawing whenever the orb
 * is off screen or faded out; one still frame under reduced motion.
 */
export default function SignalOrb({ probe }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const beam = document.createElement('canvas')
    const bctx = beam.getContext('2d')
    let w = 0, h = 0, dpr = 1
    const resize = () => {
      // layout size, not the on-screen box: the dive scales the orb, and the
      // backing store must not grow or shrink with it
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      w = canvas.clientWidth
      h = canvas.clientHeight
      if (!w || !h) return
      canvas.width = beam.width = Math.round(w * dpr)
      canvas.height = beam.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const SIG = '#e03a4c'
    // the trace runs in the upper part of the orb, clear of the name below it
    const MID = 0.33
    const marks = () => {
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2
      const ay = h * MID // the signal's axis, in the upper part of the orb
      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(240, 236, 232, 0.06)'
      ctx.beginPath()
      ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2)
      ctx.moveTo(cx + r * 0.74, cy)
      ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(240, 236, 232, 0.09)'
      ctx.beginPath()
      ctx.moveTo(0, ay); ctx.lineTo(w, ay)
      for (let x = cx % 24; x < w; x += 24) {
        const t = Math.round((x - cx) / 24) % 5 === 0 ? 7 : 3
        ctx.moveTo(x, ay - t); ctx.lineTo(x, ay + t)
      }
      ctx.stroke()
    }

    const sample = (x, t) => {
      const nx = x / w
      // near the pointer the signal swells, as if it were being probed
      const pr = probe?.current
      const swell = pr && pr.near > 0.01 ? 1 + 0.95 * pr.near * Math.exp(-((nx - pr.x) ** 2) / 0.035) : 1
      const env = (0.62 + 0.24 * Math.sin(nx * Math.PI - t * 0.6)) * swell
      return (Math.sin(nx * Math.PI * 6 - t * 2.1) + 0.34 * Math.sin(nx * Math.PI * 15 - t * 3.1)
        + 0.05 * Math.sin(nx * Math.PI * 46 + t * 5)) * env
    }
    const trace = (c, t) => {
      const midY = h * MID, amp = h * 0.115
      const path = () => {
        c.beginPath()
        for (let x = 0; x <= w; x += 2) {
          const y = midY - sample(x, t) * amp
          x === 0 ? c.moveTo(x, y) : c.lineTo(x, y)
        }
        c.stroke()
      }
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.shadowColor = SIG
      c.shadowBlur = 22
      c.strokeStyle = 'rgba(224, 58, 76, 0.16)'
      c.lineWidth = 5
      path()
      c.shadowBlur = 11
      c.strokeStyle = SIG
      c.lineWidth = 2
      path()
      c.shadowBlur = 0
      c.strokeStyle = 'rgba(255, 214, 218, 0.95)'
      c.lineWidth = 0.9
      path()
    }

    let onScreen = true, shown = true, checks = 0
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting })
    io.observe(canvas)

    let raf = 0
    const start = performance.now()
    let last = start
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      if (!shown || checks++ % 12 === 0) {
        shown = canvas.checkVisibility ? canvas.checkVisibility({ visibilityProperty: true, opacityProperty: true }) : true
      }
      if (!onScreen || !shown) { last = now; return }
      const t = (now - start) / 1000
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      bctx.globalCompositeOperation = 'destination-out'
      bctx.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-dt * 8)})`
      bctx.fillRect(0, 0, w, h)
      bctx.globalCompositeOperation = 'source-over'
      trace(bctx, t)
      marks()
      ctx.drawImage(beam, 0, 0, w, h)
    }
    if (reduce) {
      marks()
      trace(ctx, 0.8)
    } else {
      raf = requestAnimationFrame(frame)
    }
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [])

  return <canvas ref={canvasRef} className="orb-signal" aria-hidden="true" />
}
