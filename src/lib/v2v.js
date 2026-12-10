/**
 * The visible-light link, shared by the 3D scene (src/three/v2v.js) and the
 * page (src/components/V2VStory.jsx). The coding is real: the visitor's words
 * become bytes, the bytes Manchester code, and the follower only knows what
 * has reached it.
 */
const clamp01 = (x) => Math.min(Math.max(x, 0), 1)
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t) }

export const CUES = {
  title: [0, 0.085],
  ask:   [0.135, 0.25],
  bits:  [0.29, 0.39],
  beat:  [0.43, 0.525],
  send:  [0.565, 0.70],
  noise: [0.745, 0.865],
  got:   [0.91, 1.01],
}

export const DEFAULT = 'Slow down'
export const MAX = 12
/* one byte a letter, so anything outside Latin-1 is left out */
export const tidy = (s) => [...s].filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) < 256).slice(0, MAX).join('')
export const byteOf = (c) => c.charCodeAt(0).toString(2).padStart(8, '0')
export const bitsOf = (msg) => [...msg].flatMap((c) => [...byteOf(c)].map(Number))

/* Manchester: each bit is two halves and always changes in the middle.
   1 is light then dark, 0 is dark then light. `h` counts halves. */
export const levelAt = (bits, h) => {
  const b = bits[h >> 1]
  return b === undefined ? 0 : h % 2 === 0 ? b : 1 - b
}

/* the light on its way, as long as the gap between the cars */
export const LAMP = 1.22, EYE = -1.22, HALF = 0.1
export const FLIGHT = (LAMP - EYE) / HALF
/* halves sent so far: scroll sends the message */
export const sentAt = (p, bits) => clamp01((p - 0.585) / 0.1) * (bits.length * 2 + FLIGHT + 1)
/* what the receiver makes of the halves that have reached it: light then dark
   is a 1, dark then light a 0, eight of them a letter */
export const heardAt = (p, bits) => {
  const halves = Math.min(bits.length * 2, Math.floor(sentAt(p, bits) - FLIGHT))
  let out = '', byte = 0
  for (let h = 0; h + 1 < halves; h += 2) {
    byte = (byte << 1) | (levelAt(bits, h) > levelAt(bits, h + 1) ? 1 : 0)
    if (h % 16 === 14) { out += String.fromCharCode(byte); byte = 0 }
  }
  return out
}
/* how far the filter has worked along the noisy trace */
export const filteredAt = (p) => smooth(0.785, 0.85, p)
