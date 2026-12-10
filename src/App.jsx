import { useCallback, useEffect, useRef, useState } from 'react'
import ScrollTrigger     from 'gsap/ScrollTrigger'
import { useLenis }       from './hooks/useLenis'
import { PAGES, pageAt }  from './pages.js'
import { markOpened }     from './lib/opened.js'
import Preloader         from './components/Preloader.jsx'
import ScrollProgress    from './components/ScrollProgress.jsx'
import Header            from './components/Header.jsx'
import Perf, { perfOn }  from './components/Perf.jsx'

/* A few pages, no router (see pages.js). Each is its own download: the first
   one while the preloader plays, the others once the visitor has settled in. */
const LOADERS = {
  home:     () => import('./components/Work.jsx'),
  personal: () => import('./components/Personal.jsx'),
  buck:     () => import('./components/BuckStory.jsx'),
  rail:     () => import('./components/RailStory.jsx'),
  v2v:      () => import('./components/V2VStory.jsx'),
  iot:      () => import('./components/IotStory.jsx'),
}
const loading = {}
const load = (name) => (loading[name] ??= LOADERS[name]()
  .then((m) => ({ name, Page: m.default }))
  .catch((err) => { delete loading[name]; throw err }))

const first = load(pageAt(window.location.pathname))
const firstSettled = first.catch(() => {})

export default function App() {
  const [ready, setReady] = useState(false)
  const onBootDone = useCallback(() => { setReady(true); markOpened() }, [])

  const [view, setView] = useState(null) // { name, Page } once it has arrived
  const [failed, setFailed] = useState(false)
  const [veil, setVeil] = useState(false) // black fade between two pages
  const name = view?.name ?? pageAt(window.location.pathname)
  const nameRef = useRef(name)
  nameRef.current = name
  const homeAt = useRef(null) // where the work page was left, to come back to
  const moved = useRef(false) // has the visitor changed page yet

  useLenis()

  useEffect(() => { first.then(setView).catch(() => setFailed(true)) }, [])

  // hold the page still during the boot, then release it and re-measure
  useEffect(() => {
    document.documentElement.classList.toggle('is-booting', !ready)
    if (!ready) { window.__lenis?.stop(); return }
    window.__lenis?.start()
    ScrollTrigger.refresh()
    // the other pages are small: fetch them while nothing else is going on
    if (navigator.connection?.saveData) return
    const id = setTimeout(() => Object.keys(PAGES).forEach((k) => load(k).catch(() => {})), 4000)
    return () => clearTimeout(id)
  }, [ready])

  // going from one page to the other: fade to black, swap, fade back in
  const navigate = useCallback((to) => {
    if (to === nameRef.current) return
    if (to === 'personal') homeAt.current = null
    else if (nameRef.current === 'home') homeAt.current = window.scrollY
    moved.current = true
    document.documentElement.classList.add('has-moved')
    setVeil(true)
    window.__lenis?.stop()
    Promise.all([load(to), new Promise((r) => setTimeout(r, 240))])
      .then(([next]) => {
        window.history.pushState({}, '', PAGES[to].path)
        setView(next)
      })
      // the files may have moved since this tab was opened: ask for it afresh
      .catch(() => window.location.assign(PAGES[to].path))
  }, [])

  // browser back / forward
  useEffect(() => {
    const onPop = () => {
      const to = pageAt(window.location.pathname)
      if (to === nameRef.current) return
      moved.current = true
      load(to)
        .then((next) => { if (pageAt(window.location.pathname) === to) setView(next) })
        .catch(() => window.location.reload())
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // a page has just been swapped in: start it from the top and re-measure
  useEffect(() => {
    if (!view) return
    document.documentElement.classList.toggle('is-personal', view.name === 'personal')
    document.documentElement.classList.toggle('is-story', 'next' in PAGES[view.name])
    document.title = PAGES[view.name].title
    window.scrollTo(0, 0)
    window.__lenis?.scrollTo(0, { immediate: true, force: true })
    // keyboard and screen reader visitors start at the top of the new page too
    if (moved.current) focusMain()
    const id = setTimeout(() => {
      ScrollTrigger.refresh()
      // back from a project's story: return to the project list
      if (view.name === 'home' && homeAt.current != null) {
        window.__lenis?.scrollTo(homeAt.current, { immediate: true, force: true })
        homeAt.current = null
      }
      if (!document.documentElement.classList.contains('is-booting')) window.__lenis?.start()
      setVeil(false)
    }, 40)
    return () => clearTimeout(id)
  }, [view])

  const page = view && {
    home: { onStory: navigate },
    personal: { onHome: () => navigate('home') },
  }[view.name]

  return (
    <>
      <a className="skip" href="#content" onClick={(e) => { e.preventDefault(); focusMain() }}>Skip to the content</a>
      <Preloader onDone={onBootDone} until={firstSettled} />
      <ScrollProgress />
      <Header page={name} loaded={!!view} onNavigate={navigate} />

      {view && (
        <view.Page
          key={view.name}
          ready={ready}
          {...(page || { onBack: () => navigate('home'), onNext: () => navigate(PAGES[view.name].next) })}
        />
      )}
      {failed && (
        <main id="content" className="lost">
          <p>This page did not load. <a href={window.location.pathname}>Try again</a></p>
        </main>
      )}

      <div className={`veil${veil ? ' is-on' : ''}`} aria-hidden="true" />
      {perfOn && <Perf />}
    </>
  )
}

function focusMain() {
  const main = document.querySelector('main')
  if (!main) return
  main.tabIndex = -1
  main.focus({ preventScroll: true })
}
