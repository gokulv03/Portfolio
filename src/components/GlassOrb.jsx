import { useEffect, useRef, useState } from 'react'
import { opened } from '../lib/opened.js'
import Orb from './Orb.jsx'

/**
 * GlassOrb — the orb as a rendered object (src/lib/glassOrb.js): an obsidian
 * sphere with a crimson rim, the signal glowing inside the glass, a corona
 * and an orbiting point. Fills its container like Orb does; its canvas is
 * larger than the container so the corona and orbit have room.
 *
 * `light` (a ref holding { angle, near }) aims the light at the pointer;
 * `probe` makes the signal swell under it. If WebGL is unavailable the CSS
 * orb stands in.
 */
export default function GlassOrb({ light, probe, className = '' }) {
  const canvasRef = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let orb = null, cancelled = false
    opened.then(() => import('../lib/glassOrb.js'))
      .then(({ createGlassOrb }) => {
        if (cancelled || !canvasRef.current) return
        orb = createGlassOrb(canvasRef.current, { light, probe })
        if (!orb) setFailed(true)
      })
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true; orb?.dispose() }
  }, [light, probe])

  if (failed) return <Orb probe={probe} className={className} />

  return (
    <div className={`glass-orb ${className}`}>
      <canvas ref={canvasRef} className="glass-orb-canvas" aria-hidden="true" />
    </div>
  )
}
