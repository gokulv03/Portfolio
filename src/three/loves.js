import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BoxGeometry, CylinderGeometry,
  SphereGeometry, TorusGeometry, Vector2, Vector3, Color, WebGLRenderTarget, HalfFloatType,
} from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { makeKit, place, dynLines, smooth, COOL } from './stage.js'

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

const BUILDERS = { cricket: buildCricket }

export function createLoveScene(canvas, { kind, colors, reduce = false }) {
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
  }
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
    camera.position.set(0, dist * 0.42, dist * 0.9)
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
