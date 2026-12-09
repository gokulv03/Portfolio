/**
 * The personal page's volleyball rally, as data the 3D scene and the page's
 * scoreboards both read, so they always agree. Each plays over scroll
 * progress p (0..1).
 */

/* ── Volleyball: one rally, from their serve to our spike ──
   Court in model units: x along its length (our side x < 0), z across,
   y up. Each touch is the start of a flight to the next point. */
export const RALLY = [
  { label: 'Serve', from: [2.15, 0.32, 0.55], to: [-1.45, 0.16, -0.3], peak: 0.75, start: 0.04, end: 0.3 },
  { label: 'Pass', from: [-1.45, 0.16, -0.3], to: [-0.28, 0.62, 0.22], peak: 0.95, start: 0.3, end: 0.47 },
  { label: 'Set', from: [-0.28, 0.62, 0.22], to: [-0.32, 0.86, -0.78], peak: 1.25, start: 0.47, end: 0.62 },
  { label: 'Spike', from: [-0.32, 0.86, -0.78], to: [1.25, 0.03, 0.42], peak: 0, start: 0.62, end: 0.7 },
]
export const POINT_AT = 0.7

// the touch being played (index into RALLY, -1 before the serve, RALLY.length
// once the ball is down) and how far through its flight the ball is
export const rallyAt = (p) => {
  if (p < RALLY[0].start) return { i: -1, u: 0 }
  for (let i = 0; i < RALLY.length; i++) {
    const r = RALLY[i]
    if (p < r.end) return { i, u: (p - r.start) / (r.end - r.start) }
  }
  return { i: RALLY.length, u: 1 }
}
