import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BoxGeometry, CylinderGeometry,
  SphereGeometry, TorusGeometry, Vector2, Vector3, Color, WebGLRenderTarget, HalfFloatType,
  CatmullRomCurve3, BufferGeometry, BufferAttribute, ShaderMaterial, Points, AdditiveBlending,
} from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { makeKit, place, dynLines, smooth, COOL } from './stage.js'
import { carAt, leaderAt, MONZA, CORNERS, SECTORS, SPEED_TRAP } from '../lib/race.js'
import { RALLY, POINT_AT, rallyAt } from '../lib/plays.js'
import { HOME, PLACES, tripAt } from '../lib/travel.js'
import { COAST } from '../lib/coast.js'

/**
 * Scenes for the personal page ("Made in Bengaluru"). Same drawing style as
 * the project miniatures (dark faces, 1px edges, glowing live parts), but each
 * scene is played by scroll: the page hands in progress 0..1 through its
 * chapter and the scene acts it out. The pointer tilts the view a little.
 */

const clamp01 = (x) => Math.min(Math.max(x, 0), 1)
const lerp = (a, b, t) => a + (b - a) * t

/* ── Cricket, as a drone show: a fleet of lights lifts off a launch grid,
      hangs in the sky like stars, then becomes the batter himself, in
      two of his moments: the cover drive, side-on with the high front
      elbow, and the celebration, seen from behind with arms flung up, bat
      to the sky and 18 across his back. Each drone flies its own curved
      path with a staggered start, the way real shows re-form. ── */
const SHOW = [
  { at: 0.04, to: 0.16 }, // lift off into the sky
  { at: 0.22, to: 0.38 }, // the cover drive
  { at: 0.56, to: 0.72 }, // the celebration
]

// fill a shape drawn on a 2D canvas with evenly spaced drones; the canvas's
// red, green and blue channels pick each drone's colour
function sampleShape(draw, n, { W = 360, H = 260, w = 4.6, y0 = 0.1 } = {}) {
  const cv = document.createElement('canvas')
  cv.width = W; cv.height = H
  const cx = cv.getContext('2d', { willReadFrequently: true })
  draw(cx, W, H)
  const img = cx.getImageData(0, 0, W, H).data
  const inside = (x, y) => img[(y * W + x) * 4 + 3] > 100
  let lo = 1, hi = 40, pts = []
  const grid = (step) => {
    const out = []
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2 + ((Math.round(y / step) % 2) * step) / 2; x < W; x += step) {
        const xi = x | 0, yi = y | 0
        if (inside(xi, yi)) out.push([xi, yi])
      }
    }
    return out
  }
  for (let i = 0; i < 22; i++) {
    const m = (lo + hi) / 2
    const g = grid(m)
    if (g.length >= n) { lo = m; pts = g } else hi = m
  }
  if (pts.length < n) pts = grid(lo)
  // drop extras evenly
  const keep = []
  for (let i = 0; i < n; i++) keep.push(pts[Math.floor((i * pts.length) / n)] || pts[i % pts.length])
  const s = w / W
  const tone = (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H || !inside(x, y)) return -1
    const k = (y * W + x) * 4
    return (img[k] > 128 ? 1 : 0) + (img[k + 1] > 128 ? 2 : 0) + (img[k + 2] > 128 ? 4 : 0)
  }
  return keep.map(([x, y]) => {
    const k = (y * W + x) * 4
    const t0 = tone(x, y), R = 4
    const edge = [[R, 0], [-R, 0], [0, R], [0, -R], [3, 3], [-3, 3], [3, -3], [-3, -3]].some(([dx, dy]) => tone(x + dx, y + dy) !== t0)
    return { x: (x - W / 2) * s, y: (H / 2 - y) * s + y0, z: (Math.random() - 0.5) * 0.12, r: img[k], g: img[k + 1], b: img[k + 2], edge }
  })
}

