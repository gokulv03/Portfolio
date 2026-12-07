import { useEffect, useRef } from 'react'

/**
 * Backdrop — the surface the work page sits on. Meant to read like a dark
 * studio backdrop rather than a screen:
 *
 *   tone   near-black, a touch lighter at the centre and falling away to
 *          true black at the edges (no gradient band, no sheen)
 *   grain  a fine, even grain generated once at the screen's own pixel size,
 *          so it reads as a matte surface instead of visible dots
 *   light  a very soft pool of light that drifts after the pointer, like a
 *          lamp moved across fabric (mouse only, and only when motion is ok)
 *
 * Fixed behind everything; the 3D board draws over it during the opening dive.
 */
function grainTile(size, dpr) {
  const px = Math.round(size * dpr)
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')
  const img = g.createImageData(px, px)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    // roughly gaussian, centred on zero: most pixels untouched, a few lifted
    const n = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
    d[i] = d[i + 1] = d[i + 2] = 255
    d[i + 3] = Math.max(0, n) * 34
  }
  g.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}

export default function Backdrop() {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const size = 200
    el.style.setProperty('--grain', `url(${grainTile(size, dpr)})`)
    el.style.setProperty('--grain-size', `${size}px`)

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still || !window.matchMedia('(pointer: fine)').matches) return

    let tx = 0.5, ty = 0.3, x = tx, y = ty, raf = 0, last = performance.now()
    const onMove = (e) => {
      tx = e.clientX / window.innerWidth
      ty = e.clientY / window.innerHeight
    }
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      const k = 1 - Math.exp(-((now - last) / 1000) * 2.2) // slow, weighted follow
      last = now
      const nx = x + (tx - x) * k, ny = y + (ty - y) * k
      if (Math.abs(nx - x) + Math.abs(ny - y) < 0.0004) return
      x = nx; y = ny
      el.style.setProperty('--lx', `${(x * 100).toFixed(2)}%`)
      el.style.setProperty('--ly', `${(y * 100).toFixed(2)}%`)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  return (
    <div className="backdrop" ref={ref} aria-hidden="true">
      <i className="backdrop-light" />
      <i className="backdrop-grain" />
    </div>
  )
}
