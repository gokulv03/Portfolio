import { BoxGeometry, SphereGeometry, BufferGeometry, BufferAttribute, LineSegments, Color } from 'three'
import { place, dynLines, smooth, COOL } from './stage.js'
import { createFilm, clamp01, lerp } from './film.js'
import { SENSORS, HUB, LIVE_FROM, LIMIT, ALARM, slowAt, heatAt } from '../lib/iot.js'

/**
 * The automotive monitoring story: one car, seen through. Its body is a stack
 * of thin slices, so the wiring inside shows; eight sensors run to one chip,
 * and the chip talks to a panel of readings floating behind.
 *
 *   white  readings, the chip, everything that is well
 *   red    a fault, and heat
 */
const RED = 0xe03a4c
const WARM = 0xf3ece2
const TAU = Math.PI * 2

const SHOTS = [
  [0.00, [-6.4, 2.3, 7.8], [0, 0.72, 0]],
  [0.08, [-5.4, 1.9, 7.8], [0, 0.72, 0]],
  [0.15, [-3.6, 5.0, 6.7], [0, 0.6, 0]],
  [0.225, [-2.6, 4.8, 7.0], [0, 0.6, 0]],
  [0.29, [-2.6, 1.7, 9.6], [0, 1.4, 0]],
  [0.36, [-1.6, 1.6, 9.6], [0, 1.4, 0]],
  [0.425, [-6.6, 1.2, 5.6], [0, 0.85, 0]],
  [0.52, [-5.4, 1.3, 6.6], [0, 0.85, 0]],
  [0.58, [-3.1, 3.3, 8.2], [0, 0.65, 0]],
  [0.655, [-2.6, 3.2, 8.3], [0, 0.65, 0]],
  [0.715, [-2.9, 1.9, 9.5], [0, 1.4, 0]],
  [0.83, [-1.9, 1.8, 9.5], [0, 1.4, 0]],
  [0.89, [-2.6, 2.4, 9.3], [0, 1.4, 0]],
  [1.00, [-2.2, 2.2, 9.4], [0, 1.4, 0]],
]

/* ── the body, as slices ── */
const curve = (pts) => (x) => {
  if (x <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) {
    const [xb, b] = pts[i], [xa, a] = pts[i - 1]
    if (x <= xb) return lerp(a, b, smooth(xa, xb, x) * 0.5 + ((x - xa) / (xb - xa)) * 0.5)
  }
  return pts[pts.length - 1][1]
}
const deckAt = curve([[-2.2, 0.5], [-2.05, 0.66], [-1.5, 0.84], [-0.95, 0.92], [0.9, 0.98], [1.7, 1.0], [2.1, 0.94], [2.2, 0.78]])
const roofAt = curve([[-0.98, 0], [-0.25, 0.46], [0.2, 0.5], [0.75, 0.42], [1.65, 0]]) // above the deck
const wideAt = curve([[-2.2, 0.52], [-1.95, 0.78], [-1.35, 0.88], [0, 0.9], [1.3, 0.9], [1.95, 0.82], [2.2, 0.64]])
const sillAt = curve([[-2.2, 0.34], [-1.95, 0.2], [1.9, 0.24], [2.2, 0.42]])
const WHEELS = [-1.35, 1.35], WY = 0.33

/* half of one slice, from the roof's centre line down to the floor's */
function section(x) {
  const yd = deckAt(x), h = roofAt(x), w = wideAt(x), yb = sillAt(x)
  const cab = smooth(0, 0.35, h), wr = w * lerp(0.8, 0.64, cab), yr = yd + h
  let pts = [
    [yr + 0.015, 0], [yr, wr * 0.6], [yr - 0.04 * cab - 0.005, wr], [yd + 0.01, w * 0.9],
    [yd - 0.1, w * 0.985], [(yd + yb) / 2, w], [yb + 0.1, w * 0.97], [yb, w * 0.84], [yb, 0],
  ]
  // round the corners off
  for (let n = 0; n < 2; n++) {
    const out = [pts[0]]
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1]
      if (i) out.push([lerp(a[0], b[0], 0.25), lerp(a[1], b[1], 0.25)])
      if (i < pts.length - 2) out.push([lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.75)])
    }
    out.push(pts[pts.length - 1])
    pts = out
  }
  return pts
}

