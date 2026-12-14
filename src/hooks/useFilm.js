import { useEffect, useRef, useState } from 'react'
import ScrollTrigger from 'gsap/ScrollTrigger'

/**
 * useFilm — runs a project story's film (see src/three/film.js). Give the refs
 * to the film section, its canvas and its label layer:
 *
 *   load    () => import of the scene module (exports createScene)
 *   cues    { name: [from, to] }: when each `[data-cue]` block of words shows
 *   labels  [[point, text, from, to], …], in the order they are rendered
 *   play    (p, film, value) => …: anything else the story moves with scroll
 *   value   anything the visitor sets; handed to the scene and to `play`
 *   marks   { point: selector }: other elements that ride on scene points
 *
 * Returns true once the picture is up. Without WebGL the words stand alone.
 */
export function useFilm({ load, cues, labels, play, value, marks = {} }) {
  const filmRef = useRef(null)
  const canvasRef = useRef(null)
  const labelsRef = useRef(null)
  const sceneRef = useRef(null)
  const progressRef = useRef(0)
  const stepRef = useRef(null)
  const valueRef = useRef(value)
  valueRef.current = value
  const [on, setOn] = useState(false)

  useEffect(() => {
    let cancelled = false
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    load().then(({ createScene }) => {
      if (cancelled || !canvasRef.current) return
      const tags = [...labelsRef.current.children]
      const riders = Object.entries(marks).map(([key, sel]) => [key, filmRef.current.querySelector(sel)])
      sceneRef.current = createScene(canvasRef.current, {
        reduce,
        onFrame(at) {
          // measure first, then move: the browser lays out once a frame
          const widths = riders.map(([, el]) => el.offsetWidth)
          if (!canvasRef.current) return
          const room = riders.length ? canvasRef.current.clientWidth : 0
          labels.forEach(([key], i) => {
            const [x, y] = at[key]
            tags[i].style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
          })
          riders.forEach(([key, el], i) => {
            // centred on its point, but never off the side of the screen
            const half = widths[i] / 2 + 20
            const x = Math.max(half, Math.min(room - half, at[key][0]))
            el.style.transform = `translate3d(${x.toFixed(1)}px, ${at[key][1].toFixed(1)}px, 0)`
          })
        },
      })
      if (valueRef.current !== undefined) sceneRef.current.set(valueRef.current)
      sceneRef.current.setProgress(progressRef.current)
      setOn(true)
      // the work page holds its picture of this story until now (Projects.jsx)
      requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new Event('film:ready'))))
    }).catch(() => {})
    return () => {
      cancelled = true
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    const film = filmRef.current
    const beats = [...film.querySelectorAll('[data-cue]')]
    const tags = [...labelsRef.current.children]
    const step = (p) => {
      progressRef.current = p
      sceneRef.current?.setProgress(p)
      beats.forEach((el) => {
        const [a, b] = cues[el.dataset.cue]
        // in over the first stretch, out over the last; the title starts shown
        const inn = a === 0 ? 1 : Math.min(Math.max((p - a + 0.022) / 0.022, 0), 1)
        const out = Math.min(Math.max((b + 0.018 - p) / 0.018, 0), 1)
        el.style.opacity = Math.min(inn, out).toFixed(3)
        el.style.transform = `translate3d(0, ${((1 - inn) * 26 - (1 - out) * 26).toFixed(1)}px, 0)`
      })
      labels.forEach(([, , a, b], i) => tags[i].classList.toggle('is-on', p >= a && p <= b))
      play?.(p, film, valueRef.current)
    }
    stepRef.current = step
    const st = ScrollTrigger.create({
      trigger: film, start: 'top top', end: 'bottom bottom',
      onUpdate: (self) => step(self.progress),
      onRefresh: (self) => step(self.progress),
    })
    step(0)
    return () => st.kill()
  }, [])

  useEffect(() => {
    if (value === undefined) return
    sceneRef.current?.set(value)
    stepRef.current?.(progressRef.current)
  }, [value])

  return { filmRef, canvasRef, labelsRef, on }
}
