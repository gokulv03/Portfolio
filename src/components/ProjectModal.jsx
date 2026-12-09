import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import Miniature from './Miniature.jsx'
import SigLine from './SigLine.jsx'

/**
 * ProjectModal — a project's case study: the title and its headline figure
 * beside a large, draggable 3D model, then the facts as a spec sheet, the
 * overview, and the highlights as numbered steps.
 *
 * It switches on like a screen (a line that opens into the panel), then the
 * content settles in. Focus moves into the dialog, Tab stays inside it, and
 * focus returns to where it was on close.
 */
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
const CLOSED = 'inset(49.6% 0% 49.6% 0%)'
const OPEN = 'inset(0% 0% 0% 0%)'

const settle = (delay) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] },
})

export default function ProjectModal({ project, onClose }) {
  const panelRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const before = document.activeElement
    const panel = panelRef.current
    window.__lenis?.stop()
    panel?.querySelector('.pm-close')?.focus({ preventScroll: true })

    const onKey = (e) => {
      if (e.key === 'Escape') { closeRef.current(); return }
      if (e.key !== 'Tab' || !panel) return
      const items = panel.querySelectorAll(FOCUSABLE)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const at = document.activeElement
      if (!panel.contains(at)) { e.preventDefault(); first.focus() }
      else if (e.shiftKey && at === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.__lenis?.start()
      window.removeEventListener('keydown', onKey)
      before?.focus?.({ preventScroll: true })
    }
  }, [])

  const p = project
  // the headline figure, set large: the leading number of the outcome,
  // with the rest of the line (e.g. 'noise, simulated') as its caption
  const m = String(p.metric || '').match(/^([−\-<>~]?[\d.,]+\+?\s?(?:%|dB|ms|kHz|MHz|V|A)?)\s*(.*)$/)
  const figure = m ? { num: m[1].trim(), cap: m[2] } : p.metric ? { num: p.metric, cap: '' } : null

  return (
    <motion.div
      className="pm-backdrop"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <motion.article
        className="pm"
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0.6, clipPath: CLOSED }}
        animate={{ opacity: 1, clipPath: OPEN }}
        exit={{ opacity: 0, clipPath: CLOSED }}
        transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={p.title}
      >
        <button className="pm-close" onClick={onClose} aria-label="Close">✕</button>

        <div className="pm-scroll" data-lenis-prevent>
          {/* the opening: who, what, and the one number that matters */}
          <header className="pm-hero">
            <motion.div className="pm-hero-text" {...settle(0.26)}>
              <div className="pm-eyebrow">
                <span className="pm-num">{p.id}</span>
                <span>{p.type}</span>
              </div>
              <h2 className="pm-title">{p.title}</h2>
              <p className="pm-lede">{p.desc}</p>
              {figure && (
                <div className="pm-figure">
                  <span className="pm-figure-num">{figure.num}</span>
                  <span className="pm-figure-cap">
                    <span className="pm-figure-label">{p.metricLabel || 'Outcome'}</span>
                    {figure.cap}
                  </span>
                </div>
              )}
            </motion.div>
            {p.mini && (
              <div className="pm-model">
                <Miniature kind={p.mini} fill={0x0b0b0c} label={`3D model: ${p.title}`} />
                <span className="pm-model-hint">Drag to rotate</span>
              </div>
            )}
          </header>

          <SigLine className="pm-line" />

          {/* the facts, set out like a spec sheet */}
          <motion.dl className="pm-facts" {...settle(0.36)}>
            <div className="pm-fact">
              <dt>Role</dt>
              <dd>{p.role}</dd>
            </div>
            <div className="pm-fact">
              <dt>Context</dt>
              <dd>{p.type}</dd>
            </div>
            <div className="pm-fact pm-fact-wide">
              <dt>Stack</dt>
              <dd className="project-tags">
                {p.tags.map((t) => <span className="project-tag" key={t}>{t}</span>)}
              </dd>
            </div>
          </motion.dl>

          {/* the story, then what was done, numbered */}
          <motion.div className="pm-story" {...settle(0.44)}>
            <section className="pm-section">
              <h3 className="pm-label">Overview</h3>
              <p className="pm-text">{p.overview}</p>
            </section>
            <section className="pm-section">
              <h3 className="pm-label">Highlights</h3>
              <ol className="pm-steps">
                {p.highlights.map((h, i) => (
                  <li key={i}>
                    <span className="pm-step-num">{String(i + 1).padStart(2, '0')}</span>
                    <span>{h}</span>
                  </li>
                ))}
              </ol>
            </section>
            {p.repo && (
              <a className="project-btn pm-repo" href={p.repo} target="_blank" rel="noreferrer">
                View on GitHub <span aria-hidden="true">↗</span>
              </a>
            )}
          </motion.div>
        </div>
      </motion.article>
    </motion.div>
  )
}
