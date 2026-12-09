/**
 * The personal page's two sport scenes, as data the 3D scene and the page's
 * scoreboards both read, so they always agree. Each plays over scroll
 * progress p (0..1).
 */

/* ── Cricket: an imagined chase, drawn as a wagon wheel ──
   Angles are degrees from straight down the ground; positive is the off
   side (a right-hander's cover and point), negative the leg side. */
export const TARGET = 37
export const BALLS = 18
export const SHOTS = [
  { a: 58, r: 4 }, { a: -62, r: 1 }, { a: -10, r: 6 }, { a: 96, r: 2 },
  { a: -98, r: 4 }, { a: 14, r: 1 }, { a: 138, r: 4 }, { a: -52, r: 6 },
  { a: 62, r: 4 }, { a: -142, r: 1 }, { a: 66, r: 4 },
]

export const FIELD = [
  { name: 'Long-off', a: 14 }, { name: 'Cover', a: 60 }, { name: 'Point', a: 96 },
  { name: 'Third man', a: 140 }, { name: 'Fine leg', a: -142 }, { name: 'Square leg', a: -98 },
  { name: 'Mid-wicket', a: -55 }, { name: 'Long-on', a: -12 },
]

// which shot is being played, how far through it the ball is (0..1, held
// at 1 once it lands), and the state of the chase
export const chaseAt = (p) => {
  const n = SHOTS.length
  const f = Math.min(Math.max(p, 0), 0.9999) * n * 1.08 - 0.06 * n
  const i = Math.max(-1, Math.min(n - 1, Math.floor(f)))
  const u = i < 0 ? 0 : Math.min(1, (f - i) / 0.72)
  let runs = 0, fours = 0, sixes = 0
  for (let j = 0; j <= i; j++) {
    if (j === i && u < 1) break
    runs += SHOTS[j].r
    if (SHOTS[j].r === 4) fours++
    if (SHOTS[j].r === 6) sixes++
  }
  const balls = i < 0 ? 0 : (u < 1 ? i : i + 1)
  return { i, u, runs, balls, fours, sixes, need: Math.max(0, TARGET - runs), left: BALLS - balls, won: runs >= TARGET }
}

// the nearest named field position to a shot
export const fieldFor = (a) => {
  let best = -1, d = 30
  FIELD.forEach((f, i) => { const e = Math.abs(f.a - a); if (e < d) { d = e; best = i } })
  return best
}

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
