import {
  WebGLRenderer, Scene, PerspectiveCamera, Vector2, Vector3, WebGLRenderTarget, HalfFloatType,
  BufferGeometry, BufferAttribute, DoubleSide, AdditiveBlending,
} from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { makeKit, smooth } from './stage.js'
import { createPace, paceScale } from '../lib/pace.js'

/**
 * film — what the project stories (/work/…) share: a full-screen canvas, a
 * camera that moves from shot to shot as scroll plays the page, and a render
 * loop that only runs while it can be seen. A story supplies `build`.
 *
 *   build(kit, scene) -> {
 *     shots    [[progress, position, target, aside = 1], …]; the camera eases
 *              between neighbours and rests where two are alike. `aside` is how
 *              far the picture moves over to leave room for the words (0 = none)
 *     update({ p, t, dt, reduce })   draw one frame
 *     marks()  { name: [x, y, z] }   points the page hangs its labels on
 *     shake()  optional [x, y] added to the camera
 *     set(v)   optional, takes the page's `value` (see useFilm)
 *   }
 *   frame(wide, aspect) -> { x, y, spread }   where the words leave room
 *              (fractions of the screen) and how far the camera stands back
 */
export const clamp01 = (x) => Math.min(Math.max(x, 0), 1)
export const lerp = (a, b, t) => a + (b - a) * t

export function createFilm(canvas, { build, frame, reduce = false, onFrame, bloom: glow = [0.5, 0.45, 0.35] }) {
  // edges are smoothed in the composer's own target; doing it twice costs frames
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 1, 0.1, 120)
  const rt = new WebGLRenderTarget(2, 2, { type: HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, rt)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new Vector2(2, 2), ...glow)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const k = makeKit(0x050608)
  const story = build(k, scene)
  const { shots } = story

  let progress = 0
  let W = 1, H = 1, room = { x: 0, y: 0, spread: 1 }, asideNow = null
  let px = 0, py = 0, tx = 0, ty = 0
  let running = false, visible = false, raf = 0
  const clock = { t: 0, last: 0 }
  const pos = new Vector3(), tgt = new Vector3(), tmp = new Vector3(), va = new Vector3(), vb = new Vector3()

  const shotAt = (p) => {
    let i = 0
    while (i < shots.length - 2 && p > shots[i + 1][0]) i++
    const [pa, a0, a1, a2 = 1] = shots[i], [pb, b0, b1, b2 = 1] = shots[i + 1]
    const u = smooth(pa, pb, p)
    pos.lerpVectors(va.fromArray(a0), vb.fromArray(b0), u)
    tgt.lerpVectors(va.fromArray(a1), vb.fromArray(b1), u)
    return lerp(a2, b2, u)
  }

  const draw = (dt = 0) => {
    const t = reduce ? 0.4 : clock.t
    story.update({ p: progress, t, dt, reduce })

    /* camera: the film's shot, plus a little of the pointer */
    px += (tx - px) * 0.06
    py += (ty - py) * 0.06
    const aside = shotAt(progress)
    if (aside !== asideNow) {
      asideNow = aside
      camera.setViewOffset(W, H, room.x * aside * W, room.y * aside * H, W, H)
    }
    const rel = tmp.subVectors(pos, tgt).multiplyScalar(room.spread)
    const yaw = px * 0.09 + (reduce ? 0 : Math.sin(t * 0.25) * 0.04)
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    camera.position.set(tgt.x + rel.x * cs + rel.z * sn, tgt.y + rel.y * (1 + py * 0.06), tgt.z - rel.x * sn + rel.z * cs)
    const s = story.shake?.()
    if (s) { camera.position.y += s[0]; tgt.y += s[1] }
    camera.lookAt(tgt)
    composer.render()

    if (onFrame) {
      camera.updateMatrixWorld()
      const m = story.marks(), out = {}
      for (const key in m) {
        tmp.fromArray(m[key]).project(camera)
        out[key] = [((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * H]
      }
      onFrame(out)
    }
  }

  const loop = (now) => {
    if (!running) return
    raf = requestAnimationFrame(loop)
    const gap = now - clock.last
    const dt = Math.min(gap / 1000, 0.05)
    clock.t += dt
    clock.last = now
    draw(dt)
    pace(gap)
  }
  const sync = () => {
    const should = visible && !document.hidden && !reduce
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
    W = canvas.clientWidth; H = canvas.clientHeight
    if (!W || !H) return
    // full-screen bloom: hold the pixel count to about 3.2 million
    const pr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(3.2e6 / (W * H))) * paceScale()
    renderer.setPixelRatio(pr)
    renderer.setSize(W, H, false)
    composer.setPixelRatio(pr)
    composer.setSize(W, H)
    camera.aspect = W / H
    room = frame(W > 880, camera.aspect)
    asideNow = null
    camera.updateProjectionMatrix()
    if (!running) draw()
  }
  const pace = createPace(resize)
  const onPointer = (e) => {
    if (e.pointerType === 'touch') return
    tx = (e.clientX / window.innerWidth) * 2 - 1
    ty = (e.clientY / window.innerHeight) * 2 - 1
  }

  window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', sync)
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync() })
  io.observe(canvas)
  resize()

  return {
    /* something the page decides, such as the words a story sends */
    set(v) { story.set?.(v); if (!running) draw() },
    setProgress(p) { progress = clamp01(p); if (!running) draw() },
    dispose() {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', sync)
      ro.disconnect()
      io.disconnect()
      k.dispose()
      bloom.dispose()
      composer.dispose()
      rt.dispose()
      renderer.dispose()
    },
  }
}