function buildBody(k, scene) {
  const N = 74, pos = [], slice = [], base = []
  const open = (x, y, z) => Math.abs(z) > 0.5 && WHEELS.some((w) => Math.hypot(x - w, y - WY) < 0.41)
  const add = (a, b, i, j, g) => {
    if (open(...a) || open(...b)) return
    pos.push(...a, ...b)
    slice.push(i, j)
    base.push(g, g)
  }
  const xs = Array.from({ length: N }, (_, i) => lerp(-2.2, 2.2, i / (N - 1)))
  const secs = xs.map(section)
  const rails = [0, 4, 8, 12, 22] // lines that run the length of the car
  secs.forEach((s, i) => {
    const end = i === 0 || i === N - 1
    for (const side of [1, -1]) {
      for (let j = 0; j < s.length - 1; j++) {
        add([xs[i], s[j][0], s[j][1] * side], [xs[i], s[j + 1][0], s[j + 1][1] * side], i, i, end ? 1.6 : 0.5)
      }
      if (end && i) continue
      for (const j of rails) {
        const n = secs[i + 1][j]
        add([xs[i], s[j][0], s[j][1] * side], [xs[i + 1], n[0], n[1] * side], i, i + 1, 1.5)
      }
    }
  })
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  const col = new BufferAttribute(new Float32Array(pos.length), 3)
  geo.setAttribute('color', col)
  const m = k.line(0xffffff, 1)
  m.vertexColors = true
  m.depthWrite = false
  k.mesh(geo, m) // so the kit frees it
  scene.add(new LineSegments(geo, m))
  const r = new Float32Array(N), g = new Float32Array(N), b = new Float32Array(N)
  /* paint(x) -> [color, gain] for each slice */
  return (paint) => {
    xs.forEach((x, i) => { const [c, f] = paint(x); r[i] = c.r * f; g[i] = c.g * f; b[i] = c.b * f })
    for (let v = 0; v < slice.length; v++) {
      const i = slice[v], f = base[v]
      col.setXYZ(v, r[i] * f, g[i] * f, b[i] * f)
    }
    col.needsUpdate = true
  }
}

/* points part of the way along a path in space */
function pathOf(points) {
  const at = [0]
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(...points[i].map((v, n) => v - points[i - 1][n])))
  return {
    points,
    len: at[at.length - 1],
    at(d) {
      let i = 1
      while (i < points.length - 1 && d > at[i]) i++
      const u = clamp01((d - at[i - 1]) / (at[i] - at[i - 1] || 1))
      return points[i - 1].map((v, n) => lerp(v, points[i][n], u))
    },
  }
}

