import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BoxGeometry, CylinderGeometry,
  Vector2, Vector3, Color, WebGLRenderTarget, HalfFloatType, BufferGeometry, BufferAttribute, DoubleSide, AdditiveBlending,
} from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { makeKit, place, dynLines, smooth, COOL } from './stage.js'
import { CUES, cycleAt, layoutAt, filterAt, loopPath, areaOf, CAREFUL, CARELESS, VIN, SW } from '../lib/buck.js'

/**
 * The buck converter story: one board, one camera, played by scroll.
 *
 *   red    current that jumps (the switched loop) and the noise it makes
 *   white  current that never stops (the inductor and the load)
 *
 * The circuit, part count per block and loop are those of the thesis design;
 * the board drawing itself is an illustration. Shared timing and geometry live
 * in src/lib/buck.js, so the words on the page always match the picture.
 */
const RED = 0xe03a4c
const WARM = 0xf3ece2
const TOP = 0.035
const Y = TOP + 0.006
const clamp01 = (x) => Math.min(Math.max(x, 0), 1)
const lerp = (a, b, t) => a + (b - a) * t

/* a flat copper track that can be reshaped every frame */
function ribbon(k, parent, color, width, maxSegs = 28) {
  const geo = new BufferGeometry()
  const attr = new BufferAttribute(new Float32Array(maxSegs * 18), 3)
  geo.setAttribute('position', attr)
  const mat = k.solid(color, 0.3)
  mat.side = DoubleSide
  mat.depthWrite = false
  const obj = k.mesh(geo, mat)
  obj.frustumCulled = false
  parent.add(obj)
  return {
    obj, mat,
    set(path, y) {
      let n = 0
      for (let i = 0; i < path.length - 1 && i < maxSegs; i++) {
        const [x0, z0] = path[i], [x1, z1] = path[i + 1]
        const len = Math.hypot(x1 - x0, z1 - z0) || 1
        const nx = (-(z1 - z0) / len) * width / 2, nz = ((x1 - x0) / len) * width / 2
        const v = [x0 + nx, z0 + nz, x0 - nx, z0 - nz, x1 + nx, z1 + nz, x1 + nx, z1 + nz, x0 - nx, z0 - nz, x1 - nx, z1 - nz]
        for (let j = 0; j < 6; j++) attr.setXYZ(n++, v[j * 2], y, v[j * 2 + 1])
      }
      attr.needsUpdate = true
      geo.setDrawRange(0, n)
    },
  }
}

/* flat strips lying on the board, rewritten every frame, each end with its own
   brightness: the moving current. Wider than a line, so it reads up close. */
