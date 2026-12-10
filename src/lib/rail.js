/**
 * Timing of the rail launcher story, shared by the 3D scene
 * (src/three/rail.js) and the page (src/components/RailStory.jsx).
 *
 * The story follows the firmware's own state machine. Everything is played by
 * scroll except the shot: crossing FIRE_AT sets it off in real time.
 */
const clamp01 = (x) => Math.min(Math.max(x, 0), 1)
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t) }

export const CUES = {
  title:  [0, 0.085],
  init:   [0.135, 0.225],
  refuse: [0.265, 0.365],
  arm:    [0.405, 0.51],
  hush:   [0.56, 0.612],
  gone:   [0.635, 0.705],
  replay: [0.755, 0.85],
  storm:  [0.885, 0.935],
  safe:   [0.968, 1.01],
}
export const STATES = ['Initialise', 'Arm', 'Fire', 'Shut down']
export const stateAt = (p) => (p < 0.4 ? 0 : p < FIRE_AT ? 1 : p < 0.95 ? 2 : 3)

export const FIRE_AT = 0.63
/* once fired it stays fired, until scroll has gone well back before it */
export const firedAt = (was, p) => (p >= FIRE_AT ? true : p < 0.55 ? false : was)

export const chargeAt = (p) => smooth(0.42, 0.515, p)
export const replayAt = (p) => smooth(0.745, 0.86, p)
/* asking for "fire" before "arm": two tries, each turned back. 0..1 along the
   forbidden jump, which is blocked at BLOCK */
export const BLOCK = 0.62
export const tryAt = (p) => {
  const w = (p - 0.275) / 0.04
  return w < 0 || w > 2 ? 0 : Math.sin(Math.PI * (w % 1)) * BLOCK
}
