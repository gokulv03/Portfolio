import Backdrop  from './Backdrop.jsx'
import Hero      from './Hero.jsx'
import Marquee   from './Marquee.jsx'
import About     from './About.jsx'
import Projects  from './Projects.jsx'
import Education from './Education.jsx'
import Contact   from './Contact.jsx'

/** Work — the main page (/). */
export default function Work({ ready, onStory }) {
  return (
    <>
      {/* the surface the page sits on: a dark studio backdrop */}
      <Backdrop />
      <main id="content">
        <Hero ready={ready} />
        <Marquee />
        <About />
        <Projects onStory={onStory} />
        <Education />
        <Contact />
      </main>
    </>
  )
}
