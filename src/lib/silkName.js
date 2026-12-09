/**
 * silkName — draws the hero name as liquid satin with a small WebGL2 shader.
 *
 *   surface  a slow, domain-warped height field, lit like fabric: soft diffuse
 *            folds, a tight specular highlight and a faint sheen at the edges
 *   colour   only where the pointer is: the cursor leaves a soft trail, and
 *            inside it the same folds warm to copper, amber and gold (the
 *            site's accent), fading back to silver right behind it
 *
 * The letters themselves stay in the DOM (for layout, selection and screen
 * readers); this only paints over them. The text shape comes from drawing
 * each letter, at its real position, into a mask.
 */
const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uMask;
uniform sampler2D uTrail;
uniform vec2 uRes;     // canvas size in device pixels
uniform float uScale;  // device pixels per unit of the silk field (about one letter)
uniform float uTime;
in vec2 vUv;
out vec4 outColor;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 2; i++) { v += a * snoise(p); p = p * 1.9 + vec2(1.7, 9.2); a *= 0.38; }
  return v;
}
// a slow pour: noise warped by noise, so the folds bend and flow
float field(vec2 p, float t) {
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.05)), fbm(p + vec2(5.2, 1.3) - t * 0.04));
  vec2 r = vec2(fbm(p + 1.1 * q + vec2(1.7, 9.2) + t * 0.03), fbm(p + 1.1 * q + vec2(8.3, 2.8)));
  return fbm(p * 0.7 + 0.9 * r);
}
// warm metal palette in the site's own amber, cyclic: deep copper, the
// accent amber (#ffb020, as on the scope trace and buttons), bright gold,
// pale champagne. Reads as the silver warming up under the cursor.
vec3 iris(float t) {
  vec3 c0 = vec3(0.62, 0.24, 0.07);
  vec3 c1 = vec3(1.00, 0.69, 0.13);
  vec3 c2 = vec3(1.00, 0.84, 0.44);
  vec3 c3 = vec3(0.96, 0.90, 0.78);
  float x = fract(t) * 4.0;
  vec3 a = x < 1.0 ? c0 : x < 2.0 ? c1 : x < 3.0 ? c2 : c3;
  vec3 b = x < 1.0 ? c1 : x < 2.0 ? c2 : x < 3.0 ? c3 : c0;
  float k = fract(x);
  return mix(a, b, k * k * (3.0 - 2.0 * k));
}

