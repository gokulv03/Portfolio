import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { opened } from '../lib/opened.js'

/**
 * LoveScene — one scroll-played 3D scene on the personal page (see
 * src/three/loves.js). The chapter hands in progress through the ref.
 * three.js loads on demand; without WebGL the slot stays empty.
 */
const LoveScene = forwardRef(function LoveScene({ kind, colors, label, className = '', onMarkers }, ref) {
  const canvasRef = useRef(null)
  const sceneRef = useRef(null)
  const progressRef = useRef(0)
  const markersRef = useRef(onMarkers)
  markersRef.current = onMarkers
  const [state, setState] = useState('loading')

  useImperativeHandle(ref, () => ({
    setProgress(p) {
      progressRef.current = p
      sceneRef.current?.setProgress(p)
    },
  }), [])

  useEffect(() => {
    let cancelled = false
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    opened.then(() => import('../three/loves.js'))
      .then(({ createLoveScene }) => {
        if (cancelled || !canvasRef.current) return
        const s = createLoveScene(canvasRef.current, {
          kind, colors, reduce,
          onMarkers: (pts) => markersRef.current?.(pts),
        })
        s.setProgress(progressRef.current)
        sceneRef.current = s
        setState('ready')
      })
      .catch(() => { if (!cancelled) setState('failed') })
    return () => {
      cancelled = true
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [kind])

  if (state === 'failed') return null
  return (
    <canvas
      ref={canvasRef}
      className={`love-scene${state === 'ready' ? ' is-on' : ''} ${className}`}
      role="img"
      aria-label={label}
    />
  )
})

export default LoveScene
