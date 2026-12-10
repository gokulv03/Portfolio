/**
 * pace — keeps the 3D smooth on devices that cannot draw it at full size. It
 * watches how long frames take; when they run late it has the scene draw fewer
 * pixels, one step at a time, down to half. What one scene learns the next one
 * starts with.
 *
 * If fewer pixels did not help, pixels were not the problem (a phone saving
 * battery at 30 frames a second, say), so the sharpness comes back and stays.
 */
const LATE = 21 // ms: clearly slower than 60 frames a second
const FLOOR = 0.5
const WINDOW = 45 // frames

let scale = 1
let settled = false

export const paceScale = () => scale

export function createPace(onChange) {
  let sum = 0, n = 0, skip = 30, tried = null
  return (ms) => {
    if (settled) return
    // a stall (loading, another tab) says nothing about drawing speed
    if (ms > 200) { sum = n = 0; skip = 12; return }
    if (skip > 0) { skip--; return }
    sum += ms
    if (++n < WINDOW) return
    const avg = sum / n
    sum = n = 0
    if (tried && avg > tried.avg * 0.93) {
      scale = tried.scale
      settled = true
      onChange()
      return
    }
    tried = null
    if (avg > LATE && scale > FLOOR) {
      tried = { avg, scale }
      scale = Math.max(FLOOR, scale * 0.8)
      skip = 12
      onChange()
    }
  }
}
