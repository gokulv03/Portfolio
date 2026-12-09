import { useEffect, useRef } from 'react'

/**
 * HeroScene — mounts the first page's WebGL scene (src/lib/heroScene.js):
 * the orb, its field lines and the scroll fly-through, in one canvas that
 * covers the hero. Calls `onFail` if WebGL is unavailable so the hero can
 * show the CSS orb instead.
 */
export default function HeroScene({ anchor, view, light, probe, pointer, onFail }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    let scene = null, cancelled = false
    import('../lib/heroScene.js')
      .then(({ createHeroScene }) => {
        if (cancelled || !canvasRef.current || !anchor.current) return
        scene = createHeroScene(canvasRef.current, { anchor: anchor.current, view, light, probe, pointer })
        if (!scene) onFail?.()
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) onFail?.()
      })
    return () => { cancelled = true; scene?.dispose() }
  }, [anchor, view, light, probe, pointer, onFail])

  return <canvas ref={canvasRef} className="hero-scene" aria-hidden="true" />
}
