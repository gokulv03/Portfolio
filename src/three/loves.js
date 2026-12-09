import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BoxGeometry, CylinderGeometry,
  SphereGeometry, TorusGeometry, Vector2, Vector3, Color, WebGLRenderTarget, HalfFloatType,
  CatmullRomCurve3,
} from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { makeKit, place, dynLines, smooth, COOL } from './stage.js'
import { carAt, leaderAt, MONZA, CORNERS, SECTORS, SPEED_TRAP } from '../lib/race.js'
import { SHOTS, FIELD, chaseAt, RALLY, POINT_AT, rallyAt } from '../lib/plays.js'

/**
 * Scenes for the personal page ("Made in Bengaluru"). Same drawing style as
 * the project miniatures (dark faces, 1px edges, glowing live parts), but each
 * scene is played by scroll: the page hands in progress 0..1 through its
 * chapter and the scene acts it out. The pointer tilts the view a little.
 */

const clamp01 = (x) => Math.min(Math.max(x, 0), 1)
const lerp = (a, b, t) => a + (b - a) * t

/* ── Cricket: an imagined chase drawn as a wagon wheel. The ground from
      above (rope, 30-yard circle, pitch); each shot flies from the bat and
      stays drawn as a spoke: fours along the grass in red, sixes over the
      rope in gold, the rest in white. Field positions are labelled by the
      page from the points in `markers`. ── */
function buildCricket(k, C) {
  const g = new Group()
  const dim = k.line(COOL, 0.26)
  const cool = k.line(COOL, 0.6)
  const RX = 2.35, RZ = 1.85
  const B = new Vector3(0, 0.02, 0.32) // the batter, at the near end

  // boundary rope, and the 30-yard circle as dashes
  const ring = (rx, rz, n, dash) => {
    const out = []
    for (let i = 0; i < n; i++) {
      if (dash && i % 2) continue
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2
      out.push(Math.cos(a0) * rx, 0, Math.sin(a0) * rz, Math.cos(a1) * rx, 0, Math.sin(a1) * rz)
    }
    return out
  }
  g.add(k.lines(ring(RX, RZ, 160, false), cool))
  g.add(k.lines(ring(RX * 0.5, RZ * 0.52, 90, true), dim))
  // the pitch and its creases
  place(g, k.part(new BoxGeometry(0.16, 0.012, 0.78), dim), 0, 0, 0)
  g.add(k.lines([-0.12, 0.008, 0.3, 0.12, 0.008, 0.3, -0.12, 0.008, -0.3, 0.12, 0.008, -0.3], dim))
  const stumps = []
  for (const z of [-0.36, 0.36]) for (const x of [-0.018, 0, 0.018]) stumps.push(x, 0, z, x, 0.09, z)
  g.add(k.lines(stumps, k.line(C.gold, 0.8)))
  // the batter: a small gold point at the crease
  place(g, k.mesh(new SphereGeometry(0.035, 12, 8), k.solid(C.gold, 1)), B.x, 0.05, B.z)

  const dir = (a) => [Math.sin((a * Math.PI) / 180), -Math.cos((a * Math.PI) / 180)]
  // distance from the batter to the rope along a direction (ellipse)
  const toRope = (dx, dz) => {
    let lo = 0, hi = 4
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2
      const x = B.x + dx * m, z = B.z + dz * m
      if ((x * x) / (RX * RX) + (z * z) / (RZ * RZ) < 1) lo = m; else hi = m
    }
    return lo
  }
  // each shot's flight, as a function of u in 0..1
  const flights = SHOTS.map((s) => {
    const [dx, dz] = dir(s.a)
    const rope = toRope(dx, dz)
    const len = s.r === 6 ? rope * 1.12 : s.r === 4 ? rope * 0.99 : rope * (s.r === 2 ? 0.72 : 0.5)
    const h = s.r === 6 ? 0.95 : 0
    return {
      runs: s.r,
      at: (u, out) => out.set(B.x + dx * len * u, 0.02 + h * 4 * u * (1 - u), B.z + dz * len * u),
    }
  })
  const colorOf = (r) => (r === 6 ? new Color(C.gold) : r === 4 ? new Color(C.acc) : new Color(0xd8d4cc))
  const spokes = dynLines(k, g, SHOTS.length * 28)
  const ball = place(g, k.mesh(new SphereGeometry(0.04, 12, 8), k.solid(C.acc, 1)))
  const landed = place(g, k.mesh(new TorusGeometry(0.06, 0.006, 4, 32), k.solid(C.gold, 1)))
  landed.rotation.x = Math.PI / 2
  const a = new Vector3(), b = new Vector3()

  // field position labels sit just inside the rope
  const markers = FIELD.map((f) => {
    const [dx, dz] = dir(f.a)
    const m = toRope(dx, dz) * 0.8
    return new Vector3(B.x + dx * m, 0, B.z + dz * m)
  })

  g.scale.setScalar(0.95)
  return {
    group: g,
    markers,
    view: { yaw: 0, pitch: 0, dist: 8.2, target: [0, 0, 0.05], h: 0.86, z: 0.5 },
    update(t, p) {
      const { i, u } = chaseAt(p)
      spokes.begin()
      for (let j = 0; j <= i; j++) {
        const f = flights[j]
        const upto = j === i ? u : 1
        const c = colorOf(f.runs)
        const segs = 26
        for (let q = 0; q < segs; q++) {
          const u0 = q / segs, u1 = (q + 1) / segs
          if (u0 >= upto) break
          f.at(u0, a); f.at(Math.min(u1, upto), b)
          const bright = j === i ? 1 : 0.55
          spokes.seg(a.x, a.y, a.z, b.x, b.y, b.z, c, bright * (0.35 + 0.65 * u0), bright * (0.35 + 0.65 * u1))
        }
      }
      spokes.end()
      const live = i >= 0 && u < 1
      ball.visible = live
      if (live) flights[i].at(u, ball.position)
      landed.visible = i >= 0 && u >= 1
      if (landed.visible) {
        flights[i].at(1, landed.position)
        landed.position.y = 0.01
        landed.scale.setScalar(1 + 0.3 * Math.sin(t * 4))
      }
    },
  }
}

