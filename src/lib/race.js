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

/* Monza, traced from its layout (model units, x right, z towards the viewer),
   run the right way round from the start line. Positions along the lap are
   fractions 0..1 measured on the curve through these points. */
export const MONZA = [
  [1.333, 1.000], [0.333, 1.000], [-0.422, 1.000], [-0.556, 0.944], [-0.667, 1.033],
  [-0.800, 0.978], [-1.222, 1.022], [-1.500, 0.956], [-1.667, 0.700], [-1.722, 0.367],
  [-1.711, 0.067], [-1.667, -0.111], [-1.767, -0.222], [-1.800, -0.444], [-1.978, -0.689],
  [-2.089, -0.844], [-1.933, -1.000], [-1.644, -1.156], [-1.444, -1.133], [-1.278, -1.000],
  [-0.833, -0.356], [-0.422, 0.244], [-0.278, 0.400], [-0.111, 0.333], [0.056, 0.478],
  [0.444, 0.500], [1.444, 0.500], [1.800, 0.522], [1.978, 0.644], [1.944, 0.889],
  [1.722, 1.000],
]

export const CORNERS = [
  { n: '1–2', name: 'Variante del Rettifilo', u: 0.181 },
  { n: '3', name: 'Curva Biassono', u: 0.2835 },
  { n: '4–5', name: 'Variante della Roggia', u: 0.378 },
  { n: '6', name: 'Lesmo 1', u: 0.4515 },
  { n: '7', name: 'Lesmo 2', u: 0.5022 },
  { n: '8–10', name: 'Variante Ascari', u: 0.718 },
  { n: '11', name: 'Curva Alboreto', u: 0.9175 },
]
export const SECTORS = [0.4125, 0.6683] // where sector 2 and sector 3 begin
export const SPEED_TRAP = 0.1405

// how far round the leader is
export const leaderAt = (p) => Math.max(carAt(p, 44), carAt(p, 16))
