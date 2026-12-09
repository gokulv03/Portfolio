/**
 * heroScene — the whole first page drawn as one WebGL scene, so the camera
 * can move through it without anything going soft:
 *
 *   field    electromagnetic field lines of a dipole hidden inside the orb,
 *            drawn exactly (as contours of the stream function). The pointer
 *            is a second charge: the lines bend into it, and ripple when it
 *            moves fast.
 *   orb      polished obsidian with a crimson fresnel rim facing the light,
 *            the live signal glowing inside the glass, a thin corona, and a
 *            horizon that sinks its lower half into darkness.
 *   dive     scroll flies the camera into the signal: the orb fills the
 *            screen, the trace swells into a wall of light, and on the far
 *            side lies a landscape of waveforms receding to a horizon. The
 *            landscape flattens until every trace lies on one line, and the
 *            line fades as the page moves on.
 *
 * State is read every frame from refs the hero owns: `view` (grow, field,
 * dive), `light` (angle, near, horizon), `probe` (x) and `pointer`
 * ({ x, y, speed } in client px, or null). The orb's position and size come
 * from an invisible anchor element, so CSS still lays it out.
 */
const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;       // canvas px
uniform float uDpr;
uniform vec2 uCenter;    // orb centre, canvas px (y up)
uniform float uRadius;   // orb radius, canvas px
uniform float uTime;
uniform vec2 uLight;     // direction to the light (y up)
uniform float uNear;     // 0..1 pointer proximity
uniform float uProbeX;   // 0..1 across the orb
uniform float uHorizon;  // 0..1
uniform float uGrow;     // 0..1 intro: the orb grows out of a point
uniform float uField;    // 0..1 intro: the field spreads out from the orb
uniform float uDive;     // 0..1 scroll
uniform vec2 uMouse;     // canvas px (y up)
uniform float uMouseOn;  // 0..1
uniform float uRipple;   // 0..1, pointer speed
out vec4 outColor;

const float TAU = 6.2831853;
const vec3 CRIMSON = vec3(0.88, 0.14, 0.22);
const vec3 HOT = vec3(1.0, 0.82, 0.84);
float gZoom = 1.0; // the camera's zoom, set in main

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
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
vec2 perp(vec2 v) { return vec2(-v.y, v.x); }

// ── the field: lines of a magnetic dipole hidden in the orb, drawn exactly
// as contours of its flux function (r_max = r / sin^2 theta, spaced evenly in
// log r_max so the loops nest like iron filings). The pointer pulls the field
// toward itself like a second pole, and fast movement ripples it ──
float fieldLines(vec2 s, vec2 C, float R, float t) {
  vec2 m = uMouse - s;
  float md = length(m);
  float sig = 280.0 * uDpr;
  vec2 q = s + m * uMouseOn * 0.34 * exp(-md * md / (sig * sig));
  q += uRipple * uMouseOn * (m / max(md, 1.0)) * sin(md * 0.05 - t * 9.0) * 16.0 * uDpr * exp(-md / (200.0 * uDpr));
  vec2 v = (q - C) / R;
  float r = max(length(v), 1e-4);
  float F = 3.0 * log(r) - 2.0 * log(abs(v.x) + 1e-4);
  float f = F * 3.0 - t * 0.09;   // the loops slowly swell outward
  float fw = max(fwidth(f), 1e-5);
  float dist = abs(fract(f + 0.5) - 0.5) / fw; // canvas px
  float line = exp(-dist * dist / (0.6 * uDpr * uDpr));
  line *= smoothstep(0.7, 0.25, fw);  // where lines crowd into the poles, let them merge out
  // and keep the bundles running up and down from the poles faint, so they
  // never stripe the name
  line *= mix(0.12, 1.0, smoothstep(0.1, 0.75, abs(v.x)));
  float rs = length(s - C);
  float near = exp(-max(rs - R, 0.0) / (R * 1.5));
  float reveal = smoothstep(R * (1.0 + uField * 9.0), R * (1.0 + uField * 9.0) - 160.0 * uDpr, rs);
  float bend = 1.0 + 1.5 * uMouseOn * exp(-md / (240.0 * uDpr));
  return line * (0.06 + 0.24 * near) * reveal * bend;
}