/* ── Volleyball: one rally on a line-drawn court. Their serve comes over,
      we pass, set and spike it into their floor; the ball leaves a trail,
      the player who touches it lights up, the hitter jumps, and the floor
      ripples where the point lands. ── */
function buildVolley(k, C) {
  const g = new Group()
  const dim = k.line(COOL, 0.26)
  const cool = k.line(COOL, 0.65)
  const L = 2.25, Wd = 1.12

  // court, centre line, attack lines
  g.add(k.lines([
    -L, 0, -Wd, L, 0, -Wd, L, 0, -Wd, L, 0, Wd, L, 0, Wd, -L, 0, Wd, -L, 0, Wd, -L, 0, -Wd,
  ], cool))
  g.add(k.lines([0, 0, -Wd, 0, 0, Wd, -0.75, 0, -Wd, -0.75, 0, Wd, 0.75, 0, -Wd, 0.75, 0, Wd], dim))
  // net: posts, top band, mesh
  const top = 0.6, bot = 0.32
  g.add(k.lines([0, 0, -Wd - 0.12, 0, top + 0.04, -Wd - 0.12, 0, 0, Wd + 0.12, 0, top + 0.04, Wd + 0.12], cool))
  g.add(k.lines([0, top, -Wd - 0.12, 0, top, Wd + 0.12], k.line(0xffffff, 0.9)))
  const mesh = []
  for (let z = -Wd; z <= Wd + 1e-6; z += 0.1) mesh.push(0, bot, z, 0, top, z)
  for (let y = bot; y <= top + 1e-6; y += 0.07) mesh.push(0, y, -Wd, 0, y, Wd)
  g.add(k.lines(mesh, k.line(COOL, 0.16)))

  // players: rings on the floor; ours in the accent, theirs dim
  const spots = [[-1.45, -0.3], [-0.28, 0.22], [-0.32, -0.78], [-1.5, 0.6], [-0.4, 0.75], [-1.7, -0.75]]
  const them = [[2.15, 0.55], [0.4, -0.55], [0.45, 0.2], [0.42, 0.8], [1.5, -0.4], [1.55, 0.6]]
  const ours = spots.map(([x, z]) => {
    const mat = k.solid(C.acc, 0.5)
    const r = place(g, k.mesh(new TorusGeometry(0.07, 0.007, 4, 28), mat), x, 0.01, z)
    r.rotation.x = Math.PI / 2
    return { r, mat }
  })
  them.forEach(([x, z]) => {
    const r = place(g, k.mesh(new TorusGeometry(0.07, 0.006, 4, 28), k.solid(COOL, 0.35)), x, 0.01, z)
    r.rotation.x = Math.PI / 2
  })

  const ball = place(g, new Group())
  ball.add(k.mesh(new SphereGeometry(0.05, 16, 12), k.solid(C.ball, 1)))
  const band = k.mesh(new TorusGeometry(0.052, 0.005, 4, 32), k.solid(C.acc, 1))
  ball.add(band)
  const trail = dynLines(k, g, 80)
  const trailC = new Color(C.ball)
  const ripple = place(g, k.mesh(new TorusGeometry(0.1, 0.006, 4, 40), k.solid(C.ball, 1)))
  ripple.rotation.x = Math.PI / 2
  const ripple2 = place(g, k.mesh(new TorusGeometry(0.1, 0.006, 4, 40), k.solid(C.ball, 1)))
  ripple2.rotation.x = Math.PI / 2

  const flight = (r, u, out) => {
    const [x0, y0, z0] = r.from, [x1, y1, z1] = r.to
    // the spike drives down in a slight curve; the rest are lobs
    const lift = r.peak ? (r.peak - Math.max(y0, y1)) * 4 * u * (1 - u) : -0.12 * 4 * u * (1 - u)
    out.set(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + lift, z0 + (z1 - z0) * u)
  }
  const pos = new Vector3(), q0 = new Vector3(), q1 = new Vector3()
  const at = (pp, out) => {
    const { i, u } = rallyAt(pp)
    if (i < 0) return out.set(...RALLY[0].from)
    if (i >= RALLY.length) return out.set(...RALLY[RALLY.length - 1].to)
    return flight(RALLY[i], u, out)
  }
  const markers = [...RALLY.map((r) => new Vector3(...r.from)), new Vector3(...RALLY[RALLY.length - 1].to)]
  const hitter = ours[2]

  g.scale.setScalar(0.98)
  return {
    group: g,
    markers,
    view: { yaw: 0, pitch: 0, dist: 7.6, target: [0, 0.2, 0], h: 0.6, z: 0.82 },
    update(t, p) {
      const { i } = rallyAt(p)
      at(p, pos)
      ball.position.copy(pos)
      ball.rotation.set(t * 3, t * 5, 0)

      trail.begin()
      for (let n = 0; n < 70; n++) {
        const a0 = p - n * 0.0035, a1 = p - (n + 1) * 0.0035
        if (a1 < RALLY[0].start) break
        at(a0, q0); at(a1, q1)
        trail.seg(q0.x, q0.y, q0.z, q1.x, q1.y, q1.z, trailC, 1 - n / 70, 1 - (n + 1) / 70)
      }
      trail.end()

      // the player on the ball lights up; the hitter jumps for the spike
      ours.forEach((o, n) => {
        const on = (i === 1 && n === 0) || (i === 2 && n === 1) || (i === 3 && n === 2)
        o.mat.opacity = on ? 1 : 0.45
        o.r.scale.setScalar(on ? 1.35 : 1)
      })
      const jump = smooth(0.5, 0.6, p) * (1 - smooth(0.64, 0.72, p))
      hitter.r.position.y = 0.01 + jump * 0.5

      const hit = clamp01((p - POINT_AT) / 0.25)
      const end = RALLY[RALLY.length - 1].to
      ripple.visible = ripple2.visible = p >= POINT_AT
      ripple.position.set(end[0], 0.01, end[2])
      ripple2.position.set(end[0], 0.01, end[2])
      ripple.scale.setScalar(1 + hit * 4)
      ripple.material.opacity = 1 - hit
      const h2 = clamp01(hit * 1.6 - 0.3)
      ripple2.scale.setScalar(1 + h2 * 2.5)
      ripple2.material.opacity = (1 - h2) * 0.7
    },
  }
}

