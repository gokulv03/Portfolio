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

/**
 * Scenes for the personal page ("Made in Bengaluru"). Same drawing style as
 * the project miniatures (dark faces, 1px edges, glowing live parts), but each
 * scene is played by scroll: the page hands in progress 0..1 through its
 * chapter and the scene acts it out. The pointer tilts the view a little.
 */

const clamp01 = (x) => Math.min(Math.max(x, 0), 1)
const lerp = (a, b, t) => a + (b - a) * t

/* ── Cricket: a ball bowled down the pitch, bouncing once and taking the
      middle stump; the bails fly. Red ball, gold seam and bails. ── */
function buildCricket(k, C) {
  const g = new Group()
  const cool = k.line(COOL, 0.75)
  const dim = k.line(COOL, 0.26)
  const gold = new Color(C.gold)

  // pitch, with the bowling and popping creases at both ends
  place(g, k.part(new BoxGeometry(4.6, 0.03, 0.8), dim), 0, -0.016, 0)
  const cr = []
  for (const s of [-1, 1]) {
    cr.push(s * 1.95, 0.002, -0.42, s * 1.95, 0.002, 0.42)
    cr.push(s * 1.62, 0.002, -0.62, s * 1.62, 0.002, 0.62)
  }
  g.add(k.lines(cr, dim))

  // stumps: each in a group at its base, so it can tilt from the ground
  const stumpSet = (x, mat) => [-0.09, 0, 0.09].map((z) => {
    const s = place(g, new Group(), x, 0, z)
    place(s, k.part(new CylinderGeometry(0.024, 0.024, 0.72, 4), mat), 0, 0.36, 0)
    return s
  })
  const target = stumpSet(-1.95, cool)
  stumpSet(1.95, dim)
  place(g, k.part(new BoxGeometry(0.02, 0.02, 0.18), dim), 1.95, 0.73, 0)

  const goldSolid = k.solid(C.gold, 1)
  const bails = [-0.045, 0.045].map((z) => place(g, k.mesh(new BoxGeometry(0.022, 0.022, 0.09), goldSolid), -1.95, 0.732, z))

  // the ball: red, with a gold seam, spinning as it goes
  const ball = place(g, new Group())
  const ballMat = k.solid(C.acc, 1)
  ball.add(k.mesh(new SphereGeometry(0.075, 20, 14), ballMat))
  const seam = k.mesh(new TorusGeometry(0.077, 0.006, 4, 40), k.solid(C.gold, 1))
  seam.rotation.y = Math.PI / 2
  ball.add(seam)

  const trail = dynLines(k, g, 36)
  const red = new Color(C.acc)

  // release, bounce, the top of the stumps
  const R = [1.75, 1.05, 0.06], B = [-0.5, 0.075, 0.01], H = [-1.95, 0.5, 0]
  const at = (p, out) => {
    if (p < 0.12) { out.set(...R); return }
    if (p < 0.58) {
      const u = (p - 0.12) / 0.46
      out.set(lerp(R[0], B[0], u), lerp(R[1], B[1], Math.pow(u, 1.7)), lerp(R[2], B[2], u))
      return
    }
    if (p < 0.8) {
      const u = (p - 0.58) / 0.22
      out.set(lerp(B[0], H[0], u), B[1] + (H[1] - B[1]) * Math.sin((u * Math.PI) / 2), lerp(B[2], H[2], u))
      return
    }
    const u = (p - 0.8) / 0.2
    out.set(H[0] - u * 0.9, H[1] + u * 0.25 - u * u * 0.5, H[2] + u * 0.35)
  }
  const pos = new Vector3()
  const prev = new Vector3()

  g.scale.setScalar(0.92)
  return {
    group: g,
    view: { yaw: -0.42, pitch: 0, dist: 7.2, target: [0, 0.25, 0] },
    update(t, p) {
      at(p, pos)
      ball.position.copy(pos)
      ball.rotation.z = -t * 7
      ballMat.opacity = p < 0.12 ? 0.35 + 0.65 * (p / 0.12) : 1 - smooth(0.9, 1, p) * 0.7

      trail.begin()
      if (p > 0.13) {
        let last = null
        for (let i = 0; i <= 30; i++) {
          const q = p - i * 0.011
          if (q < 0.12) break
          at(q, prev)
          if (last) trail.seg(last.x, last.y, last.z, prev.x, prev.y, prev.z, red, 1 - (i - 1) / 30, 1 - i / 30)
          last = last || new Vector3()
          last.copy(prev)
        }
      }
      trail.end()

      // impact: the middle stump goes back, the off stump wobbles, bails fly
      const hit = smooth(0.79, 0.93, p)
      target[1].rotation.z = hit * 0.55
      target[0].rotation.z = hit * 0.18
      target[0].rotation.x = -hit * 0.12
      target[2].rotation.x = hit * 0.08
      const b = clamp01((p - 0.79) / 0.21)
      bails.forEach((bail, i) => {
        const side = i ? 1 : -1
        bail.position.set(-1.95 - b * 0.75, Math.max(0.732 + 1.25 * b - 1.6 * b * b, 0.012), side * (0.045 + b * 0.45))
        bail.rotation.set(b * 6 * side, b * 4, b * 9)
      })
      goldSolid.color.copy(gold).multiplyScalar(1 + 0.6 * hit * (1 - b))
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

const BUILDERS = { cricket: buildCricket, f1: buildF1 }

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
