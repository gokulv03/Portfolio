/**
 * The F1 chapter's race, shared by the 3D scene and the page's readout so
 * both agree: one lap over scroll progress p (0..1), with 44 and 16 trading
 * the lead. gap(p) > 0 means 44 is ahead, as a fraction of the lap.
 */
export const LAP_SECONDS = 81.046

export const gap = (p) => 0.011 * Math.sin(p * Math.PI * 2 * 2.5 + 0.6) * (0.35 + 0.65 * Math.sin(p * Math.PI))

// where each car is on the lap (0..1); the leader is half the gap ahead
export const carAt = (p, which) => {
  const g = gap(p) / 2
  return p + (which === 44 ? g : -g)
}

export const lapTime = (p) => {
  const s = p * LAP_SECONDS
  const m = Math.floor(s / 60)
  return `${m}:${(s - m * 60).toFixed(3).padStart(6, '0')}`
}
