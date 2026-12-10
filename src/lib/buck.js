/**
 * Timing and geometry of the buck converter story, shared by the 3D scene
 * (src/three/buck.js) and the page (src/components/BuckStory.jsx).
 *
 * Real: 24 V in, 12 V out, 200 kHz (so 5 us a cycle, the switch closed for
 * about half of it: 12 / 24), and the simulated 40 dB of the input filter.
 * Drawn: the board and its two layouts. The loop areas are measured off this
 * drawing, not off the thesis boards, and the page says so.
 */
const clamp01 = (x) => Math.min(Math.max(x, 0), 1)
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/* when each chapter is on screen, in page progress */
export const CUES = {
  title:  [0, 0.11],
  cycle:  [0.16, 0.32],
  loop:   [0.36, 0.46],
  ruin:   [0.49, 0.65],
  filter: [0.69, 0.84],
  both:   [0.89, 1.01],
}

export const PERIOD_US = 5
const CYCLES = 3
/* scroll is time: three switching cycles across the chapter */
export function cycleAt(p) {
  const n = clamp01((p - CUES.cycle[0]) / (CUES.cycle[1] - CUES.cycle[0])) * CYCLES
  return { n, us: n * PERIOD_US, on: n % 1 < 0.5 && n < CYCLES }
}

/* 1 = careful, 0 = careless: pulled apart, held, then put back */
export const layoutAt = (p) => 1 - smooth(0.505, 0.585, p) * (1 - smooth(0.645, 0.69, p))

/* the filter is on the finished board; it is lifted off while the camera is
   elsewhere, so it can be seen going in */
export const filterAt = (p) => (p < 0.2 ? 1 - smooth(0.13, 0.17, p) : smooth(0.735, 0.79, p))

/* [x, z] on the board */
export const VIN = [-0.42, 0.26]
export const SW = [0.1, 0.26]
export const CAREFUL = { cin: [-0.42, 0.47], diode: [0.1, 0.49] }
export const CARELESS = { cin: [-0.9, 0.95], diode: [0.68, 0.93] }

const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/* corners cut at 45 degrees, as on a real board */
function chamfer(pts, cut) {
  const out = []
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]
    for (const q of [a, b]) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1])
      const t = L ? Math.min(cut, L / 2) / L : 0
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
    }
  }
  out.push(out[0])
  return out
}

/* input capacitor -> switch (inside the chip) -> diode -> back to it */
export function loopPath(s) {
  const c = lerp2(CARELESS.cin, CAREFUL.cin, s), d = lerp2(CARELESS.diode, CAREFUL.diode, s)
  const back = Math.max(c[1], d[1]) + 0.17
  return chamfer([
    [c[0], back], [c[0], VIN[1]], VIN, [VIN[0], 0], [SW[0], 0], SW, [d[0], SW[1]], [d[0], back],
  ].filter((q, i, all) => !i || Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1]) > 0.001), 0.05)
}

export function areaOf(path) {
  let a = 0
  for (let i = 0; i < path.length - 1; i++) a += path[i][0] * path[i + 1][1] - path[i + 1][0] * path[i][1]
  return Math.abs(a) / 2
}
const BASE = areaOf(loopPath(1))
export const areaRatio = (p) => areaOf(loopPath(layoutAt(p))) / BASE