// ── the orb at sphere coordinates p (radius 1); px = one pixel in those units
vec4 orb(vec2 p, float px, float t) {
  float r = length(p);
  vec3 L = normalize(vec3(uLight, 0.62));
  vec2 L2 = normalize(uLight);

  float out_ = max(r - 1.0, 0.0);
  float ang = atan(p.y, p.x);
  float streak = fbm(vec2(ang * 2.6, out_ * 5.0 - t * 0.12));
  float side = 0.3 + 0.7 * pow(max(dot(normalize(p + 1e-5), L2), 0.0), 1.4);
  float corona = (exp(-out_ * 9.0) * 0.4 + exp(-out_ * 28.0) * 0.5) * (0.55 + 0.9 * streak) * side;
  corona *= (1.0 + 0.6 * uNear) * smoothstep(1.0 - px * 1.5, 1.0, r);
  vec3 col = mix(vec3(0.45, 0.03, 0.08), CRIMSON * 1.15, exp(-out_ * 14.0)) * corona;
  float alpha = clamp(corona, 0.0, 1.0);

  float edge = 1.0 - smoothstep(1.0 - px * 1.5, 1.0, r);
  if (edge > 0.0) {
    float z = sqrt(max(1.0 - r * r, 0.0));
    vec3 n = vec3(p, z);
    float rip = sin(length(p - vec2(-0.9, 1.1)) * 22.0) * 0.5 + sin(length(p - vec2(1.2, 0.3)) * 17.0) * 0.4;
    vec2 g = vec2(fbm(p * 3.0 + 1.3) - 0.5, fbm(p * 3.0 + 7.9) - 0.5) * 0.12 + vec2(cos(rip), sin(rip)) * 0.012;
    n = normalize(n + vec3(g, 0.0));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float ndl = max(dot(n, L), 0.0);
    float ndlB = max(dot(n, vec3(-L.xy, 0.35)), 0.0);
    vec3 sph = vec3(0.012, 0.011, 0.014) + vec3(0.085, 0.078, 0.092) * pow(ndl, 1.8)
             + vec3(0.09, 0.012, 0.025) * pow(ndlB, 3.0) * (1.0 - z * 0.6);
    // the signal inside the glass, refracted, dimmer toward the edge
    vec2 q = p - n.xy * 0.16;
    float depth = 0.45 + 0.55 * z;
    float sig = trace(q, t, 0.008) * 0.62 + trace(q, t, 0.05) * 0.17
              + trace(q, t - 0.07, 0.03) * 0.16 + trace(q, t - 0.14, 0.04) * 0.08;
    float hot = trace(q, t, 0.0035) * 0.7;
    float axis = exp(-pow((q.y - 0.34) / 0.004, 2.0)) * 0.05;
    float rings = (exp(-pow((length(q) - 0.42) / 0.004, 2.0)) + exp(-pow((length(q) - 0.74) / 0.004, 2.0))) * 0.035;
    sph += (CRIMSON * sig + HOT * hot * 0.55) * depth + vec3(0.9, 0.88, 0.86) * (axis + rings) * depth;
    float soft = smoothstep(0.9, 0.985, dot(n, H)) * 0.018;
    float spec = pow(max(dot(n, H), 0.0), 900.0) * 0.55;
    float fres = pow(1.0 - z, 3.2);
    float lit = 0.07 + 0.93 * pow(max(dot(normalize(p + 1e-4), L2) * 0.5 + 0.5, 0.0), 3.0);
    // the highlight belongs to the surface seen from afar: it melts away as
    // the camera closes in, instead of swelling into a blob
    sph += vec3(0.86, 0.88, 0.95) * (soft + spec) * exp(-(gZoom - 1.0) * 0.9);
    sph += CRIMSON * fres * lit * (0.62 + 0.6 * uNear);
    sph += HOT * pow(1.0 - z, 10.0) * lit * 0.12;
    // the horizon darkens the lower half but it stays solid, so whatever is
    // behind it (the field) stays hidden
    float hz = mix(1.0, smoothstep(-0.78, 0.12, p.y), uHorizon);
    col = mix(col * hz, sph * hz, edge);
    alpha = mix(alpha * hz, 1.0, edge);
  } else {
    float hz = mix(1.0, smoothstep(-0.78, 0.12, p.y), uHorizon);
    col *= hz; alpha *= hz;
  }
  return vec4(col, alpha);
}

