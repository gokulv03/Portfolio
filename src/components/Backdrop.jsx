import { useEffect, useRef, useState } from 'react'

/**
 * Backdrop — the surface the work page sits on: polished obsidian, drawn by a
 * shader (src/lib/obsidian.js): conchoidal ripples, soft studio reflections
 * that bend along them, a faint crimson sheen, and a light that follows the
 * mouse. Until the shader is up, or if WebGL is unavailable, a plain dark
 * gradient stands in.
 *
 * Fixed behind everything; the 3D board draws over it during the opening dive.
 */
export default function Backdrop() {
  const canvasRef = useRef(null)
  const [on, setOn] = useState(false)

  useEffect(() => {
    let glass = null, cancelled = false
    import('../lib/obsidian.js')
      .then(({ createObsidian }) => {
        if (cancelled || !canvasRef.current) return
        glass = createObsidian(canvasRef.current)
        if (glass) requestAnimationFrame(() => setOn(true))
      })
      .catch(() => {})
    return () => { cancelled = true; glass?.dispose() }
  }, [])

  return (
    <div className={`backdrop${on ? ' is-on' : ''}`} aria-hidden="true">
      <canvas ref={canvasRef} className="backdrop-glass" />
    </div>
  )
}
