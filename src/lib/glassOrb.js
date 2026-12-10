/**
 * glassOrb — the hero's orb rendered as a real object with a WebGL shader:
 *
 *   sphere   polished obsidian: true curvature, the stone's rippled surface,
 *            a sharp glassy highlight and a soft reflection of a studio light
 *   rim      a crimson fresnel edge, strongest on the side facing the light
 *            (the light follows the pointer, see `light`)
 *   signal   the live waveform glowing inside the glass, bent by the
 *            curvature as if seen through it, with a short afterglow
 *   corona   a thin luminous atmosphere just outside the edge, with slow
 *            flowing streamers, brightest on the lit side
 *   orbit    one fine tilted ring with a small crimson point travelling
 *            along it, passing in front of the sphere and behind it
 *
 * The canvas is 1.5x the sphere's diameter so the corona and orbit have room.
 * It only draws while on screen and not faded out.
 */
const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
uniform float uTime;
uniform float uPx;      // one canvas pixel, in sphere units
uniform vec2 uLight;    // direction to the light in the screen plane (y up)
uniform float uNear;    // 0..1, how close the pointer is
uniform float uProbeX;  // 0..1 across the sphere: where the signal swells
uniform float uHorizon; // 0..1: how far the lower half sinks into darkness
in vec2 vUv;
out vec4 outColor;

const float SPAN = 1.5;       // canvas half-size in sphere radii
const vec3 CRIMSON = vec3(0.88, 0.14, 0.22);
const vec3 HOT = vec3(1.0, 0.82, 0.84);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { return vnoise(p) * 0.6 + vnoise(p * 2.1 + 3.7) * 0.3 + vnoise(p * 4.3 + 9.1) * 0.1; }