// ── the far side: a landscape of waveforms receding to a horizon at y = yh ──
vec4 landscape(vec2 s, float yh, float d, float t) {
  float F = uRes.y * 0.95;
  float cx = uRes.x * 0.5;
  float flat_ = smoothstep(0.7, 0.9, d);
  float camH = mix(1.0, 0.0, flat_);
  float amp = mix(0.42, 0.0, flat_);
  float travel = d * 30.0 + t * 0.35;
  float fr = fract(travel), base = floor(travel);
  vec3 col = vec3(0.0);
  float w = 1.05 * uDpr;
  for (int k = 0; k < 30; k++) {
    float fk = float(k);
    float z = 0.45 + (fk - fr) * 0.5;
    if (z < 0.2) continue;
    float id = fk + base;
    float ph = hash1(id) * TAU;
    float xw = (s.x - cx) / F * z;
    float env = exp(-xw * xw * 0.018) * (0.55 + 0.45 * sin(id * 1.7));
    float h = (sin(xw * 1.6 + ph + t * 1.2) * 0.62 + sin(xw * 4.1 - t * 2.0 + ph * 2.0) * 0.26
             + sin(xw * 11.0 + t * 3.1 + ph) * 0.07) * env;
    float y = yh - F * (camH - amp * h) / z;
    float dy = abs(s.y - y);
    float fog = exp(-z * 0.11) * smoothstep(0.2, 0.9, z);
    float core = exp(-dy * dy / (w * w));
    float halo = exp(-dy / (7.0 * uDpr)) * 0.22;
    col += (CRIMSON * (core * 0.85 + halo) + HOT * core * 0.35 * exp(-z * 0.5)) * fog;
  }
  // once flattened, every trace lies on one line: keep it one line's worth
  col *= mix(1.0, 0.16, flat_);
  // a faint crimson haze sits on the horizon
  col += CRIMSON * 0.05 * exp(-abs(s.y - yh) / (90.0 * uDpr)) * (1.0 - flat_);
  float bg = 1.0 - smoothstep(0.86, 0.96, d);
  float glow = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);
  // the final line fades as the page moves on
  float fade = 1.0 - smoothstep(0.95, 1.0, d);
  vec3 bgCol = vec3(0.010, 0.009, 0.012) * bg;
  return vec4((bgCol + col) * fade, clamp(bg + glow, 0.0, 1.0) * fade);
}

