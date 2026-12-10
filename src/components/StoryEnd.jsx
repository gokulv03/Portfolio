/** The way on from a project's story: back to the work, or into the next one. */
export default function StoryEnd({ onBack, onNext, next, href }) {
  const go = (fn) => (e) => { e.preventDefault(); fn() }
  return (
    <nav className="bk-ways" aria-label="More work">
      <a className="bk-back" href="/#projects" onClick={go(onBack)}>
        <span className="hero-cta-arrow" aria-hidden="true">←</span> Back to the work
      </a>
      <a className="bk-next" href={href} onClick={go(onNext)}>
        <small>Next project</small>
        <span>{next} <i className="hero-cta-arrow" aria-hidden="true">→</i></span>
      </a>
    </nav>
  )
}
