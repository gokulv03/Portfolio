import { useCallback, useEffect, useRef, useState } from 'react'
import { MotionConfig }  from 'framer-motion'
import ScrollTrigger     from 'gsap/ScrollTrigger'
import { useLenis }       from './hooks/useLenis'
import Preloader         from './components/Preloader.jsx'
import Backdrop          from './components/Backdrop.jsx'
import ScrollProgress    from './components/ScrollProgress.jsx'
import Header            from './components/Header.jsx'
import Hero              from './components/Hero.jsx'
import Marquee           from './components/Marquee.jsx'
import About             from './components/About.jsx'
import Projects          from './components/Projects.jsx'
import Education         from './components/Education.jsx'
import Contact           from './components/Contact.jsx'
import Personal          from './components/Personal.jsx'
import BuckStory         from './components/BuckStory.jsx'
import RailStory         from './components/RailStory.jsx'
import V2VStory          from './components/V2VStory.jsx'
import IotStory          from './components/IotStory.jsx'
import Perf, { perfOn }  from './components/Perf.jsx'

/* A few pages, no router: the work (/), the personal page (/personal) and
   the project stories (/work/…). */
const PATHS = { home: '/', personal: '/personal', buck: '/work/buck-converter', rail: '/work/rail-launcher', v2v: '/work/v2v-light', iot: '/work/car-monitor' }
const STORIES = { buck: [BuckStory, 'rail'], rail: [RailStory, 'v2v'], v2v: [V2VStory, 'iot'], iot: [IotStory, 'buck'] } // and the one each leads on to
const TITLES = {
  home: 'Gokul Vemulapalli · Electrical Engineer',
  personal: 'Gokul Vemulapalli · Personal',
  buck: 'One circuit, drawn twice · Gokul Vemulapalli',
  rail: 'Fire only when told · Gokul Vemulapalli',
  v2v: 'Say it with light · Gokul Vemulapalli',
  iot: 'Give a car nerves · Gokul Vemulapalli',
}
const pageFromUrl = () => {
  const path = window.location.pathname.replace(/\/+$/, '')
  return Object.keys(PATHS).find((k) => k !== 'home' && PATHS[k] === path) || 'home'
}

export default function App() {
  const [ready, setReady] = useState(false)
  const onBootDone = useCallback(() => setReady(true), [])

  const [page, setPage] = useState(pageFromUrl)
  const [veil, setVeil] = useState(false) // black fade between the two pages
  const pageRef = useRef(page)
  pageRef.current = page
  const homeAt = useRef(null) // where the work page was left, to come back to

  useLenis()

  // hold the page still during the boot, then release it and re-measure
  useEffect(() => {
    document.documentElement.classList.toggle('is-booting', !ready)
    if (ready) {
      window.__lenis?.start()
      ScrollTrigger.refresh()
    } else {
      window.__lenis?.stop()
    }
  }, [ready])

  // going from one page to the other: fade to black, swap, fade back in
  const navigate = useCallback((to) => {
    if (to === pageRef.current) return
    if (to === 'personal') homeAt.current = null
    else if (pageRef.current === 'home') homeAt.current = window.scrollY
    setVeil(true)
    window.__lenis?.stop()
    setTimeout(() => {
      window.history.pushState({}, '', PATHS[to])
      setPage(to)
    }, 280)
  }, [])

  // browser back / forward
  useEffect(() => {
    const onPop = () => setPage(pageFromUrl())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // a page has just been swapped in: start it from the top and re-measure
  useEffect(() => {
    document.documentElement.classList.toggle('is-personal', page === 'personal')
    document.documentElement.classList.toggle('is-story', page in STORIES)
    document.title = TITLES[page]
    window.scrollTo(0, 0)
    window.__lenis?.scrollTo(0, { immediate: true, force: true })
    const id = setTimeout(() => {
      ScrollTrigger.refresh()
      // back from a project's story: return to the project list
      if (page === 'home' && homeAt.current != null) {
        window.__lenis?.scrollTo(homeAt.current, { immediate: true, force: true })
        homeAt.current = null
      }
      if (!document.documentElement.classList.contains('is-booting')) window.__lenis?.start()
      setVeil(false)
    }, 90)
    return () => clearTimeout(id)
  }, [page])

  const [Story, nextStory] = STORIES[page] || []

  return (
    <MotionConfig reducedMotion="user">
      <Preloader onDone={onBootDone} />
      <ScrollProgress />
      <Header page={page} onNavigate={navigate} />

      {page === 'personal' ? (
        <Personal ready={ready} onHome={() => navigate('home')} />
      ) : Story ? (
        <Story key={page} ready={ready} onBack={() => navigate('home')} onNext={() => navigate(nextStory)} />
      ) : (
        <>
          {/* the surface the page sits on: a dark studio backdrop */}
          <Backdrop />
          <main>
            <Hero ready={ready} />
            <Marquee />
            <About />
            <Projects onStory={navigate} />
            <Education />
            <Contact />
          </main>
        </>
      )}

      <div className={`veil${veil ? ' is-on' : ''}`} aria-hidden="true" />
      {perfOn && <Perf />}
    </MotionConfig>
  )
}
