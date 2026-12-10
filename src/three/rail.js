import { Group, BoxGeometry, CylinderGeometry, TorusGeometry, SphereGeometry, Color } from 'three'
import { place, dynLines, smooth, COOL } from './stage.js'
import { createFilm, clamp01, lerp } from './film.js'
import { CUES, stateAt, firedAt, chargeAt, replayAt, tryAt, BLOCK } from '../lib/rail.js'

/**
 * The rail launcher story. The launcher lies along x: breech at the left,
 * muzzle at the right, its capacitor bank in front and the controller board
 * on the ground before that.
 *
 *   red    stored energy, and what it does when it is let go
 *   white  the projectile, and the controller that stays calm
 *
 * An illustration in the style of the project's miniature, not a drawing of
 * the built hardware.
 */
const RED = 0xe03a4c
const WARM = 0xf3ece2
const TAU = Math.PI * 2
const BREECH = -2.1, MUZZLE = 2.3, GROUND = -0.55
const COILS = Array.from({ length: 7 }, (_, i) => -1.65 + i * 0.55)
const HALLS = Array.from({ length: 6 }, (_, i) => -1.375 + i * 0.55)
const CAPS = Array.from({ length: 8 }, (_, i) => -1.75 + i * 0.42)
const NODES = [-1.8, -0.6, 0.6, 1.8]
const NY = 1.12
const BOARD = [-1.15, GROUND + 0.03, 1.95]

const SHOTS = [
  [0.00, [5.0, 3.1, 7.4], [0, 0.05, 0.2]],
  [0.08, [4.2, 2.7, 7.2], [0, 0.05, 0.2]],
  [0.14, [0.9, 1.6, 9.4], [0, 0.5, 0]],
  [0.37, [-0.7, 1.5, 9.2], [0, 0.5, 0]],
  [0.43, [-2.3, 1.15, 5.2], [-0.35, 0.05, 0.4]],
  [0.50, [-1.5, 0.95, 4.9], [-0.35, 0.05, 0.4]],
  [0.565, [-5.0, 0.4, 0], [-1, 0.1, 0], 0], // behind the breech, down the barrel
  [0.70, [-5.0, 0.4, 0], [-1, 0.1, 0], 0],
  [0.755, [-2.2, 0.95, 4.2], [-1.5, 0.2, 0]],
  [0.85, [1.9, 0.95, 4.2], [1.5, 0.2, 0]],
  [0.895, [-2.5, 1.0, 5.4], [-0.8, -0.15, 1.1]],
  [0.93, [-2.0, 1.0, 5.4], [-0.8, -0.15, 1.1]],
  [0.975, [0.6, 1.7, 9.2], [0, 0.5, 0]],
  [1.00, [0, 1.7, 9.6], [0, 0.5, 0]],
]

