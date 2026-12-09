import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
import HeroScene from './HeroScene.jsx'
import Orb from './Orb.jsx'
import Decode from './Decode.jsx'

gsap.registerPlugin(ScrollTrigger)

const NAME = ['Gokul', 'Vemulapalli']

const nurembergTime = () =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }).format(new Date())

export default function Hero({ ready }) {
  const [time, setTime] = useState(nurembergTime)
  useEffect(() => {
    const id = setInterval(() => setTime(nurembergTime()), 20000)
    return () => clearInterval(id)
  }, [])
  const heroRef = useRef(null)
  const contentRef = useRef(null)
  const orbRef = useRef(null)
  const titleRef = useRef(null)

  // Shared with the WebGL scene (HeroScene), read every frame: no re-renders.
  //   view    grow (intro), field (intro), dive (scroll)
  //   light   where the orb's light points, how near the pointer is, horizon
  //   probe   where across the orb the signal swells
  //   pointer the mouse in client px plus how fast it moves, or null
  const view = useRef({ grow: 0, field: 0, dive: 0 })
  const probe = useRef({ x: 0.5, near: 0 })
  const light = useRef({ angle: Math.atan2(-1, -1.3), near: 0, horizon: 1 })
  const pointer = useRef(null)
  const [sceneFailed, setSceneFailed] = useState(false)
  const onSceneFail = useCallback(() => setSceneFailed(true), [])

  // the intro: the orb grows out of the point the boot ends on, then its
  // field spreads outward across the page
  useEffect(() => {
    if (!ready) return
    const v = view.current
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      v.grow = 1; v.field = 1
      return
    }
    const tw = [
      gsap.to(v, { grow: 1, duration: 1.9, ease: 'expo.out' }),
      gsap.to(v, { field: 1, duration: 2.8, delay: 0.55, ease: 'power2.out' }),
    ]
    return () => tw.forEach((t) => t.kill())
  }, [ready])

  // Scroll scene. Wide screens: one continuous shot. The name flies past the
  // camera, the orb climbs out of its horizon and the camera pushes into the
  // signal, through the glass and over a landscape of waveforms, which
  // flattens into a single line before the page moves on (heroScene.js).
  // Narrow screens: a light lift.
  useEffect(() => {
    const hero = heroRef.current
    const content = contentRef.current
    const mm = gsap.matchMedia()

    mm.add('(min-width: 881px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: hero, start: 'top top', end: '+=240%',
          pin: true, scrub: 0.8, invalidateOnRefresh: true,
        },
      })
        // the name is nearer the camera than the orb, so it rushes past first
        .fromTo(content,
          { scale: 1, autoAlpha: 1, filter: 'blur(0px)' },
          { scale: 1.9, autoAlpha: 0, filter: 'blur(10px)', duration: 0.17, ease: 'power2.in', immediateRender: false }, 0)
        .fromTo(hero.querySelector('.hero-frame'), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.08, immediateRender: false }, 0)
        .fromTo(light.current, { horizon: 1 }, { horizon: 0, duration: 0.12, immediateRender: false }, 0)
        .fromTo(view.current, { dive: 0 }, { dive: 1, duration: 1, immediateRender: false }, 0)
    })

    mm.add('(max-width: 880px) and (prefers-reduced-motion: no-preference)', () => {
      const st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: 1.4 }
      gsap.to(content, { y: '-6%', opacity: 0.3, ease: 'none', scrollTrigger: st })
      gsap.to(hero.querySelector('.hero-scene'), { opacity: 0.25, ease: 'none', scrollTrigger: st })
    })

    return () => mm.revert()
  }, [])


  // The orb answers the pointer: its light turns to face the cursor and
  // brightens as it nears, and the signal swells under it. With no mouse
  // nearby the light drifts slowly round on its own.
  //
  // The orb also lights the name: every letter picks up a crimson edge on the
  // side that faces the orb, as bright as the part of the rim it faces, and
  // casts a soft shadow away from it (CSS variables on each letter).
  useEffect(() => {
    const hero = heroRef.current
    const orb = orbRef.current
    const title = titleRef.current
    if (!hero || !orb || !title) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let angle = light.current.angle, near = 0, x = 0.5, raf = 0, last = performance.now(), visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(hero)
    const state = { x: 0, y: 0, ripple: 0 }
    let px = null, py = 0, pt = 0, speed = 0
    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return
      const now = performance.now()
      if (px !== null && now > pt) {
        const v = Math.hypot(e.clientX - px, e.clientY - py) / ((now - pt) / 1000)
        speed = Math.max(speed, Math.min(v / 2600, 1))
      }
      px = e.clientX; py = e.clientY; pt = now
      state.x = e.clientX; state.y = e.clientY
      pointer.current = state
    }
    const onLeave = () => { pointer.current = null; px = null }
    const chars = [...title.querySelectorAll('.ht-char')]
    let offsets = [], frames = 0, lit = false
    const prev = chars.map(() => ({ lx: 9, ly: 9, li: -1 }))
    hero.addEventListener('pointermove', onMove)
    hero.addEventListener('pointerleave', onLeave)
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      if (!visible) return
      const r = orb.getBoundingClientRect()
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2, rad = r.width / 2
      let target = angle + dt * ((Math.PI * 2) / 52), nearT = 0, xT = x
      const p = pointer.current
      if (p && rad > 0) {
        const dx = p.x - cx, dy = p.y - cy
        target = Math.atan2(dy, dx)
        nearT = Math.min(1, Math.max(0, 1.5 - Math.hypot(dx, dy) / rad))
        xT = Math.min(1, Math.max(0, (p.x - r.left) / r.width))
      }
      // turn by the shortest way round
      let d = target - angle
      d = Math.atan2(Math.sin(d), Math.cos(d))
      angle += d * (1 - Math.exp(-dt * (p ? 4 : 1)))
      near += (nearT - near) * (1 - Math.exp(-dt * 3))
      x += (xT - x) * (1 - Math.exp(-dt * 5))
      probe.current.near = near
      probe.current.x = x
      light.current.angle = angle
      light.current.near = near
      // pointer speed decays into the field's ripple
      speed *= Math.exp(-dt * 2.5)
      state.ripple += (speed - state.ripple) * (1 - Math.exp(-dt * 6))

      // light the name; letter positions are re-measured every so often
      if (frames++ % 20 === 0) {
        offsets = chars.map((ch) => {
          const b = ch.getBoundingClientRect()
          return [b.left + b.width / 2 - cx, b.top + b.height / 2 - cy]
        })
      }
      const lcos = Math.cos(angle), lsin = Math.sin(angle)
      chars.forEach((ch, i) => {
        const o = offsets[i]
        if (!o) return
        const dist = Math.hypot(o[0], o[1]) || 1
        const vx = o[0] / dist, vy = o[1] / dist // orb -> letter
        const facing = Math.pow(Math.max((vx * lcos + vy * lsin) * 0.5 + 0.5, 0), 3)
        const fall = 1 / (1 + Math.pow(Math.max(dist - rad, 0) / (rad * 1.1), 2))
        const li = Math.min(1, (0.07 + 0.93 * facing) * fall * (1 + 0.8 * near) * 1.5)
        const q = prev[i]
        if (Math.abs(q.li - li) < 0.008 && Math.abs(q.lx + vx) < 0.01 && Math.abs(q.ly + vy) < 0.01) return
        q.li = li; q.lx = -vx; q.ly = -vy
        ch.style.setProperty('--lx', (-vx).toFixed(3))
        ch.style.setProperty('--ly', (-vy).toFixed(3))
        ch.style.setProperty('--li', li.toFixed(3))
        ch.style.setProperty('--la', `${((Math.atan2(vx, -vy) * 180) / Math.PI).toFixed(1)}deg`)
      })
      if (!lit) { lit = true; title.classList.add('is-lit') }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      hero.removeEventListener('pointermove', onMove)
      hero.removeEventListener('pointerleave', onLeave)
      title.classList.remove('is-lit')
    }
  }, [])

  // The name: crisp solid lettering (the browser draws it, so it stays sharp
  // at any zoom), with one thin glint of light that sweeps across it after the
  // letters rise in, and again on hover. Each letter shows its own slice of
  // one shared highlight, so the glint travels continuously across the word.
  useEffect(() => {
    if (!ready) return
    const title = titleRef.current
    if (!title) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let tween = null, sweeping = false

    const measure = () => {
      const w = title.offsetWidth
      if (!w) return
      title.style.setProperty('--ww', `${w}px`)
      title.querySelectorAll('.ht-char').forEach((ch) => {
        let x = 0
        for (let n = ch; n && n !== title; n = n.offsetParent) x += n.offsetLeft
        ch.style.setProperty('--ox', `${x}px`)
      })
    }
    const sweep = () => {
      if (sweeping) return
      sweeping = true
      measure()
      const w = title.offsetWidth
      const state = { x: -1.8 * w }
      tween = gsap.to(state, {
        x: -0.2 * w, duration: 1.15, ease: 'power2.inOut',
        onUpdate: () => title.style.setProperty('--glint', `${state.x.toFixed(1)}px`),
        onComplete: () => { sweeping = false },
      })
    }

    const id = setTimeout(() => {
      measure()
      title.classList.add('has-glint')
      sweep()
    }, 1500)
    const ro = new ResizeObserver(measure)
    ro.observe(title)
    title.addEventListener('pointerenter', sweep)
    return () => {
      clearTimeout(id)
      tween?.kill()
      ro.disconnect()
      title.removeEventListener('pointerenter', sweep)
      title.classList.remove('has-glint')
    }
  }, [ready])

  const hidden = { opacity: 0, y: 16 }
  const fade = (d) => ({
    initial: hidden,
    animate: ready ? { opacity: 1, y: 0 } : hidden,
    transition: { duration: 0.7, delay: d, ease: [0.16, 1, 0.3, 1] },
  })

  const scrollTo = (id) => (e) => {
    e.preventDefault()
    window.__lenis?.scrollTo(id, { offset: -40, duration: 1.3 })
  }

  let charIndex = 0

  return (
    <section className={`hero${ready ? ' is-ready' : ''}`} id="hero" ref={heroRef}>
      {/* the orb, its field and the fly-through, drawn in one canvas */}
      {!sceneFailed && (
        <HeroScene anchor={orbRef} view={view} light={light} probe={probe} pointer={pointer} onFail={onSceneFail} />
      )}
      {/* lays out the orb (the scene reads its position and size); holds the
          CSS orb when WebGL is unavailable */}
      <div className="orb-stage" ref={orbRef} aria-hidden="true">
        {sceneFailed && (
          <motion.div
            className="orb-grow"
            initial={{ opacity: 0, scale: 0.02 }}
            animate={ready ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.02 }}
            transition={{ scale: { duration: 1.8, ease: [0.16, 1, 0.3, 1] }, opacity: { duration: 0.3 } }}
          >
            <Orb probe={probe} />
          </motion.div>
        )}
      </div>

      <div className="hero-content" ref={contentRef}>
        <h1 className="hero-title" aria-label={NAME.join(' ')} ref={titleRef}>
          {NAME.map((word) => [
            <span className="ht-word" key={word} aria-hidden="true">
              {word.split('').map((ch, i) => (
                <span className="ht-char" key={i} style={{ '--i': charIndex++ }}>{ch}</span>
              ))}
            </span>,
            ' ',
          ])}
        </h1>

      </div>

      {/* framing details, as on an instrument face or an editorial page */}
      <div className="hero-frame">
        <motion.div className="hero-corner hero-corner-tr" {...fade(0.9)}>
          <span className="hero-corner-role"><Decode text="Electrical engineer" active={ready} /></span>
          <span className="hero-corner-dim">Nürnberg, DE · {time} local</span>
        </motion.div>
        <motion.div className="hero-corner hero-corner-br" {...fade(1.05)}>
          <i className="status-dot" aria-hidden="true" />
          <span>Open to working student roles</span>
        </motion.div>
        <motion.div className="hero-actions" {...fade(0.75)}>
          <a className="btn-solid" href="#contact" onClick={scrollTo('#contact')}>
            Get in touch
          </a>
          <a className="hero-link" href="#projects" onClick={scrollTo('#projects')}>
            View work <span aria-hidden="true">↓</span>
          </a>
        </motion.div>
        <motion.a className="hero-corner hero-corner-bc" href="#about" onClick={scrollTo('#about')} {...fade(1.2)}>
          <span>Scroll</span>
          <span className="scroll-cue" aria-hidden="true"><i /></span>
        </motion.a>
      </div>
    </section>
  )
}