/* ── Formula 1: Monza, Ferrari's home, drawn as its two edges, with 44 (red)
      and 16 (yellow) racing one lap over scroll and trading the lead. ── */
function buildF1(k, C) {
  const g = new Group()
  const dim = k.line(COOL, 0.3)
  const cool = k.line(COOL, 0.7)

  const ctrl = MONZA
  const curve = new CatmullRomCurve3(ctrl.map(([x, z]) => new Vector3(x, 0, z)), true, 'centripetal')
  const N = 420
  const pts = curve.getSpacedPoints(N)
  const W = 0.075
  const edgeL = [], edgeR = [], kerb = []
  const side = (i) => {
    const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N]
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1
    return [-tz / l, tx / l]
  }
  for (let i = 0; i < N; i++) {
    const [nx, nz] = side(i), [mx, mz] = side(i + 1)
    const p0 = pts[i], p1 = pts[i + 1]
    edgeL.push(p0.x + nx * W, 0, p0.z + nz * W, p1.x + mx * W, 0, p1.z + mz * W)
    edgeR.push(p0.x - nx * W, 0, p0.z - nz * W, p1.x - mx * W, 0, p1.z - mz * W)
  }
  g.add(k.lines(edgeL, cool))
  g.add(k.lines(edgeR, cool))
  // kerbs: short ticks on the outside where the track bends hardest
  for (let i = 0; i < N; i += 4) {
    const a = side(i), b = side(i + 6)
    const bend = a[0] * b[1] - a[1] * b[0]
    if (Math.abs(bend) < 0.3) continue
    const s = bend > 0 ? -1 : 1
    const p0 = pts[i]
    kerb.push(p0.x + a[0] * W * s, 0, p0.z + a[1] * W * s, p0.x + a[0] * (W + 0.05) * s, 0, p0.z + a[1] * (W + 0.05) * s)
  }
  g.add(k.lines(kerb, k.line(C.acc, 0.35)))
  // start / finish: a chequered strip across the track
  {
    const [nx, nz] = side(0)
    const q = []
    for (let j = -3; j < 3; j++) {
      const a = (j / 3) * W, b = ((j + 1) / 3) * W
      if ((j + 3) % 2) continue
      q.push(pts[0].x + nx * a, 0.002, pts[0].z + nz * a, pts[0].x + nx * b, 0.002, pts[0].z + nz * b)
    }
    g.add(k.lines(q, k.line(0xffffff, 0.9)))
    g.add(k.lines([pts[0].x + nx * W, 0, pts[0].z + nz * W, pts[0].x - nx * W, 0, pts[0].z - nz * W], dim))
  }

  // sector lines across the track
  const tick = []
  const across = (u, w) => {
    const i = Math.round(u * N) % N
    const [nx, nz] = side(i)
    return [pts[i].x + nx * w, 0.002, pts[i].z + nz * w, pts[i].x - nx * w, 0.002, pts[i].z - nz * w]
  }
  SECTORS.forEach((u) => tick.push(...across(u, W * 1.6)))
  g.add(k.lines(tick, k.line(0xffffff, 0.7)))
  g.add(k.lines(across(SPEED_TRAP, W * 1.2), k.line(C.alt, 0.6)))

  // the lap so far: the centre line lights up behind the leader
  const lit = dynLines(k, g, N)
  const litC = new Color(C.acc)

  // points the page labels: corners (pushed off the track, away from its
  // middle), the sector starts, the speed trap and the start line
  const off = (u, d) => {
    const i = Math.round(u * N) % N
    let [nx, nz] = side(i)
    if (nx * pts[i].x + nz * pts[i].z < 0) { nx = -nx; nz = -nz }
    return new Vector3(pts[i].x + nx * d, 0, pts[i].z + nz * d)
  }
  const markers = [
    ...CORNERS.map((c) => off(c.u, 0.26)),
    off(SECTORS[0], -0.2), off(SECTORS[1], -0.2), off(0.012, -0.2),
    off(SPEED_TRAP, 0.22), off(0, 0.22),
  ]

  const cars = [
    { no: 44, color: new Color(C.acc) },
    { no: 16, color: new Color(C.alt) },
  ].map((c) => ({
    ...c,
    dot: place(g, k.mesh(new SphereGeometry(0.045, 14, 10), k.solid(c.color.getHex(), 1))),
    trail: dynLines(k, g, 60),
  }))
  const at = (u, out) => curve.getPointAt(((u % 1) + 1) % 1, out)
  const p0 = new Vector3(), p1 = new Vector3()

  g.scale.setScalar(0.95)
  return {
    group: g,
    view: { yaw: 0, pitch: 0, dist: 8.3, target: [-0.05, 0, 0.05], h: 0.8, z: 0.6 },
    markers,
    update(t, p) {
      lit.begin()
      const end = Math.min(N, Math.floor(leaderAt(p) * N))
      for (let i = 0; i < end; i++) {
        const f = 0.25 + 0.45 * (i / Math.max(end, 1))
        lit.seg(pts[i].x, 0.004, pts[i].z, pts[i + 1].x, 0.004, pts[i + 1].z, litC, f, f)
      }
      lit.end()
      cars.forEach((c, ci) => {
        const u = carAt(p, c.no) + 0.004 * Math.sin(t * 1.5 + ci)
        at(u, c.dot.position)
        c.dot.position.y = 0.03
        c.trail.begin()
        const len = 0.1 * Math.min(1, p * 12)
        for (let i = 0; i < 56; i++) {
          at(u - (len * i) / 56, p0)
          at(u - (len * (i + 1)) / 56, p1)
          c.trail.seg(p0.x, 0.03, p0.z, p1.x, 0.03, p1.z, c.color, 1 - i / 56, 1 - (i + 1) / 56)
        }
        c.trail.end()
      })
    },
  }
}