/* flat strips lying flat, rewritten every frame, each end with its own
   brightness: the moving current. Wider than a line, so it reads up close. */
export function dynStrips(k, parent, max, width) {
  const geo = new BufferGeometry()
  const pos = new BufferAttribute(new Float32Array(max * 18), 3)
  const col = new BufferAttribute(new Float32Array(max * 18), 3)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', col)
  const mat = k.solid(0xffffff, 1)
  mat.vertexColors = true
  mat.side = DoubleSide
  mat.blending = AdditiveBlending
  mat.depthWrite = false
  const obj = k.mesh(geo, mat)
  obj.frustumCulled = false
  parent.add(obj)
  let n = 0
  return {
    begin() { n = 0 },
    seg(x0, y0, z0, x1, y1, z1, c, f0, f1) {
      if (n + 6 > max * 6) return
      const len = Math.hypot(x1 - x0, z1 - z0) || 1
      const nx = (-(z1 - z0) / len) * width / 2, nz = ((x1 - x0) / len) * width / 2
      const put = (x, y, z, f) => { pos.setXYZ(n, x, y, z); col.setXYZ(n++, c.r * f, c.g * f, c.b * f) }
      put(x0 + nx, y0, z0 + nz, f0); put(x0 - nx, y0, z0 - nz, f0); put(x1 + nx, y1, z1 + nz, f1)
      put(x1 + nx, y1, z1 + nz, f1); put(x0 - nx, y0, z0 - nz, f0); put(x1 - nx, y1, z1 - nz, f1)
    },
    end() { pos.needsUpdate = true; col.needsUpdate = true; geo.setDrawRange(0, n) },
  }
}

/* short bright dashes running along a path */
export function flow(dyn, path, offset, color, gain, y, spacing = 0.34, len = 0.16) {
  if (gain <= 0.01) return
  let at = 0
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i], [x1, z1] = path[i + 1]
    const L = Math.hypot(x1 - x0, z1 - z0)
    if (L < 1e-5) continue
    // every dash that overlaps this segment
    for (let m = Math.floor((at - offset - len) / spacing); m * spacing + offset < at + L; m++) {
      const head = m * spacing + offset + len, tail = head - len
      const a = Math.max(tail, at), b = Math.min(head, at + L)
      if (b <= a) continue
      const ua = (a - at) / L, ub = (b - at) / L
      dyn.seg(
        x0 + (x1 - x0) * ua, y, z0 + (z1 - z0) * ua, x0 + (x1 - x0) * ub, y, z0 + (z1 - z0) * ub,
        color, ((a - tail) / len) * gain, ((b - tail) / len) * gain,
      )
    }
    at += L
  }
}
