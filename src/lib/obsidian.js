/**
 * obsidian — the work page's backdrop as polished volcanic glass, drawn by a
 * small WebGL shader on a fixed canvas.
 *
 *   surface   near-black glass with the stone's conchoidal fracture: low,
 *             curved shell ridges spreading from a few points off screen,
 *             over a broad, gentle undulation
 *   light     a soft studio light (upper left) reflected in the glass; the
 *             reflection bends along the ridges, as it does on real stone.
 *             A second, smaller light follows the mouse.
 *   sheen     inside the reflections, a faint crimson shimmer, as in mahogany
 *             obsidian, which ties in with the site's crimson
 *
 * Drawn at a reduced resolution (it is all soft light, so the scaling never
 * shows) and only redrawn while the light is moving.
 */
const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;    // drawing buffer size
uniform vec2 uMouse;  // pointer, 0..1, origin bottom left
uniform float uMouseOn;
uniform float uTime;
uniform float uRipple;  // 0..1, how fast the pointer is moving
in vec2 vUv;
out vec4 outColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

float aspect;

// the stone's surface height: conchoidal shells plus a slow undulation
float surface(vec2 p) {
  float h = 0.0;
  vec2 c1 = vec2(-0.3, 1.25);
  vec2 c2 = vec2(aspect + 0.4, 0.82);
  vec2 c3 = vec2(aspect * 0.58, -0.5);
  float d1 = length(p - c1), d2 = length(p - c2), d3 = length(p - c3);
  h += sin(d1 * 34.0 + sin(d1 * 4.6) * 1.6) * 0.55 * exp(-d1 * 0.75);
  h += sin(d2 * 27.0 + cos(d2 * 3.8) * 1.4) * 0.5 * exp(-d2 * 0.85);
  h += sin(d3 * 21.0 + sin(d3 * 2.9)) * 0.38 * exp(-d3 * 0.95);
  h += (vnoise(p * 1.4) - 0.5) * 1.4 + (vnoise(p * 3.1 + 7.0) - 0.5) * 0.35;
  return h;
}

// a soft rectangular light, as seen in a mirror
float softbox(vec2 q, vec2 half_, float soft) {
  vec2 d = abs(q) - half_;
  float outside = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  return 1.0 - smoothstep(-soft * 0.4, soft, outside);
}

