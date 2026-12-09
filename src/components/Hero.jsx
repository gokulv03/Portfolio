import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import gsap from 'gsap'
import ScrollTrigger from 'gsap/ScrollTrigger'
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

  // pointer position drives a sprung 3D tilt on the orb (no React re-renders)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 110, damping: 18, mass: 0.6 })
  const sy = useSpring(my, { stiffness: 110, damping: 18, mass: 0.6 })
  const rotateY = useTransform(sx, [-0.5, 0.5], [-7, 7])
  const rotateX = useTransform(sy, [-0.5, 0.5], [6, -6])

  const onPointerMove = (e) => {
    if (e.pointerType !== 'mouse') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }
  const onPointerLeave = () => { mx.set(0); my.set(0) }

  // Scroll scene. Wide screens: the hero holds while the copy clears, the orb
  // collapses into a single glowing point, and the point stretches into the
  // site's signature line across the screen before the page moves on.
  // Narrow screens: a light lift.
  useEffect(() => {
    const hero = heroRef.current
    const stage = orbRef.current
    const content = contentRef.current
    const mm = gsap.matchMedia()

    mm.add('(min-width: 881px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)', () => {
      // plain wrappers, so the dive never fights the intro's own fades
      const shrink = stage.querySelector('.orb-shrink')
      const dot = stage.querySelector('.orb-dot')
      const line = hero.querySelector('.hero-line')
      gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: hero, start: 'top top', end: '+=120%',
          pin: true, scrub: 0.7, invalidateOnRefresh: true,
        },
      })
        .fromTo(content, { y: 0, autoAlpha: 1 }, { y: 60, autoAlpha: 0, duration: 0.24, ease: 'power1.in', immediateRender: false }, 0)
        .fromTo(hero.querySelector('.hero-frame'), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.16, immediateRender: false }, 0)
        // explicit start values: tweening a filter from 'none' reads as brightness(0)
        .fromTo(shrink, { scale: 1, filter: 'brightness(1)' }, { scale: 0.012, filter: 'brightness(1.9)', duration: 0.4, ease: 'power3.in', immediateRender: false }, 0.06)
        .fromTo(dot, { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.05, ease: 'power2.out', immediateRender: false }, 0.41)
        .to(shrink, { autoAlpha: 0, duration: 0.03 }, 0.45)
        // the point becomes the signature line: it stretches out to both edges
        .fromTo(line, { autoAlpha: 0, scaleX: 0 }, { autoAlpha: 1, scaleX: 1, duration: 0.24, ease: 'power3.out', immediateRender: false }, 0.47)
        .to(dot, { scale: 0.5, autoAlpha: 0, duration: 0.18, ease: 'power2.in' }, 0.52)
        .to(line, { autoAlpha: 0, duration: 0.2, ease: 'power1.in' }, 0.8)
    })

    mm.add('(max-width: 880px) and (prefers-reduced-motion: no-preference)', () => {
      const st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: 1.4 }
      gsap.to(content, { y: '-6%', opacity: 0.3, ease: 'none', scrollTrigger: st })
      gsap.to(stage.querySelector('.orb-shrink'), { scale: 0.86, opacity: 0.2, ease: 'none', scrollTrigger: st })
    })

    return () => mm.revert()
  }, [])


  // The orb answers the pointer: its rim light turns to face the cursor and
  // brightens as it nears, and the signal swells under it. With no mouse
  // nearby the rim drifts slowly round on its own.
  const probe = useRef({ x: 0.5, near: 0 })
  const rimRef = useRef(null)
  const pointer = useRef(null)
  useEffect(() => {
    const hero = heroRef.current
    const rim = rimRef.current
    const orb = orbRef.current
    if (!hero || !rim || !orb) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    rim.classList.add('is-driven')
    const base = Math.atan2(-13, -18) // the rim's lit edge sits upper left
    let angle = 0, near = 0, x = 0.5, raf = 0, last = performance.now(), visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(hero)
    const onMove = (e) => { if (e.pointerType === 'mouse') pointer.current = { x: e.clientX, y: e.clientY } }
    const onLeave = () => { pointer.current = null }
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
        target = Math.atan2(dy, dx) - base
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
      rim.style.rotate = `${angle.toFixed(4)}rad`
      rim.style.filter = `brightness(${(1 + 0.7 * near).toFixed(3)})`
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      hero.removeEventListener('pointermove', onMove)
      hero.removeEventListener('pointerleave', onLeave)
      rim.classList.remove('is-driven')
    }
  }, [])

  // The name: crisp solid lettering (the browser draws it, so it stays sharp
  // at any zoom), with one thin glint of light that sweeps across it after the
  // letters rise in, and again on hover. Each letter shows its own slice of
  // one shared highlight, so the glint travels continuously across the word.
  const titleRef = useRef(null)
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
    <section
      className={`hero${ready ? ' is-ready' : ''}`}
      id="hero"
      ref={heroRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {/* the orb: a dark sphere lit along one edge by a crimson rim, with the
          live signal running across its face */}
      <div className="orb-stage" ref={orbRef} aria-hidden="true">
        <div className="orb-shrink">
          <motion.div className="orb-tilt" style={{ rotateX, rotateY }}>
            {/* grows out of the point the boot ends on (Preloader.jsx) */}
            <motion.div
              className="orb-grow"
              initial={{ opacity: 0, scale: 0.02 }}
              animate={ready ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.02 }}
              transition={{ scale: { duration: 1.8, ease: [0.16, 1, 0.3, 1] }, opacity: { duration: 0.3 } }}
            >
              <Orb probe={probe} rimRef={rimRef} />
            </motion.div>
          </motion.div>
        </div>
        <i className="orb-dot" />
      </div>
      {/* the signature line the orb collapses into (dive only) */}
      <i className="hero-line" aria-hidden="true" />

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

        <motion.p className="hero-lede" {...fade(0.6)}>
          Master&rsquo;s student working on buck converter layout and EMI,
          with a background in STM32 firmware, PLC control logic and signal
          processing.
        </motion.p>

        <motion.div className="hero-actions" {...fade(0.75)}>
          <a className="btn-solid" href="#contact" onClick={scrollTo('#contact')}>
            Get in touch
          </a>
          <a className="btn-line" href="#projects" onClick={scrollTo('#projects')}>
            View work <span aria-hidden="true">↓</span>
          </a>
        </motion.div>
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
        <motion.a className="hero-corner hero-corner-bl" href="#about" onClick={scrollTo('#about')} {...fade(1.2)}>
          <span className="scroll-cue" aria-hidden="true"><i /></span>
          <span>Scroll</span>
        </motion.a>
      </div>
    </section>
  )
}