const BUILDERS = { cricket: buildCricket, volley: buildVolley, f1: buildF1 }

export function createLoveScene(canvas, { kind, colors, reduce = false, onMarkers }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)

  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 1, 0.1, 60)
  const pivot = new Group()
  scene.add(pivot)

  const buf = renderer.getDrawingBufferSize(new Vector2())
  const rt = new WebGLRenderTarget(Math.max(buf.x, 2), Math.max(buf.y, 2), { type: HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, rt)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new Vector2(buf.x, buf.y), 0.7, 0.5, 0.3)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const kit = makeKit(0x050505)
  const model = BUILDERS[kind](kit, colors)
  pivot.add(model.group)
  const view = model.view
  const target = new Vector3(...view.target)

  let progress = 0
  let px = 0, py = 0, tx = 0, ty = 0
  let running = false, visible = false, raf = 0
  const clock = { t: 0, last: 0 }

  const draw = () => {
    px += (tx - px) * 0.06
    py += (ty - py) * 0.06
    const sway = reduce ? 0 : Math.sin(clock.t * 0.3) * 0.06
    pivot.rotation.set(py * 0.08, view.yaw + sway + px * 0.2, 0)
    model.update(reduce ? 0 : clock.t, progress)
    composer.render()
    if (model.markers && onMarkers) {
      model.group.updateMatrixWorld()
      const w = canvas.clientWidth, h = canvas.clientHeight
      onMarkers(model.markers.map((m) => {
        tmp.copy(m).applyMatrix4(model.group.matrixWorld).project(camera)
        return [((tmp.x + 1) / 2) * w, ((1 - tmp.y) / 2) * h]
      }))
    }
  }
  const tmp = new Vector3()
  const loop = (now) => {
    if (!running) return
    raf = requestAnimationFrame(loop)
    clock.t += Math.min((now - clock.last) / 1000, 0.05)
    clock.last = now
    draw()
  }
  const sync = () => {
    const should = visible && !document.hidden
    if (should && !running) {
      running = true
      clock.last = performance.now()
      raf = requestAnimationFrame(loop)
    } else if (!should && running) {
      running = false
      cancelAnimationFrame(raf)
    }
  }
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    composer.setPixelRatio(renderer.getPixelRatio())
    composer.setSize(w, h)
    camera.aspect = w / h
    const dist = view.dist * Math.max(1, 1.25 / camera.aspect)
    camera.position.set(0, dist * (view.h ?? 0.42), dist * (view.z ?? 0.9))
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    if (!running) draw()
  }
  const onPointer = (e) => {
    tx = (e.clientX / window.innerWidth) * 2 - 1
    ty = (e.clientY / window.innerHeight) * 2 - 1
  }

  window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', sync)
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() }, { rootMargin: '120px' })
  io.observe(canvas)
  resize()

  return {
    setProgress(p) { progress = p; if (!running) draw() },
    dispose() {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', sync)
      ro.disconnect()
      io.disconnect()
      kit.dispose()
      bloom.dispose()
      composer.dispose()
      rt.dispose()
      renderer.dispose()
    },
  }
}
