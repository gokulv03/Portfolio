/**
 * silk — paints a flowing liquid-silk texture, twice from the same field:
 * once in silver, once in vivid colour, so one can cross-fade into the other.
 *
 * The field is domain-warped value noise (noise fed through noise fed through
 * noise), which gives the folded, poured look; a sine over it adds the bright
 * creases. Painted once, small, on the CPU; CSS scales it up, and silk is soft
 * enough that the scaling never shows.
 */
function makeNoise(seed) {
  const P = new Uint8Array(512)
  let s = seed
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const base = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[base[i], base[j]] = [base[j], base[i]]
  }
  for (let i = 0; i < 512; i++) P[i] = base[i & 255]
  const V = Float32Array.from({ length: 256 }, () => rand())
  const fade = (t) => t * t * (3 - 2 * t)
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const xf = x - xi, yf = y - yi
    const X = xi & 255, Y = yi & 255
    const a = V[P[P[X] + Y]], b = V[P[P[X + 1] + Y]]
    const c = V[P[P[X] + Y + 1]], d = V[P[P[X + 1] + Y + 1]]
    const u = fade(xf), v = fade(yf)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}

export function paintSilk(width, height, seed = 11) {
  const noise = makeNoise(seed)
  const fbm = (x, y) => {
    let v = 0, amp = 0.5
    for (let o = 0; o < 4; o++) {
      v += amp * noise(x, y)
      x = x * 2.02 + 17.3
      y = y * 2.02 + 9.1
      amp *= 0.5
    }
    return v
  }

  const silver = new ImageData(width, height)
  const colour = new ImageData(width, height)
  const S = silver.data, C = colour.data
  const smooth = (e0, e1, x) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
  }

  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const x = (i / width) * 2.0, y = (j / height) * 1.05
      // two rounds of warping: this is what makes it pour and fold
      const qx = fbm(x, y), qy = fbm(x + 5.2, y + 1.3)
      const rx = fbm(x + 3.6 * qx + 1.7, y + 3.6 * qy + 9.2)
      const ry = fbm(x + 3.6 * qx + 8.3, y + 3.6 * qy + 2.8)
      const f = fbm(x + 3.2 * rx, y + 3.2 * ry)

      // folds: a sine across the field, sharpened into bright creases
      const fold = 0.5 + 0.5 * Math.sin(f * 9 + rx * 4)
      const crease = Math.pow(fold, 3)
      const shade = smooth(0.18, 0.95, 0.25 + 0.55 * fold + 0.35 * (f - 0.45))

      const k = (j * width + i) * 4

      // silver: deep graphite in the hollows, near-white on the creases
      const g = 58 + 182 * shade + 30 * crease
      S[k] = S[k + 1] = S[k + 2] = Math.min(255, g)
      S[k + 3] = 255

      // colour: the same folds, run through a magenta, red, violet, blue,
      // cyan palette, keeping silver in the darkest hollows
      const t = f * 1.6 + rx * 0.9 + fold * 0.35
      let r = 0.55 + 0.45 * Math.cos(6.2832 * (t + 0.0))
      let gg = 0.5 + 0.5 * Math.cos(6.2832 * (t + 0.38))
      let b = 0.6 + 0.4 * Math.cos(6.2832 * (t + 0.62))
      const light = 0.5 + 0.6 * shade + 0.25 * crease
      const keepGrey = smooth(0.3, 0.02, shade) * 0.45
      r = r * light * (1 - keepGrey) + (g / 255) * keepGrey
      gg = gg * light * 0.85 * (1 - keepGrey) + (g / 255) * keepGrey
      b = b * light * (1 - keepGrey) + (g / 255) * keepGrey
      C[k] = Math.min(255, r * 255)
      C[k + 1] = Math.min(255, gg * 255)
      C[k + 2] = Math.min(255, b * 255)
      C[k + 3] = 255
    }
  }

  const toURL = (img) => {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    c.getContext('2d').putImageData(img, 0, 0)
    return c.toDataURL('image/jpeg', 0.9)
  }
  return { silver: toURL(silver), colour: toURL(colour) }
}