void main() {
  vec2 s = gl_FragCoord.xy;
  float t = uTime;
  float d = uDive;

  // the camera closes on the signal's axis, which slides to the orb's centre
  float a = smoothstep(0.0, 0.52, d);
  float zoom = exp(a * a * 4.4);
  vec2 aim = vec2(0.0, 0.34);
  vec2 aimScreen = mix(uCenter + aim * uRadius, uCenter, a);
  vec2 C = (a > 0.0) ? aimScreen - aim * uRadius * zoom : uCenter;
  float Rz = max(uRadius * zoom * uGrow, 0.5);
  gZoom = zoom;

  vec4 scene = vec4(0.0);
  // the field, fading as the dive begins
  float fieldOn = uField * (1.0 - smoothstep(0.0, 0.16, d)) * uGrow;
  if (fieldOn > 0.001) {
    float fl = fieldLines(s, C, Rz, t) * fieldOn;
    vec3 fc = mix(vec3(0.62, 0.6, 0.62), CRIMSON * 1.2, exp(-max(length(s - C) - Rz, 0.0) / (Rz * 0.9)));
    scene = vec4(fc * fl, fl);
  }
  // the orb over it
  if (uGrow > 0.0) {
    vec4 o = orb((s - C) / Rz, 1.0 / Rz, t);
    scene = vec4(o.rgb + scene.rgb * (1.0 - o.a), o.a + scene.a * (1.0 - o.a));
  }
  // through the glass to the landscape
  float k = smoothstep(0.44, 0.58, d);
  if (k > 0.0) {
    vec4 l = landscape(s, uCenter.y, d, t);
    // a flash of crimson light at the moment of crossing
    float flash = exp(-pow((d - 0.5) / 0.035, 2.0));
    l.rgb += CRIMSON * 0.12 * flash;
    l.a = max(l.a, 0.12 * flash);
    scene = mix(scene, l, k);
  }
  // the wall of light: seen edge on, the trace swells into a band that fills
  // the screen at the moment of crossing, then opens onto the landscape
  float wall = smoothstep(0.36, 0.47, d) * (1.0 - smoothstep(0.49, 0.56, d));
  if (wall > 0.0) {
    float bw = mix(2.0 * uDpr, uRes.y * 0.22, smoothstep(0.36, 0.5, d));
    float dy = (s.y - uCenter.y) / bw;
    float band = exp(-dy * dy) * 0.6 + exp(-abs(dy) * 1.2) * 0.08;
    float core = exp(-pow((s.y - uCenter.y) / (bw * 0.12 + uDpr), 2.0));
    vec3 wc = (CRIMSON * band + HOT * core * 0.6) * wall;
    scene.rgb = scene.rgb * (1.0 - wall * 0.6) + wc;
    scene.a = clamp(max(scene.a, wall * (band * 0.9 + core)), 0.0, 1.0);
  }
  scene.rgb += (hash(s + t) - 0.5) / 255.0 * scene.a; // dither
  outColor = scene;
}`

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
  return s
}

export function createHeroScene(canvas, { anchor, view, light, probe, pointer }) {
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
  const U = {}
  for (const n of ['uRes', 'uDpr', 'uCenter', 'uRadius', 'uTime', 'uLight', 'uNear', 'uProbeX', 'uHorizon',
    'uGrow', 'uField', 'uDive', 'uMouse', 'uMouseOn', 'uRipple']) U[n] = gl.getUniformLocation(prog, n)

  let dpr = 1
  const resize = () => {
    const cw = canvas.clientWidth, ch = canvas.clientHeight
    // full screen: keep the pixel count in check on large or dense displays
    dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2.2e6 / Math.max(cw * ch, 1)))
    const w = Math.max(2, Math.round(cw * dpr)), h = Math.max(2, Math.round(ch * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let onScreen = true
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting })
  io.observe(canvas)

  let raf = 0, last = performance.now(), time = 10, mouseOn = 0, drift = Math.atan2(-1, -1.3)
  let mx = 0, my = 0
  const frame = (now) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    if (!onScreen || !canvas.isConnected) return
    if (!still) time += dt
    const cr = canvas.getBoundingClientRect()
    const ar = anchor.getBoundingClientRect()
    if (!cr.width) return
    // the canvas may be scaled by the page; work in its own pixels
    const sx = canvas.width / cr.width, sy = canvas.height / cr.height
    const cx = (ar.left + ar.width / 2 - cr.left) * sx
    const cy = (cr.bottom - (ar.top + ar.height / 2)) * sy
    const l = light.current, v = view.current, p = pointer?.current
    let ang
    if (typeof l.angle === 'number') ang = l.angle
    else { drift += dt * ((Math.PI * 2) / 52); ang = drift }
    if (p) { mx = (p.x - cr.left) * sx; my = (cr.bottom - p.y) * sy }
    mouseOn += ((p ? 1 : 0) - mouseOn) * (1 - Math.exp(-dt * 4))
    gl.uniform2f(U.uRes, canvas.width, canvas.height)
    gl.uniform1f(U.uDpr, dpr)
    gl.uniform2f(U.uCenter, cx, cy)
    gl.uniform1f(U.uRadius, (ar.width / 2) * sx)
    gl.uniform1f(U.uTime, time)
    gl.uniform2f(U.uLight, Math.cos(ang), -Math.sin(ang))
    gl.uniform1f(U.uNear, l.near || 0)
    gl.uniform1f(U.uProbeX, probe?.current?.x ?? 0.5)
    gl.uniform1f(U.uHorizon, l.horizon ?? 1)
    gl.uniform1f(U.uGrow, v.grow)
    gl.uniform1f(U.uField, v.field)
    gl.uniform1f(U.uDive, v.dive)
    gl.uniform2f(U.uMouse, mx, my)
    gl.uniform1f(U.uMouseOn, mouseOn)
    gl.uniform1f(U.uRipple, p?.ripple || 0)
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
