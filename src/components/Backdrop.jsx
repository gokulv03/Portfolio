import { useEffect, useRef } from 'react'

/**
 * Backdrop — the surface the work page sits on: obsidian. Volcanic glass, so
 * a deep black with a faint cool undertone and a smooth, polished face.
 *
 *   flow     the stone's flow banding: faint curved bands, painted once from
 *            warped noise, barely there in the dark and clearer where the
 *            light falls (the light layer reveals them, see .backdrop-flow)
 *   sheen    a broad, still reflection across the glass, upper left
 *   light    a soft glassy highlight that drifts after the pointer, with the
 *            faintest violet and green at its rim, as sheen obsidian has
 *            (mouse only, and only when motion is allowed)
 *
 * Fixed behind everything; the 3D board draws over it during the opening dive.
 */
function noise2(seed) {
  const P = new Uint8Array(512)
  let s = seed
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const base = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[base[i], base[j]] = [base[j], base[i]]
  }
  for (let i = 0; i < 512; i++) P[i] = base[i & 255]
  const V = Float32Array.from({ length: 256 }, () => rand())
  const f = (t) => t * t * (3 - 2 * t)
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const X = xi & 255, Y = yi & 255
    const u = f(x - xi), v = f(y - yi)
    const a = V[P[P[X] + Y]], b = V[P[P[X + 1] + Y]]
    const c = V[P[P[X] + Y + 1]], d = V[P[P[X + 1] + Y + 1]]
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}

// faint flow bands: thin, soft, light lines along a slowly bending grain
function flowBands(w, h) {
  const n = noise2(29)
  const fbm = (x, y) => n(x, y) * 0.62 + n(x * 2.1 + 7, y * 2.1 + 3) * 0.28 + n(x * 4.3 + 1, y * 4.3 + 9) * 0.1
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  const img = g.createImageData(w, h)
  const d = img.data
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (i / w) * 2.2, y = (j / h) * (2.2 * h / w)
      const qx = fbm(x, y), qy = fbm(x + 4.1, y + 2.7)
      const f = fbm(x + 0.8 * qx, y + 0.8 * qy)
      // bands run mostly one way, as flow-banded glass does
      const band = Math.sin((x * 1.0 + y * 0.3 + f * 1.6) * 7)
      const line = Math.pow(Math.max(0, band), 22) + 0.3 * Math.pow(Math.max(0, -band), 40)
      const k = (j * w + i) * 4
      d[k] = 205; d[k + 1] = 214; d[k + 2] = 232
      d[k + 3] = Math.min(255, line * 255)
    }
  }
  g.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}

export default function Backdrop() {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let cancelled = false
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 300))
    const id = idle(() => {
      if (cancelled) return
      el.style.setProperty('--flow', `url(${flowBands(640, 400)})`)
      el.classList.add('has-flow')
    })

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still || !window.matchMedia('(pointer: fine)').matches) {
      return () => { cancelled = true; window.cancelIdleCallback?.(id) }
    }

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
      cancelled = true
      window.cancelIdleCallback?.(id)
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  return (
    <div className="backdrop" ref={ref} aria-hidden="true">
      <i className="backdrop-sheen" />
      <i className="backdrop-flow" />
      <i className="backdrop-light" />
    </div>
  )
}