function build(k, scene) {
  const red = new Color(RED), warm = new Color(WARM), cool = new Color(COOL)
  const mix = new Color(), tone = new Color()
  const paintBody = buildBody(k, scene)

  /* wheels, and the ground they stand on */
  const circle = (cx, cy, cz, r, n, out, flat) => {
    for (let i = 0; i < n; i++) for (const a of [(i / n) * TAU, ((i + 1) / n) * TAU]) {
      if (flat) out.push(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r)
      else out.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz)
    }
  }
  const wheels = []
  for (const x of WHEELS) for (const s of [1, -1]) {
    for (const [r, z] of [[0.33, 0.87], [0.33, 0.68], [0.22, 0.87], [0.06, 0.87]]) circle(x, WY, z * s, r, 40, wheels)
    for (let i = 0; i < 10; i++) {
      const a = (Math.floor(i / 2) / 5) * TAU + (i % 2 ? 0.09 : -0.09)
      wheels.push(x + Math.cos(a) * 0.06, WY + Math.sin(a) * 0.06, 0.87 * s, x + Math.cos(a) * 0.22, WY + Math.sin(a) * 0.22, 0.87 * s)
    }
  }
  scene.add(k.lines(wheels, k.line(COOL, 0.5)))
  const floor = []
  for (const r of [2.75, 2.82, 3.9]) circle(0, 0, 0, r, 120, floor, true)
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU, b = i % 6 ? 2.9 : 3.02
    floor.push(Math.cos(a) * 2.82, 0, Math.sin(a) * 2.82, Math.cos(a) * b, 0, Math.sin(a) * b)
  }
  scene.add(k.lines(floor, k.line(COOL, 0.2)))

  /* the chip on its board, and the wiring */
  const chipMat = k.line(WARM, 1)
  place(scene, k.part(new BoxGeometry(0.34, 0.03, 0.26), k.line(COOL, 0.8)), HUB[0], HUB[1] - 0.03, HUB[2])
  place(scene, k.part(new BoxGeometry(0.17, 0.045, 0.13), chipMat), HUB[0], HUB[1] + 0.01, HUB[2])
  const wires = SENSORS.map(({ at: [x, y, z] }, i) => {
    const lane = (i - 3.5) * 0.05, low = 0.27 + (i % 2) * 0.02
    const hx = HUB[0] + (i - 3.5) * 0.035
    return pathOf([[x, y, z], [x, low, z], [x, low, lane], [hx, low, lane], [hx, HUB[1] - 0.04, lane], [hx, HUB[1], 0]])
  })
  const wireMat = k.line(WARM, 0.2)
  scene.add(k.lines(wires.flatMap((w) => w.points.slice(0, -1).flatMap((a, i) => [...a, ...w.points[i + 1]])), wireMat))
  const dots = SENSORS.map(({ at }) => {
    const m = k.solid(WARM, 1)
    return { m, o: place(scene, k.mesh(new SphereGeometry(0.045, 14, 10), m), ...at) }
  })

  /* the readings: two columns of four, behind the car */
  const PZ = -1.15, PX = 1.85, PY0 = 1.82, PY1 = 3.06
  const frameOf = (o) => [
    [-PX - o, PY0 - o, PX + o, PY0 - o], [PX + o, PY0 - o, PX + o, PY1 + o],
    [PX + o, PY1 + o, -PX - o, PY1 + o], [-PX - o, PY1 + o, -PX - o, PY0 - o],
  ]
  const panelMat = k.line(COOL, 0.5)
  scene.add(k.lines(frameOf(0).flatMap(([xa, ya, xb, yb]) => [xa, ya, PZ, xb, yb, PZ]), panelMat))
  const air = pathOf(Array.from({ length: 25 }, (_, i) => {
    const u = i / 24, v = 1 - u
    return [0, 1, 2].map((n) => v * v * HUB[n] + 2 * v * u * [-0.7, 2.0, -0.2][n] + u * u * [-0.2, PY0, PZ][n])
  }))

  const live = dynLines(k, scene, 2600)
  live.obj.renderOrder = 2

  /* the same flecks are snow when it is cold and embers when it is hot */
  const FLECKS = Array.from({ length: 150 }, (_, i) => {
    const h = (n) => { const s = Math.sin((i + 1) * n) * 43758.5453; return s - Math.floor(s) }
    return [(h(12.9) - 0.5) * 8, h(78.2), (h(37.7) - 0.5) * 5.4, 0.5 + h(9.1)]
  })

  const runAlong = (path, head, len, c, f) => {
    const a = Math.max(0, head - len), b = Math.min(path.len, head)
    if (b <= a) return
    const n = 5
    let prev = path.at(a)
    for (let i = 1; i <= n; i++) {
      const q = path.at(lerp(a, b, i / n))
      live.seg(...prev, ...q, c, f * ((i - 1) / n), f * (i / n))
      prev = q
    }
  }
  const ring = (c, r, color, f, flat) => {
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU, b = ((i + 1) / 36) * TAU
      if (flat) live.seg(c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r, c[0] + Math.cos(b) * r, c[1], c[2] + Math.sin(b) * r, color, f, f)
      else live.seg(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2], c[0] + Math.cos(b) * r, c[1] + Math.sin(b) * r, c[2], color, f, f)
    }
  }

  let who = 0, hover = -1, clicks = -1, since = 99, start = 0, going = false, now = 0, drift = 0

  const update = ({ p, t, dt, reduce }) => {
    now = p
    const within = (a, b, f = 0.03) => smooth(a, a + f, p) * (1 - smooth(b - f, b, p))
    const isLive = p >= LIVE_FROM
    if (!isLive) going = false
    // real time, not frame time: half a second has to be half a second
    if (going) since = reduce ? 99 : (performance.now() - start) / 1000

    /* the fault: played by scroll, or running on its own clock. A live one
       clears after a while, ready for the next. */
    const slow = within(0.69, LIVE_FROM, 0.015)
    const tau = isLive ? (going ? since / LIMIT : 0) : slow > 0 ? slowAt(p) : 0
    const on = tau <= 0 ? 0 : !isLive ? slow : reduce ? 1 : 1 - smooth(2.6, 3.4, since)
    const alarm = on * smooth(ALARM - 0.02, ALARM, tau)
    const pulse = reduce ? 0.8 : 0.65 + 0.35 * Math.sin(t * 9)
    const spot = SENSORS[who].at

    /* the body */
    const heat = heatAt(p), weather = within(0.385, 0.545)
    const inside = smooth(0.09, 0.15, p) // the skin steps back once we look in
    const sweep = reduce ? 99 : ((t * 1.1) % 7) - 3
    mix.copy(cool).lerp(warm, weather * (1 - heat) * 0.9).lerp(red, weather * heat)
    paintBody((x) => {
      const near = on * Math.exp(-((x - spot[0]) ** 2) / 0.09) * Math.min(1, tau * 8)
      tone.copy(mix).lerp(red, Math.min(1, near * 1.3))
      const scan = Math.exp(-((x - sweep) ** 2) / 0.03) * 0.35 * (1 - inside * 0.6)
      return [tone, lerp(0.62, 0.3, inside) * (1 + weather * 0.9) + scan + near * 0.5]
    })

    live.begin()
    wireMat.opacity = 0.12 + 0.26 * inside
    chipMat.opacity = 0.75 + 0.25 * inside

    /* readings on their way to the chip */
    const look = within(0.13, 0.25)
    const busy = inside * (0.55 + 0.6 * look)
    wires.forEach((w, i) => {
      for (let n = 0; n < 3; n++) {
        const u = ((reduce ? 0.3 : t * (0.32 + (i % 3) * 0.05)) + i * 0.137 + n / 3) % 1
        runAlong(w, u * (w.len + 0.25), 0.25, warm, busy)
      }
    })
    dots.forEach(({ m, o }, i) => {
      const hot = i === who ? on : 0
      m.color.set(hot > 0.05 || i === hover ? RED : WARM)
      m.opacity = Math.max(0.25 + 0.45 * inside, hot)
      o.scale.setScalar(1 + hot * 0.7 * pulse + (i === hover ? 0.7 : 0) + 0.25 * look)
    })

    /* while they can be broken, each sensor wears a ring that asks to be pressed */
    const ask = Math.max(within(0.555, 0.67, 0.02), smooth(0.86, 0.88, p))
    if (ask > 0.01) SENSORS.forEach(({ at }, i) => {
      const u = reduce ? 0.4 : (t * 0.55 + i * 0.125) % 1
      ring(at, 0.1, i === hover ? red : warm, ask * 0.75)
      ring(at, 0.1 + u * 0.1, i === hover ? red : warm, ask * (1 - u) * 0.6)
    })

    /* ...and from the chip to the panel */
    const shown = smooth(0.24, 0.29, p) * (1 - within(0.375, 0.7))
    panelMat.opacity = 0.5 * shown
    const talk = shown * (0.6 + 0.8 * within(0.26, 0.38))
    for (let n = 0; n < 6 && talk > 0.01; n++) {
      const u = ((reduce ? 0.1 : t * 0.42) + n / 6) % 1
      runAlong(air, u * (air.len + 0.16), 0.16, warm, talk)
    }
    for (let i = 0; i < 8 && shown > 0.01; i++) {
      const bad = i === who ? alarm : 0
      const x0 = i % 2 ? 0.1 : -PX + 0.14, w = PX - 0.24
      const y = PY1 - 0.2 - (i >> 1) * 0.28
      mix.copy(warm).lerp(red, bad)
      let prev = null
      for (let j = 0; j <= 56; j++) {
        const u = j / 56, q = u * 9 + (reduce ? 0 : t * 1.7) + i * 5.1
        const calm = Math.sin(q * (1 + (i % 3) * 0.4)) * 0.4 + Math.sin(q * 2.7 + i) * 0.22
        // a fault throws the newest end of its trace off the normal path
        const wild = bad * smooth(0.45, 0.62, u) * (Math.sin(q * 7) * 0.9 + Math.sin(q * 13) * 0.6)
        const yy = y + (calm + wild) * 0.075
        const f = shown * (0.22 + 0.6 * u) * (1 + bad * (0.8 + pulse))
        if (prev) live.seg(prev[0], prev[1], PZ, x0 + u * w, yy, PZ, mix, f, f)
        prev = [x0 + u * w, yy]
      }
    }
    if (alarm > 0.01) {
      const f = alarm * (0.5 + pulse)
      for (const o of [0.03, 0.06]) for (const [xa, ya, xb, yb] of frameOf(o)) live.seg(xa, ya, PZ, xb, yb, PZ, red, f, f)
    }

    /* the fault itself, then the news of it: down the wire, through the chip,
       across to the panel */
    if (on > 0.01) {
      const burst = clamp01(tau / 0.4)
      for (let i = 0; i < 3; i++) {
        const u = clamp01(burst * 1.5 - i * 0.25)
        if (u > 0 && u < 1) ring(spot, 0.06 + u * 0.6, red, on * (1 - u) * 1.8)
      }
      ring(spot, 0.11 + 0.02 * pulse, red, on * 1.2)
      const w = wires[who], gone = smooth(0.38, 0.44, tau)
      runAlong(w, clamp01((tau - 0.06) / 0.32) * w.len, 0.7, red, on * 3 * (1 - gone))
      const think = on * Math.exp(-((tau - 0.46) ** 2) / 0.006)
      for (let i = 1; i < 4; i++) ring(HUB, 0.12 + i * 0.08 * (0.6 + think), warm, think * (1.5 - i * 0.35), true)
      const v = (tau - 0.52) / (ALARM - 0.52)
      if (v > 0 && v < 1.2) runAlong(air, v * air.len, 0.55, red, on * 3)
    }

    /* the weather */
    if (weather > 0.01) {
      drift += reduce ? 0 : dt * lerp(-0.32, 0.42, smooth(0.25, 0.75, heat))
      const mild = 1 - 0.75 * Math.exp(-((heat - 0.5) ** 2) / 0.02) // a calm day in between
      tone.copy(warm).lerp(red, smooth(0.4, 0.7, heat))
      for (const [x, h, z, sp] of FLECKS) {
        const y = ((((h + drift * sp) % 1) + 1) % 1) * 3.2
        const sx = x + Math.sin(t * 0.8 * sp + h * 20) * 0.12
        const f = weather * mild * smooth(0, 0.3, y) * smooth(3.2, 2.5, y) * 1.1
        const l = lerp(0.018, 0.05, heat)
        live.seg(sx, y - l, z, sx, y + l, z, tone, f, f)
        if (heat < 0.6) live.seg(sx - 0.018, y, z, sx + 0.018, y, z, tone, f, f)
      }
    }
    live.end()
  }

  return {
    shots: SHOTS,
    update,
    set(v) {
      who = v.id
      hover = v.hover
      if (clicks >= 0 && v.n !== clicks && now >= LIVE_FROM) { going = true; start = performance.now() }
      clicks = v.n
    },
    marks: () => ({
      hub: [HUB[0], HUB[1] + 0.08, HUB[2]],
      panel: [-PX + 0.02, PY1 + 0.04, PZ],
      active: SENSORS[hover >= 0 ? hover : who].at,
      ...Object.fromEntries(SENSORS.map((s, i) => [`d${i}`, s.at])),
    }),
  }
}

export const createScene = (canvas, opts) => createFilm(canvas, {
  ...opts,
  build,
  bloom: [0.5, 0.5, 0.36],
  // the words stand on the right (on top, on narrow screens)
  frame: (wide, aspect) => (wide
    ? { x: 0.16, y: 0, spread: Math.max(1, 1.62 / aspect) }
    : { x: 0, y: -0.2, spread: Math.min(2.3, Math.max(1.1, 0.95 / aspect)) }),
})