function dynStrips(k, parent, max, width) {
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
function flow(dyn, path, offset, color, gain, y, spacing = 0.34, len = 0.16) {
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

const rect = (x, z, w, d, y) => [
  x - w / 2, y, z - d / 2, x + w / 2, y, z - d / 2, x + w / 2, y, z - d / 2, x + w / 2, y, z + d / 2,
  x + w / 2, y, z + d / 2, x - w / 2, y, z + d / 2, x - w / 2, y, z + d / 2, x - w / 2, y, z - d / 2,
]

/* one board. `op` scales every outline, so a whole board can fade in. */
function makeBoard(k) {
  const g = new Group()
  const mats = []
  const mat = (color, o) => { const m = k.line(color, o); mats.push([m, o]); return m }
  const cool = mat(COOL, 0.82), dim = mat(COOL, 0.34), faint = mat(COOL, 0.12), red = mat(RED, 1), redDim = mat(RED, 0.45)

  place(g, k.part(new BoxGeometry(3.4, 0.07, 2.4), cool))

  // the ground plane's stitching vias, and the mounting holes
  const vias = []
  for (let i = 0; i < 17; i++) for (let j = 0; j < 12; j++) {
    const x = -1.6 + i * 0.2, z = -1.1 + j * 0.2
    vias.push(x - 0.012, Y, z, x + 0.012, Y, z, x, Y, z - 0.012, x, Y, z + 0.012)
  }
  g.add(k.lines(vias, faint))
  for (const x of [-1.56, 1.56]) for (const z of [-1.06, 1.06]) {
    const c = []
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.2832, b = ((i + 1) / 16) * 6.2832
      c.push(x + Math.cos(a) * 0.06, Y, z + Math.sin(a) * 0.06, x + Math.cos(b) * 0.06, Y, z + Math.sin(b) * 0.06)
    }
    g.add(k.lines(c, dim))
  }

  // converter IC (SO-20, the switch is inside) with its leads
  place(g, k.part(new BoxGeometry(0.64, 0.12, 0.34), red), -0.15, TOP + 0.07, -0.1)
  const leads = []
  for (let i = 0; i < 10; i++) {
    const x = -0.42 + i * 0.06
    for (const s of [1, -1]) {
      const z = -0.1 + s * 0.17
      leads.push(x, TOP + 0.06, z, x, TOP + 0.06, z + s * 0.04, x, TOP + 0.06, z + s * 0.04, x, Y, z + s * 0.06, x, Y, z + s * 0.06, x, Y, z + s * 0.1)
    }
  }
  g.add(k.lines(leads, redDim))

  // power inductor: a shielded block with its round core on top
  place(g, k.part(new BoxGeometry(0.62, 0.28, 0.62), cool), 0.72, TOP + 0.14, -0.1)
  place(g, k.part(new CylinderGeometry(0.22, 0.22, 0.02, 28), dim), 0.72, TOP + 0.29, -0.1)
  // bulk and output capacitors, with the vent cross on their lids
  for (const [x, z] of [[-0.82, -0.8], [-0.34, -0.8], [1.28, -0.5], [1.28, 0.34]]) {
    place(g, k.part(new CylinderGeometry(0.19, 0.19, 0.5, 18), cool), x, TOP + 0.25, z)
    const v = TOP + 0.502
    g.add(k.lines([x - 0.1, v, z, x + 0.1, v, z, x, v, z - 0.1, x, v, z + 0.1], dim))
  }
  for (const x of [-1.56, 1.56]) place(g, k.part(new BoxGeometry(0.2, 0.22, 0.56), cool), x, TOP + 0.11, 0) // terminals
  for (const [x, z] of [[0.3, -0.62], [0.46, -0.62], [0.3, -0.8], [0.46, -0.8], [0.72, -0.7], [0.72, -0.84], [0.05, -0.62], [0.05, -0.8]])
    place(g, k.part(new BoxGeometry(0.1, 0.05, 0.06), dim), x, TOP + 0.025, z)

  // the two parts whose place decides the loop
  const cin = place(g, k.part(new BoxGeometry(0.14, 0.09, 0.2), cool))
  const diode = place(g, k.part(new BoxGeometry(0.24, 0.12, 0.28), cool))

  // the input filter: two inductors and their capacitors. Its pads stay on
  // the board while it is away.
  const filter = new Group()
  const F = [[-1.2, -0.3, 0.34, 0.3], [-1.2, 0.3, 0.34, 0.3]]
  for (const [x, z, w, d] of F) {
    place(filter, k.part(new BoxGeometry(w, 0.16, d), cool), x, TOP + 0.08, z)
    g.add(k.lines(rect(x, z, w + 0.06, d + 0.06, Y), faint))
  }
  for (const x of [-1.4, -0.95]) {
    place(filter, k.part(new BoxGeometry(0.08, 0.07, 0.16), cool), x, TOP + 0.035, 0)
    g.add(k.lines(rect(x, 0, 0.12, 0.2, Y), faint))
  }
  g.add(filter)

  const loop = ribbon(k, g, RED, 0.034)
  return {
    group: g, filter,
    /* s: 1 = careful layout, 0 = careless */
    setLayout(s) {
      const c = [lerp(CARELESS.cin[0], CAREFUL.cin[0], s), lerp(CARELESS.cin[1], CAREFUL.cin[1], s)]
      const d = [lerp(CARELESS.diode[0], CAREFUL.diode[0], s), lerp(CARELESS.diode[1], CAREFUL.diode[1], s)]
      cin.position.set(c[0], TOP + 0.045, c[1])
      diode.position.set(d[0], TOP + 0.06, d[1])
      const path = loopPath(s)
      loop.set(path, Y)
      return { path, c, d }
    },
    loop,
    setOpacity(o) { mats.forEach(([m, base]) => { m.opacity = base * o }) },
  }
}

/* the camera: [progress, position, target]; it eases from one to the next
   and rests where two neighbours are alike */
const SHOTS = [
  [0.00, [4.3, 4.5, 6.1], [0, -0.05, 0]],
  [0.10, [3.7, 3.9, 5.5], [0, -0.05, 0]],
  [0.18, [2.6, 1.9, 4.8], [0.3, 0.42, 0]],
  [0.31, [1.4, 1.9, 5.1], [0.3, 0.42, 0]],
  [0.37, [0.5, 2.5, 2.5], [-0.15, 0, 0.25]],
  [0.45, [-0.5, 2.5, 2.5], [-0.15, 0, 0.25]],
  [0.53, [-0.9, 3.5, 4.3], [-0.12, 0.1, 0.4]],
  [0.63, [0.3, 3.5, 4.3], [-0.12, 0.1, 0.4]],
  [0.71, [-5.6, 2.1, -2.0], [-1.2, 0.15, 0]],
  [0.82, [-5.8, 1.9, -1.5], [-1.2, 0.15, 0]],
  [0.92, [5.2, 6.4, 6.4], [0, 0, -1.4]],
  [1.00, [5.6, 6.0, 6.0], [0, 0, -1.4]],
]
const va = new Vector3(), vb = new Vector3()
function shotAt(p, pos, tgt) {
  let i = 0
  while (i < SHOTS.length - 2 && p > SHOTS[i + 1][0]) i++
  const [pa, a0, a1] = SHOTS[i], [pb, b0, b1] = SHOTS[i + 1]
  const u = smooth(pa, pb, p)
  pos.lerpVectors(va.fromArray(a0), vb.fromArray(b0), u)
  tgt.lerpVectors(va.fromArray(a1), vb.fromArray(b1), u)
}

/* points the page hangs its labels on */
const MARKS = (careful) => ({
  switch: [-0.15, TOP + 0.16, -0.1],
  inductor: [0.72, TOP + 0.34, -0.1],
  cin: [careful.c[0], TOP + 0.17, careful.c[1]],
  diode: [careful.d[0], TOP + 0.2, careful.d[1]],
  high: [1.12, 1.06, -0.5],
  low: [1.12, 0.66, -0.5],
  filter: [-1.2, TOP + 0.24, 0.3],
  careful: [1.8, 0, 0.5],
  careless: [1.8, 0, -2.45],
})

export function createBuckScene(canvas, { reduce = false, onFrame } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 1, 0.1, 80)
  const rt = new WebGLRenderTarget(2, 2, { type: HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, rt)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new Vector2(2, 2), 0.5, 0.45, 0.35)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const k = makeKit(0x050608)
  const red = new Color(RED), warm = new Color(WARM), cool = new Color(COOL)
  const mix = new Color()

  const main = makeBoard(k)
  scene.add(main.group)
  const twin = makeBoard(k) // the careless one, behind the careful one at the end
  twin.group.position.z = -2.95
  twin.setLayout(0)
  twin.loop.mat.opacity = 0
  scene.add(twin.group)

  // where the parts belong, left on the board when they are moved away
  const ghostMat = k.line(COOL, 0)
  scene.add(k.lines([...rect(...CAREFUL.cin, 0.18, 0.24, Y), ...rect(...CAREFUL.diode, 0.28, 0.32, Y)], ghostMat))

  const live = dynLines(k, scene, 900)
  live.obj.renderOrder = 2
  const amps = dynStrips(k, scene, 260, 0.026)

  // supply leads, running off to whatever powers the board
  const cable = k.line(COOL, 0.3)
  scene.add(k.lines([-1.66, 0.13, -0.16, -5.2, 0.13, -0.16, -1.66, 0.13, 0.16, -5.2, 0.13, 0.16], cable))

  const baseArea = areaOf(loopPath(1)), worstArea = areaOf(loopPath(0))
  const G = 0.78 // the return copper at the board's front edge
  const outPath = [[SW[0], SW[1]], [0.34, SW[1]], [0.34, -0.1], [1.46, -0.1]]
  const inPath = [[-1.46, -0.1], [-0.66, -0.1], [-0.66, VIN[1]], VIN, [VIN[0], 0], [SW[0], 0], SW]

  let progress = 0
  let W = 1, H = 1, spread = 1
  let px = 0, py = 0, tx = 0, ty = 0
  let running = false, visible = false, raf = 0
  const clock = { t: 0, last: 0 }
  const pos = new Vector3(), tgt = new Vector3(), tmp = new Vector3()

  const draw = () => {
    const p = progress, t = reduce ? 0.4 : clock.t
    const within = (a, b, f = 0.03) => smooth(a, a + f, p) * (1 - smooth(b - f, b, p))

    /* layout and filter */
    const s = layoutAt(p)
    const { path, c, d } = main.setLayout(s)
    const open = (areaOf(path) - baseArea) / (worstArea - baseArea) // 0 careful, 1 careless
    const f = filterAt(p)
    main.filter.visible = f > 0.001
    main.filter.position.y = (1 - f) * 1.5
    ghostMat.opacity = 0.5 * (1 - s)

    /* which way the current is going */
    const inCycle = within(CUES.cycle[0] - 0.03, CUES.cycle[1] + 0.02)
    const cyc = cycleAt(p)
    const hot = within(CUES.loop[0] - 0.02, CUES.ruin[1] + 0.02)
    const calm = 1 - Math.max(inCycle, hot) // title, filter and ending: everything idles along

    live.begin()
    amps.begin()
    const off = reduce ? 0 : t * 0.55
    // the load's current: always there
    flow(amps, outPath, off, warm, 0.95 * Math.max(inCycle, calm * 0.5), Y + 0.004)
    if (inCycle > 0.01) {
      flow(amps, inPath, off, red, inCycle * (cyc.on ? 1.5 : 0), Y + 0.004)
      const back = [[1.46, 0.12], [1.46, G], [d[0], G], d, [d[0], SW[1]], SW]
      flow(amps, back, off, warm, inCycle * (cyc.on ? 0 : 0.95), Y + 0.004)
    }
    // the switched loop
    const loopOn = Math.max(hot, calm * 0.55)
    flow(amps, path, off * 1.6, red, loopOn * 1.7, Y + 0.005, 0.26, 0.18)
    const beat = reduce ? 0.6 : 0.5 + 0.5 * Math.sin(t * 5)
    main.loop.mat.opacity = 0.1 + 0.16 * calm + hot * (0.2 + 0.1 * beat)

    // what it radiates: copies of the loop lifting off it, more from a bigger one
    if (hot > 0.01) {
      let mx = 0, mz = 0
      path.forEach(([x, z]) => { mx += x / path.length; mz += z / path.length })
      const amount = 0.16 + 0.84 * open
      for (let i = 0; i < 7; i++) {
        const u = ((reduce ? 0.3 : t * 0.22) + i / 7) % 1
        const grow = 1 + u * 0.5 * amount, y = Y + u * (0.3 + 0.8 * open)
        const g = hot * amount * Math.pow(1 - u, 1.6) * Math.min(u * 8, 1) * 0.75
        for (let j = 0; j < path.length - 1; j++) {
          const [x0, z0] = path[j], [x1, z1] = path[j + 1]
          live.seg(mx + (x0 - mx) * grow, y, mz + (z0 - mz) * grow, mx + (x1 - mx) * grow, y, mz + (z1 - mz) * grow, red, g, g)
        }
      }
    }

    // the switch node's voltage, drawn above the chip like a scope trace:
    // scroll moves time through it
    if (inCycle > 0.01) {
      const N = 180, x0 = -1.25, x1 = 1.05, z = -0.5, lo = 0.66, hi = 1.06, show = 2.6
      // the two levels, just behind the trace so they never cover it
      live.seg(x0, lo, z - 0.01, x1, lo, z - 0.01, cool, inCycle * 0.12, inCycle * 0.25)
      live.seg(x0, hi, z - 0.01, x1, hi, z - 0.01, cool, inCycle * 0.12, inCycle * 0.25)
      let prev = null
      for (let i = 0; i <= N; i++) {
        const u = i / N, cy = cyc.n - (1 - u) * show
        const x = x0 + (x1 - x0) * u
        if (cy < 0) { prev = null; continue }
        const on = cy - Math.floor(cy) < 0.5
        const y = on ? hi : lo
        const b = inCycle * smooth(0, 0.35, u) * (i > N - 2 ? 1.8 : 1)
        if (prev) {
          const col = on ? red : warm, w = b * (on ? 1.2 : 0.6)
          if (prev.y !== y) live.seg(x, prev.y, z, x, y, z, red, b, b)
          live.seg(prev.y !== y ? x : prev.x, y, z, x, y, z, col, w, w)
        }
        prev = { x, y }
      }
    }

    // noise running back down the supply, and the filter standing in its way
    const noisy = within(CUES.filter[0] - 0.03, CUES.filter[1] + 0.04)
    cable.opacity = 0.12 + 0.3 * noisy
    if (noisy > 0.01) {
      const N = 230, xr = -0.72, xl = -4.4
      let prev = null
      for (let i = 0; i <= N; i++) {
        const x = xr + (xl - xr) * (i / N)
        // ahead of the filter it is untouched; past it, a hundredth is left
        const past = smooth(-1.05, -1.4, x) * f
        const a = 0.2 * (1 - 0.99 * past) * smooth(xr, xr - 0.15, x)
        const y = 0.36 + a * Math.sin(x * 26 + t * 9) * (0.72 + 0.28 * Math.sin(x * 7.3 + t * 3.1))
        const g = noisy * smooth(xl, xl + 1.7, x)
        if (prev) {
          mix.copy(red).lerp(warm, past)
          const b = g * lerp(1.5, 0.5, past)
          live.seg(prev.x, prev.y, 0, x, y, 0, mix, b, b)
        }
        prev = { x, y }
      }
    }
    live.end()
    amps.end()

    /* the second board */
    const two = smooth(0.84, 0.91, p)
    twin.group.visible = two > 0.001
    twin.setOpacity(two)
    twin.loop.mat.opacity = two * (0.45 + 0.2 * beat)

    /* camera: the film's shot, plus a little of the pointer */
    px += (tx - px) * 0.06
    py += (ty - py) * 0.06
    shotAt(p, pos, tgt)
    const rel = tmp.subVectors(pos, tgt).multiplyScalar(spread)
    const yaw = px * 0.09 + (reduce ? 0 : Math.sin(t * 0.25) * 0.04)
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    camera.position.set(tgt.x + rel.x * cs + rel.z * sn, tgt.y + rel.y * (1 + py * 0.06), tgt.z - rel.x * sn + rel.z * cs)
    camera.lookAt(tgt)
    composer.render()

    if (onFrame) {
      camera.updateMatrixWorld()
      const m = MARKS({ c, d }), out = {}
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
    clock.t += Math.min((now - clock.last) / 1000, 0.05)
    clock.last = now
    draw()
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
    const pr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(3.2e6 / (W * H)))
    renderer.setPixelRatio(pr)
    renderer.setSize(W, H, false)
    composer.setPixelRatio(pr)
    composer.setSize(W, H)
    camera.aspect = W / H
    // the words sit on the left (above, on narrow screens), so the picture's
    // centre moves to the space they leave
    const wide = W > 880
    spread = wide ? Math.max(1, 1.55 / camera.aspect) : Math.min(2, Math.max(1.15, 0.95 / camera.aspect))
    camera.setViewOffset(W, H, wide ? -W * 0.2 : 0, wide ? 0 : -H * 0.21, W, H)
    camera.updateProjectionMatrix()
    if (!running) draw()
  }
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