function build(k, scene) {
  const red = new Color(RED), warm = new Color(WARM), cool = new Color(COOL)
  const g = new Group()
  scene.add(g)

  // outlines that can be dimmed together when the room goes quiet
  const mats = []
  const mat = (color, o) => { const m = k.line(color, o); mats.push([m, o]); return m }
  const line = mat(COOL, 0.82), dim = mat(COOL, 0.34), faint = mat(COOL, 0.14)

  place(g, k.part(new BoxGeometry(5.0, 0.06, 1.9), dim), 0, GROUND, 0.2)
  for (const x of [-2.15, 2.15]) place(g, k.part(new BoxGeometry(0.12, 0.5, 0.9), line), x, -0.27, 0)
  for (const z of [-0.15, 0.15]) place(g, k.part(new BoxGeometry(4.6, 0.07, 0.09), line), 0.05, 0, z)

  const coils = COILS.map((x) => {
    const m = k.line(RED, 0.4)
    const coil = place(g, k.part(new TorusGeometry(0.36, 0.06, 6, 28), m, 1), x, 0, 0)
    coil.rotation.y = Math.PI / 2
    return { x, m }
  })

  // capacitor bank: each has a level that rises as it charges
  const feeds = []
  const levels = CAPS.map((x) => {
    place(g, k.part(new CylinderGeometry(0.15, 0.15, 0.5, 18), line), x, -0.27, 0.78)
    feeds.push(x, -0.02, 0.78, x, 0.06, 0.78, x, 0.06, 0.78, x, 0.06, 0.4)
    const geo = new CylinderGeometry(0.156, 0.156, 0.5, 18, 1, true)
    geo.translate(0, 0.25, 0)
    const m = k.solid(RED, 0.5)
    m.depthWrite = false
    return place(g, k.mesh(geo, m), x, -0.52, 0.78)
  })
  g.add(k.lines([...feeds, CAPS[0], 0.06, 0.4, CAPS[7], 0.06, 0.4], dim))

  // Hall sensors, one in each gap between coils
  const halls = HALLS.map((x) => {
    const m = k.solid(WARM, 0.3)
    place(g, k.mesh(new BoxGeometry(0.06, 0.05, 0.06), m), x, 0.075, 0.15)
    return { x, m }
  })

  // the controller: a small STM32 board on the ground
  const board = new Group()
  place(board, k.part(new BoxGeometry(1.1, 0.04, 0.7), line))
  const chip = k.line(WARM, 1)
  place(board, k.part(new BoxGeometry(0.28, 0.06, 0.28), chip), 0, 0.05, 0)
  const legs = []
  for (let i = 0; i < 7; i++) {
    const o = -0.105 + i * 0.035
    for (const s of [1, -1]) legs.push(o, 0.03, s * 0.14, o, 0.03, s * 0.19, s * 0.14, 0.03, o, s * 0.19, 0.03, o)
  }
  board.add(k.lines(legs, chip))
  for (const z of [-0.29, 0.29]) place(board, k.part(new BoxGeometry(0.9, 0.07, 0.06), dim), 0, 0.055, z)
  place(board, k.part(new BoxGeometry(0.14, 0.07, 0.16), line), -0.5, 0.055, 0)
  place(board, k.part(new BoxGeometry(0.06, 0.05, 0.12), dim), 0.34, 0.045, 0.05)
  place(g, board, ...BOARD)
  // its wires, back to the bank and to the sensors
  const wires = []
  for (let i = 0; i < 4; i++) {
    const x = BOARD[0] - 0.24 + i * 0.16, zb = 1.15 - i * 0.05
    wires.push(x, GROUND + 0.04, 1.65, x, GROUND + 0.04, zb)
  }
  g.add(k.lines(wires, dim))

  const shot = place(g, k.mesh(new BoxGeometry(0.3, 0.11, 0.11), k.solid(WARM, 0.8)), BREECH, 0, 0)

  // the range: ground lines running away past the muzzle
  const range = dynLines(k, g, 130)
  range.begin()
  for (let i = 0; i < 40; i++) {
    const f = (x) => 0.34 * Math.max(0, 1 - (x - 2.6) / 42) ** 2
    const x0 = 2.6 + i, x1 = x0 + 1
    for (const z of [-0.75, 1.15]) range.seg(x0, GROUND, z, x1, GROUND, z, cool, f(x0), f(x1))
    range.seg(x0, GROUND, -0.75, x0, GROUND, 1.15, cool, f(x0) * 0.6, f(x0) * 0.6)
  }
  range.end()

  const live = dynLines(k, g, 2200)
  const ring = (cx, cy, cz, r, axis, c, f, n = 40) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU
      const ca = Math.cos(a) * r, sa = Math.sin(a) * r, cb = Math.cos(b) * r, sb = Math.sin(b) * r
      if (axis === 'x') live.seg(cx, cy + ca, cz + sa, cx, cy + cb, cz + sb, c, f, f)
      else live.seg(cx + ca, cy + sa, cz, cx + cb, cy + sb, cz, c, f, f)
    }
  }
  // the dot that travels between states
  const token = place(g, k.mesh(new SphereGeometry(0.045, 14, 10), k.solid(WARM, 1)))
  const pips = NODES.map((x) => place(g, k.mesh(new SphereGeometry(0.07, 16, 12), k.solid(RED, 0)), x, NY, 0))

  // sparks thrown back from the breech when it fires (fixed directions)
  const sparks = Array.from({ length: 46 }, (_, i) => {
    const a = i * 2.39996, r = 0.35 + ((i * 7) % 11) / 11
    return [-0.5 - ((i * 5) % 7) / 5, Math.cos(a) * r, Math.sin(a) * r, 0.6 + ((i * 3) % 5) / 8]
  })

  let fired = false, since = 99, seen = -1
  let kick = 0, time = 0

  const update = ({ p, t, dt, reduce }) => {
    time = t
    /* the trigger: crossing it starts the shot's own clock. Arriving from
       further down the page, the shot has long gone. */
    const now = firedAt(fired, p)
    if (now && !fired) since = p > 0.72 || seen < 0 || reduce ? 99 : 0
    fired = now
    seen = p
    if (fired) since += dt
    kick = fired && !reduce ? Math.exp(-since * 5) : 0

    const within = (a, b, f = 0.03) => smooth(a, a + f, p) * (1 - smooth(b - f, b, p))
    const replaying = p > 0.725
    const u = replayAt(p)
    const heat = fired ? Math.exp(-since * 1.1) : 0

    /* the shot */
    let x = BREECH
    shot.visible = true
    if (fired && !replaying) {
      const hit = 0.26
      x = since < hit ? BREECH + (MUZZLE - BREECH) * (since / hit) ** 2 : MUZZLE + (since - hit) * 34
      shot.visible = since < 2.4
    } else if (replaying) {
      x = lerp(BREECH, MUZZLE + 0.5, u)
      shot.visible = p < 0.872
    }
    shot.position.x = x
    const moving = (fired && !replaying) || (replaying && u > 0 && p < 0.872)

    /* quiet: everything but the charge falls back */
    const hush = fired ? 0 : smooth(0.515, 0.56, p)
    const asleep = smooth(0.965, 0.995, p)
    const level = (1 - 0.72 * hush) * (1 - 0.45 * asleep)
    mats.forEach(([m, o]) => { m.opacity = o * level })
    range.obj.material.opacity = level

    /* stored energy */
    const charge = replaying ? (1 - u) * (p < 0.872 ? 1 : 0) : fired ? Math.max(0, 1 - since * 5) : chargeAt(p)
    const hum = reduce ? 0 : Math.sin(t * 7) * 0.06 * charge
    levels.forEach((m, i) => {
      // they fill one after the other, and drain together
      const f = replaying || fired ? charge : clamp01(charge * 2.2 - i * 0.17)
      m.visible = f > 0.01
      m.scale.y = Math.max(f, 0.01)
      m.material.opacity = 0.24 + 0.14 * f + hum
    })
    for (const c of coils) {
      const near = moving ? Math.exp(-((x - c.x) ** 2) / 0.07) : 0
      c.m.opacity = Math.min(1, (0.34 + 0.3 * charge + hum) * (1 - 0.4 * asleep) * (1 - 0.35 * hush) + near + heat * 0.7)
    }

    live.begin()

    /* the state machine, hanging above the launcher */
    const shown = Math.min(1, within(0.1, 0.53) + smooth(0.945, 0.975, p))
    const st = stateAt(p)
    token.visible = shown > 0.01
    pips.forEach((m, i) => { m.material.opacity = shown * (i === st ? (i === 3 ? 0 : 1) : 0) })
    if (shown > 0.01) {
      NODES.forEach((nx, i) => {
        ring(nx, NY, 0, 0.13, 'z', i === st ? (i === 3 ? warm : red) : cool, shown * (i === st ? 1.1 : 0.5))
        if (i) live.seg(NODES[i - 1] + 0.17, NY, 0, nx - 0.17, NY, 0, cool, shown * (i <= st ? 0.9 : 0.35), shown * (i <= st ? 0.9 : 0.35))
      })
      // the way that does not exist: straight from initialise to fire
      const arcAt = (v) => [lerp(NODES[0], NODES[2], v), NY + 0.13 + 1.6 * v * (1 - v)]
      const ask = within(0.25, 0.375) * shown
      const tr = tryAt(p)
      if (ask > 0.01) {
        for (let i = 0; i < 40; i += 2) {
          const [ax, ay] = arcAt(i / 40), [bx, by] = arcAt((i + 1) / 40)
          live.seg(ax, ay, 0, bx, by, 0, cool, ask * 0.45, ask * 0.45)
        }
        const [bx, by] = arcAt(BLOCK + 0.045)
        const bump = smooth(BLOCK * 0.86, BLOCK, tr)
        const s = 0.15 + 0.05 * bump, f = ask * (0.8 + 1.4 * bump)
        live.seg(bx - s * 0.35, by - s, 0, bx + s * 0.35, by + s, 0, red, f, f)
        for (let j = 1; j < 4; j++) ring(bx, by, 0, s * (1 + j * 0.45 * bump), 'z', red, ask * bump * (0.7 - j * 0.17), 28)
      }
      const step = smooth(0.385, 0.41, p)
      if (tr > 0.001) { const [ax, ay] = arcAt(tr); token.position.set(ax, ay, 0) }
      else token.position.set(st === 3 ? NODES[3] : lerp(NODES[0], NODES[1], step), NY, 0)
      token.material.opacity = shown
    }

    /* the moment it fires */
    if (fired && !replaying && since < 3) {
      for (let i = 0; i < 4; i++) {
        const a = since - 0.2 - i * 0.09
        if (a <= 0) continue
        ring(MUZZLE + a * 1.5, 0, 0, 0.2 + a * 3.4, 'x', i ? red : warm, Math.max(0, 1 - a / 1.1) ** 2 * 1.3, 64)
      }
      const age = since
      if (age < 0.9) {
        for (const [vx, vy, vz, sp] of sparks) {
          const d0 = age * sp * 2.6, d1 = Math.max(0, d0 - 0.22)
          const f = Math.max(0, 1 - age / 0.9) ** 1.5 * 1.6
          live.seg(BREECH + vx * d1, vy * d1 - age * age * 0.5, vz * d1, BREECH + vx * d0, vy * d0 - age * age * 0.5, vz * d0, red, f * 0.1, f)
        }
      }
      // the tracer it leaves down the range
      const from = Math.max(BREECH, x - 9)
      const f = Math.max(0, 1 - since / 2.2)
      for (const o of [-0.03, 0.03]) live.seg(from, o, 0, x, o * 0.4, 0, warm, 0, f * 1.6)
    }

    /* the replay: coils hand it on, and each sensor sees it go by */
    const slow = within(CUES.replay[0] - 0.03, CUES.replay[1] + 0.035)
    if (slow > 0.01) {
      for (let i = 1; i < 9; i++) ring(x - 0.15 - i * 0.07 * (1 + u), 0, 0, 0.06 + i * 0.006, 'x', red, slow * (u > 0.01 && u < 0.99 ? 0.9 : 0) * (1 - i / 9), 18)
      const N = 170, yb = 0.66
      let prev = null
      for (let i = 0; i <= N; i++) {
        const hx = lerp(-1.9, 2.0, i / N)
        if (hx > x) break
        let h = 0
        for (const s of HALLS) h += Math.exp(-((hx - s) ** 2) / 0.0045)
        const y = yb + h * 0.26
        const f = slow * (0.55 + 0.8 * Math.exp(-(x - hx) * 2.5))
        if (prev) live.seg(prev[0], prev[1], 0, hx, y, 0, warm, f, f)
        prev = [hx, y]
      }
      live.seg(-1.9, yb, 0, 2.0, yb, 0, cool, slow * 0.2, slow * 0.2)
    }
    halls.forEach((h) => { h.m.opacity = (0.2 + (moving ? Math.exp(-((x - h.x) ** 2) / 0.02) : 0)) * level })

    /* the storm: interference breaking around the controller, which keeps time */
    const storm = within(CUES.storm[0] - 0.03, CUES.storm[1] + 0.03)
    if (storm > 0.01) {
      for (let w = 0; w < 7; w++) {
        const v = ((reduce ? 0.4 : t * 0.3) + w / 7) % 1
        const r = 0.5 + v * 3.6, f = storm * (1 - v) ** 1.3 * Math.min(v * 6, 1) * 1.1
        let prev = null
        for (let i = 0; i <= 110; i++) {
          const a = (i / 110) * TAU
          const j = 1 + 0.05 * Math.sin(a * 23 + t * 9 + w * 2) * Math.sin(a * 7 - t * 5 + w)
          const wx = Math.cos(a) * r * j, wz = 0.1 + Math.sin(a) * r * j
          const wy = GROUND + 0.05 + 0.13 * Math.abs(Math.sin(a * 17 + t * 12 + w)) * (1 - v)
          const clear = smooth(0.62, 0.95, Math.hypot(wx - BOARD[0], (wz - BOARD[2]) * 1.25))
          if (prev) live.seg(prev[0], prev[1], prev[2], wx, wy, wz, red, f * prev[3], f * clear)
          prev = [wx, wy, wz, clear]
        }
      }
      // its clock: an even square wave above the chip
      let prev = null
      for (let i = 0; i <= 120; i++) {
        const v = i / 120, hx = BOARD[0] - 0.55 + v * 1.1
        const hi = (((v * 7 - (reduce ? 0 : t * 1.4)) % 1) + 1) % 1 < 0.5
        const y = GROUND + (hi ? 0.52 : 0.38)
        const f = storm * smooth(0, 0.15, v) * smooth(1, 0.85, v)
        if (prev && prev[1] !== y) live.seg(hx, prev[1], BOARD[2], hx, y, BOARD[2], warm, f, f)
        else if (prev) live.seg(prev[0], y, BOARD[2], hx, y, BOARD[2], warm, f, f)
        prev = [hx, y]
      }
    }
    chip.opacity = (0.5 + 0.5 * storm) * (1 - 0.75 * hush)
    live.end()
  }

  const marks = () => ({
    s0: [NODES[0], NY - 0.15, 0], s1: [NODES[1], NY - 0.15, 0], s2: [NODES[2], NY - 0.15, 0], s3: [NODES[3], NY - 0.15, 0],
    bank: [CAPS[4], -0.02, 0.78],
    hall: [-1.9, 0.66, 0],
    mcu: [BOARD[0], GROUND + 0.6, BOARD[2]],
  })
  return {
    shots: SHOTS, update, marks,
    shake: () => [Math.sin(time * 71) * 0.07 * kick, Math.cos(time * 57) * 0.05 * kick],
  }
}

export const createScene = (canvas, opts) => createFilm(canvas, {
  ...opts,
  build,
  bloom: [0.48, 0.5, 0.34],
  // the words run along the bottom (the top, on narrow screens)
  frame: (wide, aspect) => (wide
    ? { x: 0, y: 0.13, spread: Math.max(1, 1.6 / aspect) }
    : { x: 0, y: -0.19, spread: Math.min(2.3, Math.max(1.1, 1.05 / aspect)) }),
})
