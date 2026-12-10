/**
 * pace — keeps the 3D smooth on devices that cannot draw it at full size. It
 * watches how long frames take; when they run late it has the scene draw fewer
 * pixels, one step at a time, down to half. What one scene learns the next one
 * starts with.
 *
 * It goes by the typical frame, so a single stall does not count, and it makes
 * its changes while the page is still, because a change costs a frame or two.
 *
 * If fewer pixels did not help, pixels were not the problem (a phone saving
 * battery at 30 frames a second, say), so the sharpness comes back and stays.
 */
const LATE = 21 // ms: clearly slower than 60 frames a second
const FLOOR = 0.5
const WINDOW = 45 // frames
const PATIENCE = 4000 // ms: the longest a change waits for the page to be still

let scale = 1
let settled = false

export const paceScale = () => scale

export function createPace(onChange) {
  let times = [], skip = 30, tried = null, due = null
  const set = (next) => { scale = next; skip = 12; onChange() }
  return (ms) => {
    if (settled && !due) return
    if (due) {
      if (Math.abs(window.__lenis?.velocity ?? 0) > 0.1 && performance.now() < due.by) return
      const { next } = due
      due = null
      set(next)
      return
    }
    if (skip > 0) { skip--; return }
    times.push(ms)
    if (times.length < WINDOW) return
    const typical = times.sort((a, b) => a - b)[WINDOW >> 1]
    times = []
    const by = performance.now() + PATIENCE
    if (tried && typical > tried.typical * 0.93) {
      settled = true
      due = { next: tried.scale, by }
      return
    }
    tried = null
    if (typical > LATE && scale > FLOOR) {
      tried = { typical, scale }
      due = { next: Math.max(FLOOR, scale * 0.8), by }
    }
  }
}
