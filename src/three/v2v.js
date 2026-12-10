import { Group, BoxGeometry, CylinderGeometry, SphereGeometry, ExtrudeGeometry, Shape, Color, BufferGeometry, Float32BufferAttribute, DoubleSide, AdditiveBlending } from 'three'
import { place, dynLines, smooth, chain, COOL } from './stage.js'
import { createFilm, lerp } from './film.js'
import { CUES, DEFAULT, bitsOf, levelAt, sentAt, filteredAt, LAMP, EYE, HALF, FLIGHT } from '../lib/v2v.js'

/**
 * The visible-light link story: two cars on a road at night, driving along x.
 * The one in front (+x) speaks with its tail lamp, the one behind listens with
 * a photodiode in its nose.
 *
 *   red    the light that carries the message
 *   white  headlights, and the signal once it has been understood
 */
const RED = 0xe03a4c
const WARM = 0xfff0dc
const LEAD = 1.9, FOLLOW = -1.9
const YL = 0.32 // lamp height
const BARS = 10

const SHOTS = [
  [0.00, [-7.2, 2.0, 4.6], [0.1, 0.25, 0]],
  [0.08, [-6.2, 1.6, 4.4], [0.1, 0.25, 0]],
  [0.15, [-1.7, 0.95, 3.4], [1.35, 0.35, 0]],
  [0.38, [-0.9, 0.8, 3.2], [1.35, 0.35, 0]],
  [0.44, [-1.9, 0.75, 2.5], [0.75, 0.3, 0]],
  [0.52, [-1.2, 0.7, 2.6], [0.6, 0.3, 0]],
  [0.58, [-0.5, 1.1, 8.2], [0, 0.42, 0]],
  [0.70, [0.5, 1.1, 8.2], [0, 0.42, 0]],
  [0.77, [-1.6, 1.5, 8.2], [0, 0.72, 0]],
  [0.86, [-0.8, 1.4, 8.2], [0, 0.72, 0]],
  [0.93, [-6.6, 1.5, 0], [1.5, 0.35, 0]],
  [1.00, [-6.0, 1.35, 0], [1.5, 0.35, 0]],
]

/* fixed pseudo-random value for a whole number */
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }

function build(k, scene) {
  const red = new Color(RED), warm = new Color(WARM), cool = new Color(COOL), mix = new Color()
  const line = k.line(COOL, 0.85), dim = k.line(COOL, 0.36)

  /* a saloon, its front towards +x */
  const profile = new Shape()
  ;[[-0.68, 0.13], [0.67, 0.12], [0.69, 0.24], [0.64, 0.33], [0.3, 0.385], [0.08, 0.555],
    [-0.1, 0.575], [-0.3, 0.555], [-0.52, 0.405], [-0.67, 0.385], [-0.69, 0.28]]
    .forEach(([x, y], i) => (i ? profile.lineTo(x, y) : profile.moveTo(x, y)))
  profile.closePath()
  const body = new ExtrudeGeometry(profile, { depth: 0.6, bevelEnabled: false })
  body.translate(0, 0, -0.3)
  const wheelGeo = new CylinderGeometry(0.125, 0.125, 0.08, 20)
  const wheels = []
  const car = (x, z = 0, back = false) => {
    const c = new Group()
    c.add(k.part(body, line, 10))
    const glass = []
    for (const s of [-0.302, 0.302]) {
      glass.push(...chain([[0.25, 0.395, s], [0.07, 0.53, s], [-0.11, 0.548, s], [-0.11, 0.395, s], [0.25, 0.395, s]]))
      glass.push(...chain([[-0.15, 0.395, s], [-0.15, 0.546, s], [-0.29, 0.53, s], [-0.45, 0.405, s], [-0.15, 0.395, s]]))
      glass.push(-0.13, 0.16, s, -0.13, 0.385, s, 0.28, 0.16, s, 0.28, 0.375, s, -0.46, 0.2, s, -0.46, 0.39, s)
    }
    // the windscreen and rear window, set into the body
    glass.push(...chain([[0.28, 0.402, -0.25], [0.1, 0.542, -0.22], [0.1, 0.542, 0.22], [0.28, 0.402, 0.25], [0.28, 0.402, -0.25]]))
    glass.push(...chain([[-0.5, 0.42, -0.25], [-0.325, 0.54, -0.22], [-0.325, 0.54, 0.22], [-0.5, 0.42, 0.25], [-0.5, 0.42, -0.25]]))
    c.add(k.lines(glass, dim))
    for (const wx of [-0.43, 0.43]) for (const wz of [-0.3, 0.3]) {
      const w = place(c, k.part(wheelGeo, line, 30), wx, 0.125, wz)
      const s = wz > 0 ? 0.042 : -0.042
      w.add(k.lines([0.07, s, 0, -0.07, s, 0, 0, s, 0.07, 0, s, -0.07], dim))
      w.rotation.x = Math.PI / 2
      wheels.push([w, back ? -1 : 1])
    }
    const head = k.solid(WARM, 0.75), tail = k.solid(RED, 0.8)
    for (const s of [-0.21, 0.21]) place(c, k.mesh(new BoxGeometry(0.02, 0.045, 0.12), head), 0.672, 0.27, s)
    place(c, k.mesh(new BoxGeometry(0.02, 0.04, 0.54), tail), -0.692, YL, 0)
    if (back) c.rotation.y = Math.PI
    place(scene, c, x, 0, z)
    return { c, head, tail }
  }
  const lead = car(LEAD)
  const follow = car(FOLLOW)
  const other = car(30, -1.5, true) // the one that drives past
  // its headlights, seen head on
  const glare = [-0.21, 0.21].map((s) => place(other.c, k.mesh(new SphereGeometry(0.06, 14, 10), k.solid(WARM, 1)), 0.7, 0.27, s))

  // pools of light on the road
  const pool = (c, o) => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute([0.7, 0.004, -0.2, 3.4, 0.004, -0.75, 3.4, 0.004, 0.75, 0.7, 0.004, -0.2, 3.4, 0.004, 0.75, 0.7, 0.004, 0.2], 3))
    geo.setAttribute('color', new Float32BufferAttribute([1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1], 3))
    const m = k.solid(WARM, o)
    m.vertexColors = true; m.side = DoubleSide; m.blending = AdditiveBlending; m.depthWrite = false
    c.add(k.mesh(geo, m))
  }
  pool(lead.c, 0.09); pool(follow.c, 0.05); pool(other.c, 0.1)

  // the photodiode, and the light between the cars
  place(scene, k.part(new BoxGeometry(0.03, 0.07, 0.1), k.line(WARM, 1)), EYE + 0.01, YL, 0)
  const A = [[LAMP, YL - 0.03, -0.26], [LAMP, YL + 0.03, -0.26], [LAMP, YL + 0.03, 0.26], [LAMP, YL - 0.03, 0.26]]
  const B = [[EYE, YL - 0.17, -0.34], [EYE, YL + 0.17, -0.34], [EYE, YL + 0.17, 0.34], [EYE, YL - 0.17, 0.34]]
  const tri = []
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri.push(...A[i], ...A[j], ...B[j], ...A[i], ...B[j], ...B[i]) }
  const beamGeo = new BufferGeometry()
  beamGeo.setAttribute('position', new Float32BufferAttribute(tri, 3))
  // strongest at the lamp, thinning out on the way
  beamGeo.setAttribute('color', new Float32BufferAttribute(Array.from({ length: 4 }, () => [1, 1, 1, 1, 1, 1, 0.12, 0.12, 0.12, 1, 1, 1, 0.12, 0.12, 0.12, 0.12, 0.12, 0.12]).flat(), 3))
  const beam = k.solid(RED, 0.05)
  beam.vertexColors = true
  beam.side = DoubleSide; beam.depthWrite = false; beam.blending = AdditiveBlending
  scene.add(k.mesh(beamGeo, beam))

  // a ridge of hills all round the horizon
  const hills = []
  const ridge = (i) => {
    const a = (i / 160) * Math.PI * 2
    const h = 1.2 + 1.5 * Math.abs(Math.sin(a * 5 + 1)) + 1.1 * Math.abs(Math.sin(a * 11 + 2)) + 0.5 * hash(i % 160)
    return [Math.cos(a) * 80, h, Math.sin(a) * 80]
  }
  for (let i = 0; i < 160; i++) hills.push(...ridge(i), ...ridge(i + 1))
  scene.add(k.lines(hills, k.line(COOL, 0.16)))

  const road = dynLines(k, scene, 420)
  const live = dynLines(k, scene, 1500)
  live.obj.renderOrder = 2

  let bits = bitsOf(DEFAULT)
  const SAMPLES = 420, PAD = 90
  const raw = new Float32Array(SAMPLES + PAD * 2), sum = new Float32Array(raw.length + 1)

  const update = ({ p, t, reduce }) => {
    const within = (a, b, f = 0.03) => smooth(a, a + f, p) * (1 - smooth(b - f, b, p))
    const dist = reduce ? 0 : t * 3.2
    wheels.forEach(([w, dir]) => { w.rotation.y = (-dist / 0.125) * dir * (dir < 0 ? 1.6 : 1) })

    /* the road runs under them */
    road.begin()
    const far = (x) => Math.max(0, 1 - Math.abs(x) / 46) ** 2
    for (let i = -9; i < 34; i++) {
      const x0 = i * 1.4
      for (const z of [-2.3, 0.8]) road.seg(x0, 0, z, x0 + 1.4, 0, z, cool, 0.5 * far(x0), 0.5 * far(x0 + 1.4))
    }
    const wrap = (gap) => dist % gap
    for (let i = -8; i < 30; i++) {
      const x = i * 1.6 - wrap(1.6)
      road.seg(x, 0, -0.75, x + 0.7, 0, -0.75, cool, 0.8 * far(x), 0.8 * far(x + 0.7))
    }
    for (let i = -4; i < 14; i++) {
      const x = i * 3.4 - wrap(3.4)
      for (const z of [-2.75, 1.25]) {
        const f = 0.75 * far(x)
        road.seg(x, 0, z, x, 0.42, z, cool, f * 0.5, f)
        road.seg(x, 0.32, z, x, 0.38, z, z > 0 ? red : warm, f * 2, f * 2)
      }
    }
    road.end()

    /* the car that drives past, and how much it blinds the receiver */
    const passing = within(CUES.noise[0] - 0.02, CUES.noise[1] + 0.03)
    const xo = reduce ? 1.2 : 17 - ((t * 6.5) % 30)
    other.c.visible = passing > 0.02
    other.c.position.x = xo
    other.head.opacity = 0.75 * passing
    glare.forEach((m) => { m.material.opacity = passing; m.scale.setScalar(1 + 0.8 * passing) })
    const blind = Math.exp(-((xo - 0.6) ** 2) / 14)

    /* the message: scroll sends it once, and before and after that the lamp
       keeps repeating it to itself */
    const sending = p > 0.545 && p < 0.725
    const n = bits.length * 2
    const s = sending ? sentAt(p, bits) : (reduce ? 8 : t * 3.2)
    const at = (h) => (sending ? levelAt(bits, h) : levelAt(bits, ((h % n) + n) % n))
    const lit = at(Math.floor(s))
    // scroll can run it quickly: keep the lamp's change gentle
    lead.tail.opacity = lit ? 1 : 0.5
    beam.opacity = 0.014 + 0.018 * lit

    live.begin()
    const show = smooth(0.04, 0.1, p) * (1 - 0.85 * passing)
    const lo = YL - 0.085, hi = YL + 0.085, gap = LAMP - EYE
    const edge = (d) => smooth(0, 0.1, d) * smooth(0, 0.1, gap - d)
    let h = Math.floor(s), d = 0, prev = null
    while (d < gap && show > 0.01) {
      const e = Math.min(gap, (s - h) * HALF)
      const on = (h >= 0 || !sending) && at(h)
      const y = on ? hi : lo
      const live1 = !sending || (h >= 0 && h < n) ? 1.5 : 0.25
      if (prev !== null && prev !== y) live.seg(LAMP - d, prev, 0, LAMP - d, y, 0, red, edge(d) * live1 * show, edge(d) * live1 * show)
      live.seg(LAMP - d, y, 0, LAMP - e, y, 0, red, edge(d) * live1 * show, edge(e) * live1 * show)
      prev = y; d = e; h--
    }

    // what the follower has made of it: the last bits, standing on its bonnet
    const bars = within(CUES.send[0] - 0.01, CUES.send[1] + 0.02)
    if (bars > 0.01) {
      const got = Math.floor((s - FLIGHT) / 2) - 1
      for (let i = 0; i < BARS; i++) {
        const b = bits[got - i]
        if (b === undefined || got - i < 0) continue
        const x = EYE - 0.08 - i * 0.05
        const f = bars * (1 - i / BARS) * 1.3
        live.seg(x, 0.43, 0, x, 0.43 + (b ? 0.2 : 0.06), 0, warm, f, f)
      }
    }

    /* the received signal, above the road: noisy, then filtered. The filter is
       a real one: a short moving average, less a long one that follows the
       glare. It works along the trace as the page scrolls. */
    if (passing > 0.01) {
      const first = reduce ? 0 : Math.floor(t * 34), per = 15
      sum[0] = 0
      for (let i = 0; i < raw.length; i++) {
        const q = first + i
        const bit = levelAt(bits, Math.floor(q / per) % n) - 0.5
        const u = (i - PAD) / SAMPLES
        const flare = 1.15 * blind * Math.exp(-((u - 0.62) ** 2) / 0.05)
        raw[i] = bit + (hash(q) + hash(q + 7919) - 1) * (0.75 + 1.1 * blind) + flare
        sum[i + 1] = sum[i] + raw[i]
      }
      const mean = (i, w) => (sum[i + w + 1] - sum[i - w]) / (2 * w + 1)
      const cut = filteredAt(p), xa = -2.75, xb = 2.75, mid = 1.28, amp = 0.2
      let last = null
      for (let i = 0; i < SAMPLES; i++) {
        const u = i / (SAMPLES - 1), j = i + PAD
        const done = smooth(cut + 0.015, cut - 0.015, u) * (cut > 0.001 ? 1 : 0)
        const clean = (mean(j, 5) - mean(j, 80)) * 1.25
        const v = lerp(raw[j], clean, done)
        const x = lerp(xa, xb, u), y = mid + Math.max(-1.6, Math.min(2.4, v)) * amp
        const f = passing * smooth(0, 0.06, u) * smooth(1, 0.94, u) * lerp(0.8, 1, done)
        mix.copy(red).lerp(warm, done)
        if (last) live.seg(last[0], last[1], 0, x, y, 0, mix, f, f)
        last = [x, y]
      }
      if (cut > 0.005 && cut < 0.995) {
        const x = lerp(xa, xb, cut)
        live.seg(x, mid - 0.42, 0, x, mid + 0.5, 0, warm, passing * 0.1, passing * 0.8)
      }
    }
    live.end()
  }

  return {
    shots: SHOTS,
    update,
    set(msg) { bits = bitsOf(msg) },
    marks: () => ({ rx: [FOLLOW - 0.05, 0.78, 0], eye: [EYE, YL + 0.12, 0] }),
  }
}

export const createScene = (canvas, opts) => createFilm(canvas, {
  ...opts,
  build,
  bloom: [0.5, 0.5, 0.34],
  // the words run along the top, so the road lies in the lower half
  frame: (wide, aspect) => (wide
    ? { x: 0, y: -0.17, spread: Math.max(1, 1.6 / aspect) }
    : { x: 0, y: -0.2, spread: Math.min(2.6, Math.max(1.1, 1.2 / aspect)) }),
})