void main() {
  aspect = uRes.x / uRes.y;
  vec2 p = vec2(vUv.x * aspect, vUv.y);

  // the pointer is a drop of liquid glass sliding over the stone: the surface
  // beneath it is drawn in toward its centre, as through a lens, and a quick
  // movement leaves a ripple spreading out behind it
  vec2 dm = vec2(uMouse.x * aspect, uMouse.y) - p;
  float md = length(dm);
  float lens = uMouseOn * exp(-md * md / 0.02);
  vec2 sp = p + dm * lens * 0.42;
  sp += (dm / max(md, 1e-3)) * sin(md * 58.0 - uTime * 13.0) * 0.006 * uRipple * uMouseOn * exp(-md * 4.5);

  float h = surface(sp);
  float e = 1.5 / uRes.y;
  vec2 grad = vec2(surface(sp + vec2(e, 0.0)) - h, surface(sp + vec2(0.0, e)) - h) / e;
  // under the drop the relief is magnified, so its ridges catch more light
  vec3 n = normalize(vec3(-grad * (0.011 + 0.026 * lens), 1.0));

  // where the reflected ray meets the lights: the screen position, shifted
  // by the tilt of the surface (that shift is what bends the reflections)
  vec2 bend = n.xy * 0.55;

  // key light: a wide, soft studio light up and to the left, tilted
  vec2 kq = p - vec2(aspect * 0.24, 0.86) + bend;
  float a = -0.42;
  kq = mat2(cos(a), -sin(a), sin(a), cos(a)) * kq;
  float key = softbox(kq, vec2(0.5, 0.045), 0.07);
  // a second, fainter light low on the right, so the glass never goes flat
  vec2 fq = p - vec2(aspect * 0.86, 0.12) + bend;
  float fill = softbox(fq, vec2(0.3, 0.03), 0.07) * 0.45;
  // the mouse light: small and round
  vec2 mq = p - vec2(uMouse.x * aspect, uMouse.y) + bend * 1.2;
  float lamp = exp(-dot(mq, mq) * 26.0) * uMouseOn;

  float light = key * 0.14 + fill * 0.07 + lamp * 0.13 * (1.0 + 0.8 * lens);

  // the glass: near black with a cool cast, a touch of depth in the dips
  vec3 col = vec3(0.012, 0.013, 0.017) * (0.85 + 0.3 * smoothstep(-1.0, 1.0, h * 0.6));
  // reflections: cool white, with a faint crimson shimmer riding the ridges
  float shimmer = smoothstep(0.35, 1.0, sin(h * 3.2 + p.x * 2.0) * 0.5 + 0.5);
  vec3 tint = mix(vec3(0.80, 0.86, 1.0), vec3(0.92, 0.22, 0.28), shimmer * 0.5);
  col += light * tint;
  // thin glints along the shell ridges that face the key light: this is
  // what makes the surface read as polished glass rather than paint
  vec3 H = normalize(normalize(vec3(-0.22, 0.26, 1.0)) + vec3(0.0, 0.0, 1.0));
  float glint = pow(max(dot(n, H), 0.0), 900.0);
  vec3 Hm = normalize(normalize(vec3((uMouse.x * aspect - p.x) * 1.6, uMouse.y - p.y, 0.7)) + vec3(0.0, 0.0, 1.0));
  float glintM = pow(max(dot(n, Hm), 0.0), 160.0) * uMouseOn * exp(-dot(mq, mq) * 3.0);
  col += vec3(0.82, 0.88, 1.0) * glint * 0.06 + mix(vec3(0.85, 0.9, 1.0), vec3(0.95, 0.28, 0.33), shimmer * 0.55) * glintM * (0.16 + 0.3 * lens);
  // the drop's edge catches the light: a faint refractive rim
  col += mix(vec3(0.8, 0.85, 1.0), vec3(0.95, 0.3, 0.36), 0.35) * exp(-pow((md - 0.135) / 0.014, 2.0)) * 0.035 * uMouseOn;

  // the edges of the slab fall into darkness
  vec2 c = vUv - 0.5;
  col *= 1.0 - 0.6 * smoothstep(0.32, 0.95, length(c * vec2(1.15, 1.35)));
  // dither against banding in the dark gradients
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(col, 1.0);
}`

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
  return s
}

export function createObsidian(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' })
  if (!gl) return null
  const prog = gl.createProgram()
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'aPos')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const uRes = gl.getUniformLocation(prog, 'uRes')
  const uMouse = gl.getUniformLocation(prog, 'uMouse')
  const uMouseOn = gl.getUniformLocation(prog, 'uMouseOn')
  const uTime = gl.getUniformLocation(prog, 'uTime')
  const uRipple = gl.getUniformLocation(prog, 'uRipple')

  const SCALE = 0.6 // soft light only, so a reduced resolution never shows
  let dirty = true
  const resize = () => {
    const w = Math.max(2, Math.round(canvas.clientWidth * SCALE))
    const h = Math.max(2, Math.round(canvas.clientHeight * SCALE))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    gl.uniform2f(uRes, w, h)
    dirty = true
  }

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const fine = window.matchMedia('(pointer: fine)').matches
  let tx = 0.62, ty = 0.55, x = tx, y = ty, on = 0, onTarget = 0
  let speed = 0, ripple = 0, time = 0, lastMove = 0
  const onMove = (e) => {
    const nx = e.clientX / window.innerWidth, ny = 1 - e.clientY / window.innerHeight
    const now = performance.now()
    if (lastMove && now > lastMove) {
      const v = Math.hypot((nx - tx) * window.innerWidth, (ny - ty) * window.innerHeight) / ((now - lastMove) / 1000)
      speed = Math.max(speed, Math.min(v / 2600, 1))
    }
    lastMove = now
    tx = nx
    ty = ny
    onTarget = 1
  }
  const onLeave = () => { onTarget = 0 }
  if (!still && fine) {
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
  }

  let raf = 0, last = performance.now()
  const frame = (now) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min((now - last) / 1000, 0.1)
    last = now
    // the light follows with a little weight
    const k = 1 - Math.exp(-dt * 3)
    const nx = x + (tx - x) * k, ny = y + (ty - y) * k, non = on + (onTarget - on) * (1 - Math.exp(-dt * 2))
    if (Math.abs(nx - x) + Math.abs(ny - y) + Math.abs(non - on) > 0.0005) { x = nx; y = ny; on = non; dirty = true }
    // the ripple: pointer speed decays into it, and it keeps the frame
    // redrawing until it has settled
    speed *= Math.exp(-dt * 2.5)
    ripple += (speed - ripple) * (1 - Math.exp(-dt * 6))
    if (ripple > 0.002) { time += dt; dirty = true }
    if (!dirty) return
    dirty = false
    gl.uniform2f(uMouse, x, y)
    gl.uniform1f(uMouseOn, on)
    gl.uniform1f(uTime, time)
    gl.uniform1f(uRipple, ripple)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()
  raf = requestAnimationFrame(frame)

  return {
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