// the waveform: carrier, harmonic, a slow envelope and a touch of jitter
float wave(float x, float t) {
  float nx = x * 0.5 + 0.5;
  float swell = 1.0 + 0.95 * uNear * exp(-pow(nx - uProbeX, 2.0) / 0.035);
  float env = (0.62 + 0.24 * sin(nx * 3.14159 - t * 0.6)) * swell;
  return (sin(nx * 18.85 - t * 2.1) + 0.3 * sin(nx * 47.1 - t * 3.1) + 0.018 * sin(nx * 144.5 + t * 5.0)) * env;
}
float trace(vec2 q, float t, float w) {
  float y = 0.34 + 0.19 * wave(q.x, t);
  float d = abs(q.y - y);
  return exp(-d * d / (w * w));
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * SPAN;
  float r = length(p);
  vec3 L = normalize(vec3(uLight, 0.62));
  vec2 L2 = normalize(uLight);
  float t = uTime;

  // ── corona: a thin atmosphere just outside the edge ──
  float out_ = max(r - 1.0, 0.0);
  float ang = atan(p.y, p.x);
  float streak = fbm(vec2(ang * 2.6, out_ * 5.0 - t * 0.12)) ;
  float side = 0.3 + 0.7 * pow(max(dot(normalize(p), L2), 0.0), 1.4);
  float corona = (exp(-out_ * 9.0) * 0.4 + exp(-out_ * 28.0) * 0.5) * (0.55 + 0.9 * streak) * side;
  corona *= (1.0 + 0.6 * uNear) * smoothstep(0.985, 1.0, r);
  vec3 col = mix(vec3(0.45, 0.03, 0.08), CRIMSON * 1.15, exp(-out_ * 14.0)) * corona;
  float alpha = clamp(corona, 0.0, 1.0);

  // ── the sphere ──
  float edge = 1.0 - smoothstep(1.0 - uPx * 1.5, 1.0, r);
  if (edge > 0.0) {
    float z = sqrt(max(1.0 - r * r, 0.0));
    vec3 n = vec3(p, z);
    // the stone's surface: faint conchoidal ripples over a gentle undulation
    float rip = sin(length(p - vec2(-0.9, 1.1)) * 22.0) * 0.5 + sin(length(p - vec2(1.2, 0.3)) * 17.0) * 0.4;
    vec2 g = vec2(fbm(p * 3.0 + 1.3) - 0.5, fbm(p * 3.0 + 7.9) - 0.5) * 0.12 + vec2(cos(rip), sin(rip)) * 0.012;
    n = normalize(n + vec3(g, 0.0));
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 H = normalize(L + V);
    float ndl = max(dot(n, L), 0.0);

    // the body: near-black stone, shaded so its curvature reads, with a faint
    // crimson bounce on the side away from the light
    float ndlB = max(dot(n, vec3(-L.xy, 0.35)), 0.0);
    vec3 sph = vec3(0.012, 0.011, 0.014) + vec3(0.085, 0.078, 0.092) * pow(ndl, 1.8)
             + vec3(0.09, 0.012, 0.025) * pow(ndlB, 3.0) * (1.0 - z * 0.6);
    // the signal inside the glass: refracted, dimmer toward the edges
    vec2 q = p - n.xy * 0.16;
    float depth = 0.45 + 0.55 * z;
    float sig = trace(q, t, 0.008) * 0.62 + trace(q, t, 0.05) * 0.17
              + trace(q, t - 0.07, 0.03) * 0.16 + trace(q, t - 0.14, 0.04) * 0.08;
    float hot = trace(q, t, 0.0035) * 0.7;
    // faint instrument marks behind it: the axis and two thin rings
    float axis = exp(-pow((q.y - 0.34) / 0.004, 2.0)) * 0.05;
    float rings = (exp(-pow((length(q) - 0.42) / 0.004, 2.0)) + exp(-pow((length(q) - 0.74) / 0.004, 2.0))) * 0.035;
    sph += (CRIMSON * sig + HOT * hot * 0.55) * depth + vec3(0.9, 0.88, 0.86) * (axis + rings) * depth;

    // glass: a soft studio reflection, a sharp highlight and a crimson rim
    // a wide soft window reflection that shows the stone's ripples, and one
    // small crisp glint (no glossy blob)
    float soft = smoothstep(0.9, 0.985, dot(n, H)) * 0.018;
    float spec = pow(max(dot(n, H), 0.0), 900.0) * 0.55;
    float fres = pow(1.0 - z, 3.2);
    float lit = 0.07 + 0.93 * pow(max(dot(normalize(p + 1e-4), L2) * 0.5 + 0.5, 0.0), 3.0);
    sph += vec3(0.86, 0.88, 0.95) * (soft + spec);
    sph += CRIMSON * fres * lit * (0.62 + 0.6 * uNear);
    sph += HOT * pow(1.0 - z, 10.0) * lit * 0.12;

    col = mix(col, sph, edge);
    alpha = mix(alpha, 1.0, edge);
  }

  // ── orbit: a tilted ring with a travelling point ──
  float tilt = -0.32;
  mat2 R = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt));
  vec2 pr = R * p;
  vec2 ab = vec2(1.34, 0.30);
  float e = length(pr / ab);
  float dRing = abs(e - 1.0) * min(ab.x, ab.y) * 1.6;
  float ring = exp(-pow(dRing / (uPx * 1.1), 2.0)) * 0.2;
  bool front = pr.y < 0.0;
  float hide = (!front && r < 1.0) ? 0.0 : 1.0; // the far side passes behind the sphere
  float th = t * 0.22;
  vec2 sat = transpose(R) * vec2(ab.x * cos(th), ab.y * sin(th));
  bool satFront = sin(th) < 0.0;
  float satHide = (!satFront && length(sat) < 1.0) ? 0.0 : 1.0;
  float sd = length(p - sat);
  float satGlow = (exp(-sd * sd / 0.0008) * 0.8 + exp(-sd * sd / 0.008) * 0.2) * satHide;
  vec3 ringCol = vec3(0.85, 0.55, 0.58) * ring * hide;
  col += ringCol + mix(CRIMSON, HOT, exp(-sd * sd / 0.0004)) * satGlow;
  alpha = clamp(alpha + ring * hide + satGlow, 0.0, 1.0);

  // the horizon: below its middle the orb sinks into darkness, so it rises
  // behind the name like a dark sun and the lettering stands on clean black
  float hz = mix(1.0, smoothstep(-0.78, 0.12, p.y), uHorizon);
  outColor = vec4(col * hz, alpha * hz);
}`

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
  return s
}

export function createGlassOrb(canvas, { light, probe } = {}) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true })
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
  const U = (n) => gl.getUniformLocation(prog, n)
  const uTime = U('uTime'), uPx = U('uPx'), uLight = U('uLight'), uNear = U('uNear'), uProbeX = U('uProbeX'), uHorizon = U('uHorizon')

  const resize = () => {
    // layout size, not the on-screen box: the dive scales the orb
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
    const w = Math.max(2, Math.round(canvas.clientWidth * dpr))
    const h = Math.max(2, Math.round(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    gl.uniform1f(uPx, (2 * 1.5) / w)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let onScreen = true, shown = true, checks = 0
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting })
  io.observe(canvas)

  // one unseen frame now, so the shader is ready before the orb is scrolled to
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  let raf = 0, last = performance.now(), time = 10, drift = Math.atan2(-1, -1.3)
  const frame = (now) => {
    raf = requestAnimationFrame(frame)
    if (!shown || checks++ % 12 === 0) {
      shown = canvas.checkVisibility ? canvas.checkVisibility({ visibilityProperty: true, opacityProperty: true }) : true
    }
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    if (!onScreen || !shown) return
    if (!still) time += dt
    // the light: from the parent (pointer), or a slow drift of its own
    const l = light?.current
    let a
    if (l && typeof l.angle === 'number') a = l.angle
    else { drift += dt * ((Math.PI * 2) / 52); a = drift }
    // screen angles have y pointing down; the shader's y points up
    gl.uniform2f(uLight, Math.cos(a), -Math.sin(a))
    gl.uniform1f(uNear, l?.near || 0)
    gl.uniform1f(uHorizon, l?.horizon || 0)
    gl.uniform1f(uProbeX, probe?.current?.x ?? 0.5)
    gl.uniform1f(uTime, time)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  raf = requestAnimationFrame(frame)

  return {
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