void main() {
  float mask = texture(uMask, vUv).a;
  if (mask < 0.003) { outColor = vec4(0.0); return; }
  vec2 px = vUv * uRes;
  vec2 p = px / uScale;
  float h = field(p, uTime);
  // surface normal from the field's slope, measured at every pixel. (The
  // screen-space shortcut, dFdx/dFdy, measures once per 2x2 block of pixels,
  // which made the shading come out in little squares.)
  float e = 1.5 / uScale;
  vec2 grad = vec2(field(p + vec2(e, 0.0), uTime) - h, field(p + vec2(0.0, e), uTime) - h) / e;
  vec3 n = normalize(vec3(-grad * 0.32, 1.0));

  vec3 L = normalize(vec3(-0.45 + 0.25 * sin(uTime * 0.21), 0.62, 0.68));
  vec3 V = vec3(0.0, 0.0, 1.0);
  // wrapped lighting: light bends round the folds, as it does on cloth
  float diff = clamp(dot(n, L) * 0.6 + 0.4, 0.0, 1.0);
  float spec = pow(max(dot(n, normalize(L + V)), 0.0), 44.0) * 0.95;
  float sheen = pow(1.0 - n.z, 1.6);

  // satin silver: graphite hollows rising to pale, cool highlights
  vec3 lo = vec3(0.40, 0.405, 0.42);
  vec3 hi = vec3(1.0, 1.0, 1.0);
  vec3 silver = mix(lo, hi, smoothstep(0.3, 0.98, diff));
  silver += spec * 0.85 + sheen * 0.1;

  // the same folds in warm metal; highlights stay pale
  vec3 hue = iris(h * 0.8 + n.x * 0.3 - n.y * 0.2 + uTime * 0.03);
  vec3 film = hue * (0.22 + 0.92 * diff) + spec * vec3(1.0, 0.94, 0.84) * 0.75 + sheen * hue * 0.3;

  // the faintest remains of the fade (8-bit rounding never quite reaches zero)
  // are ignored, so nothing lingers once the cursor has gone
  // read the trail's alpha: that is what fades. (Its colour channel stays at
  // full strength for as long as any trace is left, since the canvas is
  // uploaded un-premultiplied, which is what made the colour stick.)
  float m = smoothstep(0.05, 0.9, texture(uTrail, vUv).a);
  vec3 col = mix(silver, film, m);

  // a polished edge on every letter: the slope of the text mask, lit from the
  // upper left, so outlines catch a thin bright chamfer and a soft shade below
  vec2 tx = 1.0 / uRes;
  vec2 eg = 0.5 * vec2(
    texture(uMask, vUv + vec2(tx.x, 0.0)).a - texture(uMask, vUv - vec2(tx.x, 0.0)).a,
    texture(uMask, vUv - vec2(0.0, tx.y)).a - texture(uMask, vUv + vec2(0.0, tx.y)).a);
  float edge = dot(eg, normalize(vec2(-0.6, 0.8)));
  col += vec3(1.0) * clamp(edge, 0.0, 1.0) * 0.55;
  col *= 1.0 - clamp(-edge, 0.0, 1.0) * 0.35;

  outColor = vec4(min(col, vec3(1.0)) * mask, mask);
}`

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
  return s
}

export function createSilkName(title) {
  const canvas = document.createElement('canvas')
  canvas.className = 'silk-name'
  canvas.setAttribute('aria-hidden', 'true')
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

  const U = (name) => gl.getUniformLocation(prog, name)
  const uRes = U('uRes'), uScale = U('uScale'), uTime = U('uTime')
  gl.uniform1i(U('uMask'), 0)
  gl.uniform1i(U('uTrail'), 1)

  const makeTex = (unit) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  const maskTex = makeTex(0)
  const trailTex = makeTex(1)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)

  // the text shape, and the cursor's trail (kept at a quarter resolution)
  const mask = document.createElement('canvas')
  const mctx = mask.getContext('2d')
  const trail = document.createElement('canvas')
  const tctx = trail.getContext('2d')

  title.appendChild(canvas)

  let dpr = 1, pad = 0, cssW = 0, cssH = 0, fontPx = 40
  const layout = () => {
    const box = title.getBoundingClientRect()
    if (!box.width) return false
    const cs = getComputedStyle(title)
    fontPx = parseFloat(cs.fontSize)
    pad = Math.round(fontPx * 0.3)
    // full pixel density (the canvas is small, so this is cheap): crisper letters
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    cssW = box.width + pad * 2
    cssH = box.height + pad * 2
    canvas.style.left = `${-pad}px`
    canvas.style.top = `${-pad}px`
    canvas.style.width = `${cssW}px`
    canvas.style.height = `${cssH}px`
    canvas.width = mask.width = Math.round(cssW * dpr)
    canvas.height = mask.height = Math.round(cssH * dpr)
    trail.width = Math.max(2, Math.round(cssW / 4))
    trail.height = Math.max(2, Math.round(cssH / 4))
    gl.viewport(0, 0, canvas.width, canvas.height)

    // each letter, drawn where the page laid it out
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    mctx.clearRect(0, 0, cssW, cssH)
    mctx.fillStyle = '#fff'
    mctx.textBaseline = 'alphabetic'
    const lh = parseFloat(cs.lineHeight) || fontPx
    title.querySelectorAll('.ht-char').forEach((ch) => {
      const c = getComputedStyle(ch)
      mctx.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`
      const m = mctx.measureText(ch.textContent)
      const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent
      const r = ch.getBoundingClientRect()
      const x = r.left - box.left + pad
      const top = r.top - box.top + pad
      const baseline = top + (lh - (asc + desc)) / 2 + asc
      mctx.fillText(ch.textContent, x, baseline)
    })
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, maskTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask)
    gl.uniform2f(uRes, canvas.width, canvas.height)
    gl.uniform1f(uScale, fontPx * 2.6 * dpr)
    return true
  }

  // pointer → a soft dab in the trail; the trail fades a little every frame
  // tracked on the window and checked against the name's own box, so the
  // colour lets go even when the pointer leaves too fast for a 'leave' event
  let pointer = null
  const onMove = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
    const t = title.getBoundingClientRect()
    if (e.clientX < t.left || e.clientX > t.right || e.clientY < t.top || e.clientY > t.bottom) {
      pointer = null
      return
    }
    const r = canvas.getBoundingClientRect()
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const onLeave = () => { pointer = null }
  window.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerleave', onLeave)
  window.addEventListener('blur', onLeave)
  window.addEventListener('scroll', onLeave, { passive: true })
  let trailEnergy = 0
  const stepTrail = (dt) => {
    const w = trail.width, h = trail.height
    tctx.globalCompositeOperation = 'destination-out'
    // fast fade: the parts the cursor has left go back to silver within a
    // fraction of a second, one after another, while it moves on
    tctx.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * 7)})`
    tctx.fillRect(0, 0, w, h)
    tctx.globalCompositeOperation = 'lighter'
    if (pointer) {
      const x = pointer.x / 4, y = pointer.y / 4, rad = (fontPx * 0.8) / 4
      const g = tctx.createRadialGradient(x, y, 0, x, y, rad)
      g.addColorStop(0, `rgba(255,255,255,${1 - Math.exp(-dt * 9)})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      tctx.fillStyle = g
      tctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
      trailEnergy = 1
    } else {
      trailEnergy = Math.max(0, trailEnergy - dt * 3)
    }
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, trailTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, trail)
  }

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let visible = true
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
  io.observe(title)
  const ro = new ResizeObserver(() => layout())
  ro.observe(title)
  // browser zoom changes the pixel density without always resizing the title
  const onResize = () => layout()
  window.addEventListener('resize', onResize)

  let raf = 0, last = performance.now(), time = 0, drawn = false
  const frame = (now) => {
    raf = requestAnimationFrame(frame)
    const real = Math.min((now - last) / 1000, 1) // the trail fades in real time
    const dt = Math.min(real, 0.05)
    last = now
    if (!visible) return
    // under reduced motion the silk holds still, and only redraws for the cursor
    if (still && drawn && !pointer && trailEnergy <= 0) return
    if (!still) time += dt
    stepTrail(real)
    gl.uniform1f(uTime, time + 20)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    drawn = true
  }

  if (!layout()) return null
  if (import.meta.env.DEV) window.__silk = { state: () => ({ pointer, trailEnergy, trailSum: (() => { const d = tctx.getImageData(0, 0, trail.width, trail.height).data; let t = 0; for (let i = 3; i < d.length; i += 4) t += d[i]; return t })() }) }
  raf = requestAnimationFrame(frame)
  requestAnimationFrame(() => canvas.classList.add('is-on'))

  return {
    refresh: layout,
    dispose() {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
      window.removeEventListener('scroll', onLeave)
      canvas.remove()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
