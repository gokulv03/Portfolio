import { useEffect, useRef } from 'react'

/**
 * Perf — a small frame-rate readout for diagnosing smoothness on a real
 * machine. Hidden unless the address ends in ?fps (for example
 * localhost:3000/?fps). Shows frames per second and the slowest frame in the
 * last half second.
 */
export const perfOn = new URLSearchParams(window.location.search).has('fps')

export default function Perf() {
  const ref = useRef(null)

  useEffect(() => {
    let raf = 0
    let frames = 0
    let worst = 0
    let last = performance.now()
    let mark = last
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      const gap = now - last
      last = now
      frames += 1
      if (gap > worst) worst = gap
      if (now - mark < 500) return
      if (ref.current) ref.current.textContent = `${Math.round((frames * 1000) / (now - mark))} fps   slowest frame ${Math.round(worst)} ms`
      frames = 0
      worst = 0
      mark = now
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return <pre className="perf" ref={ref} aria-hidden="true" />
}
