import SignalOrb from './SignalOrb.jsx'

/**
 * Orb — the site's signature object: a dark sphere lit along one edge by a
 * crimson rim, with the live signal running across its face. It fills its
 * container, so the parent sets its size and position.
 *
 * `probe` (a ref holding { x, near }) lets the signal react to the pointer;
 * `rimRef` lets the parent aim the rim light (otherwise it drifts slowly round).
 */
export default function Orb({ probe, rimRef, className = '' }) {
  return (
    <div className={`orb ${className}`}>
      <SignalOrb probe={probe} />
      <i className="orb-rim" ref={rimRef} />
    </div>
  )
}