function buildCricket(k, C) {
  const g = new Group()
  const N = window.innerWidth < 700 ? 1300 : 2100
  // drone lights run brighter than the page's red and gold, as LEDs in a night sky do
  const red = new Color(0xff2f45).multiplyScalar(1.25), gold = new Color(0xffc861).multiplyScalar(1.2)
  const white = new Color(0xfff1dc), star = new Color(0xcfc6ff)

  // formations: positions and colours per drone
  const F = []
  const set = (fn) => {
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      const [x, y, z, c] = fn(i)
      pos.set([x, y, z], i * 3)
      col.set([c.r, c.g, c.b], i * 3)
    }
    F.push({ pos, col })
  }
  const rnd = (() => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 2147483647) })()

  // 0: the launch grid on the ground
  const cols = Math.ceil(Math.sqrt(N * 2.6)), rows = Math.ceil(N / cols)
  set((i) => {
    const cx = i % cols, cz = Math.floor(i / cols)
    return [(cx / (cols - 1) - 0.5) * 5.2, -1.55, (cz / Math.max(rows - 1, 1) - 0.5) * 2.0, white]
  })
  // 1: the sky, like stars
  set(() => [(rnd() - 0.5) * 4.6, -0.9 + rnd() * 2.7, (rnd() - 0.5) * 2.2, rnd() < 0.12 ? gold : star])
  // the figures: red shirt (red channel), white pads and trousers (green),
  // gold bat, grille and number (blue), skin (red + green). Drones on an
  // outline or a colour boundary burn brighter, the rest sit back, which
  // is what gives a drone portrait its line
  const limb = (cx, pts, width, style) => {
    cx.strokeStyle = style; cx.lineWidth = width; cx.lineCap = 'round'; cx.lineJoin = 'round'
    cx.beginPath(); cx.moveTo(...pts[0]); pts.slice(1).forEach((q) => cx.lineTo(...q)); cx.stroke()
  }
  const dot = (cx, x, y, r, style) => { cx.fillStyle = style; cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.fill() }
  const RED = '#f00', WHITE = '#0f0', GOLD = '#00f', SKIN = '#ff0'
  const FIG = { W: 280, H: 380, w: 2.85, y0: 0.05 }
  const skin = new Color(0xffb27a)
  const tint = (d) => {
    const c = d.r > 128 && d.g > 128 ? skin : d.b > 128 ? gold : d.g > 128 ? white : red
    return c.clone().multiplyScalar(d.edge ? 1.3 : 0.62)
  }

  // 2: the cover drive, side-on, leaning into it towards the left
  const drive = sampleShape((cx) => {
    // back leg braced, toe down; front leg striding out, knee bent over the ball
    limb(cx, [[182, 220], [210, 288]], 23, WHITE)
    limb(cx, [[210, 288], [232, 350]], 18, WHITE)
    limb(cx, [[226, 354], [252, 362]], 11, WHITE)
    limb(cx, [[160, 220], [112, 276]], 25, WHITE)
    limb(cx, [[112, 276], [102, 350]], 19, WHITE)
    limb(cx, [[104, 356], [72, 360]], 12, WHITE)
    // torso, leaning forward, back curved
    cx.fillStyle = RED
    cx.beginPath()
    cx.moveTo(126, 112)
    cx.quadraticCurveTo(160, 104, 176, 132)
    cx.quadraticCurveTo(194, 176, 188, 222)
    cx.lineTo(150, 228)
    cx.quadraticCurveTo(126, 182, 112, 136)
    cx.closePath(); cx.fill()
    // helmet with its peak, and the gold grille over the face
    dot(cx, 116, 90, 19, RED)
    cx.beginPath(); cx.moveTo(100, 80); cx.lineTo(82, 90); cx.lineTo(100, 92); cx.closePath(); cx.fill()
    limb(cx, [[98, 96], [100, 108], [114, 114]], 5, GOLD)
    // the high front elbow, the back arm, gloves together on the handle
    limb(cx, [[124, 124], [94, 140]], 13, RED)
    limb(cx, [[94, 140], [92, 192]], 11, SKIN)
    limb(cx, [[150, 126], [134, 168]], 12, RED)
    limb(cx, [[134, 168], [98, 196]], 10, SKIN)
    dot(cx, 94, 198, 9, WHITE)
    // the bat, angled down past the front pad
    limb(cx, [[94, 204], [86, 230]], 6, GOLD)
    limb(cx, [[86, 230], [58, 314]], 17, GOLD)
  }, N, FIG)
  set((i) => { const d = drive[i]; return [d.x - 0.15, d.y, d.z, tint(d)] })

  // 3: the celebration, from behind: arms up, bat to the sky, 18 on his back
  const sans = getComputedStyle(document.documentElement).getPropertyValue('--display').trim() || 'sans-serif'
  const cheer = sampleShape((cx) => {
    // legs apart, planted
    limb(cx, [[124, 262], [116, 312]], 22, WHITE)
    limb(cx, [[116, 312], [110, 354]], 18, WHITE)
    limb(cx, [[158, 262], [166, 312]], 22, WHITE)
    limb(cx, [[166, 312], [174, 354]], 18, WHITE)
    dot(cx, 106, 358, 9, WHITE); dot(cx, 178, 358, 9, WHITE)
    // shirt: sloped shoulders, tapering to the waist
    cx.fillStyle = RED
    cx.beginPath()
    cx.moveTo(128, 128)
    cx.quadraticCurveTo(104, 132, 96, 150)
    cx.lineTo(104, 182)
    cx.quadraticCurveTo(108, 226, 110, 266)
    cx.lineTo(172, 266)
    cx.quadraticCurveTo(174, 226, 178, 182)
    cx.lineTo(186, 150)
    cx.quadraticCurveTo(178, 132, 154, 128)
    cx.closePath(); cx.fill()
    // head, helmet off for the moment
    dot(cx, 141, 108, 18, SKIN)
    // left arm thrown up and out, fist clenched; red sleeve, then forearm
    limb(cx, [[102, 146], [82, 124]], 20, RED)
    limb(cx, [[82, 124], [66, 106], [52, 68]], 12, SKIN)
    dot(cx, 50, 60, 10, SKIN)
    // right arm up, bat held high to the sky
    limb(cx, [[180, 146], [200, 124]], 20, RED)
    limb(cx, [[200, 124], [214, 106], [224, 70]], 12, SKIN)
    dot(cx, 225, 64, 9, WHITE)
    limb(cx, [[226, 60], [232, 36]], 6, GOLD)
    limb(cx, [[232, 36], [252, -30]], 18, GOLD)
    // the number on the back of his shirt
    cx.fillStyle = GOLD
    cx.textAlign = 'center'; cx.textBaseline = 'middle'
    cx.font = `700 84px ${sans}`
    cx.fillText('18', 141, 200)
  }, N, FIG)
  set((i) => { const d = cheer[i]; return [d.x, d.y, d.z, tint(d)] })

  // each drone's personality: start delay, flight lift, twinkle phase
  const delay = new Float32Array(N), lift = new Float32Array(N), phase = new Float32Array(N)
  for (let i = 0; i < N; i++) { delay[i] = rnd() * 0.45; lift[i] = 0.2 + rnd() * 0.6; phase[i] = rnd() * 6.28 }

  const geo = new BufferGeometry()
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3)
  geo.setAttribute('position', new BufferAttribute(pos, 3))
  geo.setAttribute('color', new BufferAttribute(col, 3))
  const mat = new ShaderMaterial({
    uniforms: { uSize: { value: 6 * Math.min(window.devicePixelRatio || 1, 2) } },
    vertexShader: `
      attribute vec3 color;
      varying vec3 vC;
      uniform float uSize;
      void main() {
        vC = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        // drones further back are dimmer and smaller, so solid shapes read in depth
        float fade = clamp(1.25 - (-mv.z - 7.4) * 0.35, 0.3, 1.0);
        vC = color * fade;
        gl_PointSize = uSize * (7.0 / -mv.z) * (0.7 + 0.3 * fade);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vC;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        float core = smoothstep(0.22, 0.0, d);
        gl_FragColor = vec4(vC * a + core * 0.35 * vC, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const pts = new Points(geo, mat)
  pts.frustumCulled = false
  g.add(pts)

  // a faint horizon under the show
  g.add(k.lines([-4.2, -1.56, 1.2, 4.2, -1.56, 1.2], k.line(COOL, 0.12)))

  const cA = new Vector3(), cB = new Vector3(), tmpC = new Color(), tmpD = new Color()
  const target = (f, i, out) => {
    const P = F[f].pos
    return out.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])
  }

  return {
    group: g,
    view: { yaw: 0, pitch: 0, dist: 8.6, target: [0, 0.05, 0], h: 0.14, z: 1 },
    update(t, p) {
      // which formations we are between
      let from = 0, to = 0, m = 0
      for (let s = 0; s < SHOW.length; s++) {
        if (p >= SHOW[s].at) { from = s; to = s + 1; m = clamp01((p - SHOW[s].at) / (SHOW[s].to - SHOW[s].at)) }
      }
      if (m >= 1) from = to
      const lit = smooth(0, 0.035, p)
      for (let i = 0; i < N; i++) {
        const u = smooth(delay[i], delay[i] + 0.55, m)
        target(from, i, cA)
        if (from !== to && u > 0) {
          target(to, i, cB)
          const arc = Math.sin(u * Math.PI) * lift[i]
          cA.lerp(cB, u)
          cA.y += arc * 0.6
          cA.z += arc * 0.5
        }
        // hovering drift, as real drones never sit perfectly still
        cA.x += Math.sin(t * 0.9 + phase[i]) * 0.008
        cA.y += Math.cos(t * 1.1 + phase[i] * 1.3) * 0.01
        pos[i * 3] = cA.x; pos[i * 3 + 1] = cA.y; pos[i * 3 + 2] = cA.z

        const Ca = F[from].col, Cb = F[to].col
        tmpC.setRGB(Ca[i * 3], Ca[i * 3 + 1], Ca[i * 3 + 2])
        if (from !== to && u > 0) tmpC.lerp(tmpD.setRGB(Cb[i * 3], Cb[i * 3 + 1], Cb[i * 3 + 2]), u)
        // the grid switches on drone by drone; a soft twinkle after that
        const on = from === 0 && to === 0 ? 0.2 + 0.8 * clamp01(lit * 1.6 - delay[i] * 1.2) : 1
        const tw = 0.82 + 0.18 * Math.sin(t * 2.4 + phase[i] * 3)
        const sky = from === 1 ? lerp(0.7, 1, to === 2 ? u : 0) : 1
        const b = on * tw * sky
        col[i * 3] = tmpC.r * b; col[i * 3 + 1] = tmpC.g * b; col[i * 3 + 2] = tmpC.b * b
      }
      geo.attributes.position.needsUpdate = true
      geo.attributes.color.needsUpdate = true
    },
    dispose() { geo.dispose(); mat.dispose() },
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

/* ── Bengaluru and the world: a line-drawn globe (coastlines over a dark
      ball that hides the far side) that starts on Bengaluru and turns
      towards Europe as flights arc out from home, nearest first. Each
      landing leaves a point and a ring; the page labels them from
      `markers` and hides the ones round the back. ── */
function buildGlobe(k, C) {
  const g = new Group()
  const tilt = place(g, new Group())
  const spin = place(tilt, new Group())
  const R = 1
  const v3 = (lat, lon, r = R) => {
    const a = (lat * Math.PI) / 180, b = (lon * Math.PI) / 180
    return new Vector3(Math.cos(a) * Math.sin(b) * r, Math.sin(a) * r, Math.cos(a) * Math.cos(b) * r)
  }

  // the dark ball: hides lines on the far side
  spin.add(k.mesh(new SphereGeometry(R * 0.995, 64, 48), k.solid(0x050505, 1)))
  // graticule every 30 degrees, very dim
  const grat = []
  for (let lat = -60; lat <= 60; lat += 30) {
    for (let lon = 0; lon < 360; lon += 4) {
      const a = v3(lat, lon, R * 1.001), b = v3(lat, lon + 4, R * 1.001)
      grat.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }
  for (let lon = 0; lon < 360; lon += 30) {
    for (let lat = -88; lat < 88; lat += 4) {
      const a = v3(lat, lon, R * 1.001), b = v3(lat + 4, lon, R * 1.001)
      grat.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }
  spin.add(k.lines(grat, k.line(COOL, 0.1)))
  // coastlines
  const coast = []
  for (const l of COAST) {
    for (let i = 0; i + 3 < l.length; i += 2) {
      const a = v3(l[i + 1], l[i], R * 1.002), b = v3(l[i + 3], l[i + 2], R * 1.002)
      coast.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }
  spin.add(k.lines(coast, k.line(C.land, 0.62)))
  // a soft rim
  place(g, k.mesh(new TorusGeometry(R * 1.01, 0.004, 4, 120), k.solid(C.acc, 0.35)))

  const ringAt = (v, color, size) => {
    const r = k.mesh(new TorusGeometry(size, size * 0.09, 4, 36), k.solid(color, 1))
    r.position.copy(v).multiplyScalar(1.004)
    r.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), v.clone().normalize())
    spin.add(r)
    return r
  }

  const home = v3(HOME.lat, HOME.lon)
  place(spin, k.mesh(new SphereGeometry(0.028, 16, 12), k.solid(C.home, 1))).position.copy(home)
  const homeRing = ringAt(home, C.home, 0.05)
  const dests = PLACES.map((pl) => {
    const v = v3(pl.lat, pl.lon)
    const dot = place(spin, k.mesh(new SphereGeometry(0.018, 12, 8), k.solid(C.acc, 1)))
    dot.position.copy(v)
    const ring = ringAt(v, C.acc, 0.04)
    // the flight: a great circle from home, lifted off the surface
    const ang = home.angleTo(v)
    const lift = 0.06 + 0.16 * (ang / Math.PI)
    const at = (u, out) => {
      const s = Math.sin(ang)
      const w0 = Math.sin((1 - u) * ang) / s, w1 = Math.sin(u * ang) / s
      out.copy(home).multiplyScalar(w0).addScaledVector(v, w1)
      return out.multiplyScalar(R + lift * Math.sin(u * Math.PI))
    }
    return { v, dot, ring, at }
  })

  const arcs = dynLines(k, spin, PLACES.length * 48)
  const plane = place(spin, k.mesh(new SphereGeometry(0.022, 12, 8), k.solid(C.home, 1)))
  const cA = new Color(C.acc), cH = new Color(C.home)
  const a = new Vector3(), b = new Vector3()
  const FROM = { lat: HOME.lat, lon: HOME.lon }, TO = { lat: 36, lon: 40 }, EU = { lat: 41, lon: 30 }

  return {
    group: g,
    markers: [home, ...dests.map((d) => d.v)],
    globe: { centre: new Vector3(), object: spin },
    view: { yaw: 0, pitch: 0, dist: 6.4, target: [0, 0, 0], h: 0.1, z: 1 },
    update(t, p) {
      // the globe turns from home towards Europe as the trip begins
      // then leans in over Europe as the flights land there
      const turn = smooth(0.04, 0.4, p), lean = smooth(0.38, 0.78, p)
      const lat = lerp(lerp(FROM.lat, TO.lat, turn), EU.lat, lean)
      const lon = lerp(lerp(FROM.lon, TO.lon, turn), EU.lon, lean) + Math.sin(t * 0.25) * 1.5
      tilt.rotation.x = (lat * Math.PI) / 180
      spin.rotation.y = (-lon * Math.PI) / 180
      g.scale.setScalar(lerp(1.14, 1, turn) * lerp(1, 1.42, lean))

      const { i, u, since } = tripAt(p)
      arcs.begin()
      dests.forEach((d, n) => {
        if (n > i) { d.dot.visible = d.ring.visible = false; return }
        const upto = n === i ? u : 1
        const live = n === i && u < 1
        for (let q = 0; q < 46; q++) {
          const u0 = q / 46, u1 = (q + 1) / 46
          if (u0 >= upto) break
          d.at(u0, a); d.at(Math.min(u1, upto), b)
          if (live) {
            // a comet: bright at the head, fading behind
            const f0 = clamp01(1 - (upto - u0) * 2.4), f1 = clamp01(1 - (upto - Math.min(u1, upto)) * 2.4)
            arcs.seg(a.x, a.y, a.z, b.x, b.y, b.z, cH, 0.18 + 0.82 * f0, 0.18 + 0.82 * f1)
          } else {
            arcs.seg(a.x, a.y, a.z, b.x, b.y, b.z, cA, 0.42, 0.42)
          }
        }
        const landed = upto >= 1
        d.dot.visible = d.ring.visible = landed
        if (landed) {
          const fresh = n === i ? 1 - since : 0
          d.ring.scale.setScalar(1 + fresh * 1.6)
          d.ring.material.opacity = 0.35 + 0.65 * fresh
        }
      })
      arcs.end()
      plane.visible = i >= 0 && u < 1
      if (plane.visible) dests[i].at(u, plane.position)
      homeRing.scale.setScalar(1 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.2)))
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

const BUILDERS = { cricket: buildCricket, volley: buildVolley, f1: buildF1, globe: buildGlobe }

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
      const ball = model.globe
      if (ball) ball.object.updateMatrixWorld()
      onMarkers(model.markers.map((m) => {
        let back = false
        if (ball) {
          // facing away from the camera: behind the globe
          tmp.copy(m).applyMatrix4(ball.object.matrixWorld)
          nrm.copy(ball.centre).applyMatrix4(ball.object.matrixWorld)
          nrm.subVectors(tmp, nrm)
          back = nrm.dot(eye.subVectors(camera.position, tmp)) < 0.05
          tmp.project(camera)
        } else {
          tmp.copy(m).applyMatrix4(model.group.matrixWorld).project(camera)
        }
        return [((tmp.x + 1) / 2) * w, ((1 - tmp.y) / 2) * h, back]
      }))
    }
  }
  const tmp = new Vector3(), nrm = new Vector3(), eye = new Vector3()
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
      model.dispose?.()
      kit.dispose()
      bloom.dispose()
      composer.dispose()
      rt.dispose()
      renderer.dispose()
    },
  }
}
