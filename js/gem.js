// A ray-traced diamond. The stone is the space inside a set of planes, so a facet
// is one plane, and sliding a plane inwards cuts the facet. `cut` runs 0 (rough) to 1.
import * as T from '/vendor/three.min.js'

const rad = d => d * Math.PI / 180
const G = .02, LIFT = .26

// A plane at `polar` degrees from the stone's axis, touching the point (r, y).
const facet = (polar, turn, r, y, group) => {
  const s = Math.sin(rad(polar)), c = Math.cos(rad(polar))
  return { n: [s * Math.cos(rad(turn)), c, s * Math.sin(rad(turn))], d: s * r + c * (y + LIFT), group }
}
const ring = (count, offset, make) => Array.from({ length: count }, (_, i) => make(i * 360 / count + offset))

const facets = [
  facet(0, 0, 0, .33, 0),                                   // table
  ...ring(8, 0, t => facet(34.5, t, 1, G, 1)),              // crown mains
  ...ring(8, 0, t => facet(139, t, 1, -G, 2)),              // pavilion mains
  ...ring(8, 22.5, t => facet(22, t, .508, .33, 3)),        // stars
  ...ring(16, 11.25, t => facet(90, t, .982, 0, 4)),        // girdle
  ...ring(16, 11.25, t => facet(40, t, .982, G, 5)),        // upper halves
  ...ring(16, 11.25, t => facet(137.6, t, .982, -G, 5)),    // lower halves
]
const rough = Array.from({ length: 13 }, (_, i) => {
  const y = 1 - 2 * (i + .5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.39996 + Math.sin(i * 7.3) * .35
  return { n: [r * Math.cos(a), y, r * Math.sin(a)], d: 1.0 + .13 * Math.abs(Math.sin(i * 4.7)) }
})
const COUNT = facets.length + rough.length

const frag = `
precision highp float;
varying vec2 vP;
uniform vec4 uPlane[${COUNT}];
uniform mat3 uRot;
uniform sampler2D uBack;
uniform vec2 uCenter, uSize;
uniform float uRadius, uTime, uFire, uPx, uFrost;
uniform vec3 uField;

const vec3 BLUE = vec3(.24,.24,1.), RED = vec3(.93,.2,.14), YELLOW = vec3(1.,.67,.1), GREEN = vec3(.16,.7,.32);

// The room the stone sits in: soft boxes, dark gaps, and the site's four colours.
vec3 room(vec3 d) {
  vec3 w = uRot * d;
  float a = atan(w.y, w.x) + uTime * .12;
  float s = sin(a * 2. + w.z * 2.6);
  vec3 c = mix(vec3(.05,.05,.10), vec3(.9,.95,1.), smoothstep(-.55, .1, s));
  float k = fract(a / 6.28318 * 2. + w.z * .5) * 4.;
  vec3 hue = k < 1. ? BLUE : k < 2. ? RED : k < 3. ? YELLOW : GREEN;
  float lobe = smoothstep(.56, .7, sin(a * 3. - w.z * 4.) * .5 + .5);
  c = mix(c, hue, lobe * uFire);
  c += smoothstep(.93, .97, dot(w, normalize(vec3(-.45, .6, .66)))) * 1.4;
  c += smoothstep(.96, .985, dot(w, normalize(vec3(.6, .2, .77)))) * 1.2;
  return c;
}
// Light leaving the back of the stone lands on the page behind it.
vec3 page(vec3 p, vec3 d) {
  vec3 wp = uRot * p, wd = uRot * d;
  vec2 at = uCenter + (wp.xy + wd.xy / max(-wd.z, .12) * (wp.z + 1.1)) * uRadius;
  vec2 uv = at / uSize;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return uField;
  return texture2D(uBack, uv).rgb;
}
vec3 leave(vec3 p, vec3 d) {
  float z = (uRot * d).z;
  return z < -.12 ? page(p, d) : room(d);
}

void main() {
  vec3 o = vec3(vP, 4.) * uRot, d = vec3(0., 0., -1.) * uRot;
  float near = -1e5, far = 1e5; vec3 n = vec3(0.);
  for (int i = 0; i < ${COUNT}; i++) {
    float a = dot(uPlane[i].xyz, d), b = uPlane[i].w - dot(uPlane[i].xyz, o);
    if (a < 0.) { float t = b / a; if (t > near) { near = t; n = uPlane[i].xyz; } }
    else if (a > 0.) far = min(far, b / a);
    else if (b < 0.) far = -1e5;
  }
  float alpha = smoothstep(0., uPx * 2.5, far - near);
  if (alpha <= 0.) discard;

  vec3 p = o + d * near;
  float c0 = 1. - max(dot(-d, n), 0.);
  float f0 = .17 + .83 * c0 * c0 * c0 * c0 * c0;
  vec3 col = room(reflect(d, n)) * f0;
  vec3 skin = n;
  float energy = 1. - f0;
  d = refract(d, n, 1. / 2.42);

  for (int b = 0; b < 5; b++) {
    float t = 1e5;
    for (int i = 0; i < ${COUNT}; i++) {
      float a = dot(uPlane[i].xyz, d);
      if (a > 1e-4) { float h = (uPlane[i].w - dot(uPlane[i].xyz, p)) / a; if (h > 1e-4 && h < t) { t = h; n = uPlane[i].xyz; } }
    }
    if (t > 1e4) break;
    p += d * t;
    vec3 g = refract(d, -n, 2.42);
    if (dot(g, g) > .5) {
      float c = 1. - max(dot(g, n), 0.);
      float f = .17 + .83 * c * c * c * c * c;
      // Each colour bends by its own amount. This is the fire.
      vec3 r = refract(d, -n, 2.36), v = refract(d, -n, 2.49);
      if (dot(r, r) < .5) r = g;
      if (dot(v, v) < .5) v = g;
      col += energy * (1. - f) * vec3(leave(p, r).r, leave(p, g).g, leave(p, v).b);
      energy *= f;
      if (energy < .03) break;
    }
    d = reflect(d, n);
  }
  col += energy * room(d) * .8;
  col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, 1.25) * 1.12;
  // Rough stone has a skin. Cutting takes it off.
  vec3 face = uRot * skin;
  vec3 frost = mix(uField * .55, vec3(1.), .35 + .65 * clamp(dot(face, normalize(vec3(-.5, .75, .5))), -.3, 1.));
  col = mix(col, frost, uFrost);
  gl_FragColor = vec4(col, 1.) * alpha;
}`

export class Gem {
  constructor() {
    this.renderer = new T.WebGLRenderer({ alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = T.LinearSRGBColorSpace // colours are written as they are
    this.canvas = this.renderer.domElement
    this.canvas.className = 'gem-canvas'
    this.canvas.setAttribute('aria-hidden', 'true')
    this.back = document.createElement('canvas')
    this.ctx = this.back.getContext('2d')
    this.camera = new T.OrthographicCamera(0, 1, 0, -1, -10, 10)
    this.scene = new T.Scene()
    this.uniforms = {
      uPlane: { value: Array.from({ length: COUNT }, () => new T.Vector4()) },
      uRot: { value: new T.Matrix3() }, uBack: { value: null },
      uCenter: { value: new T.Vector2() }, uSize: { value: new T.Vector2() },
      uRadius: { value: 1 }, uTime: { value: 0 }, uFire: { value: .85 }, uFrost: { value: 0 }, uPx: { value: .01 },
      uField: { value: new T.Vector3(1, 1, 1) },
    }
    this.quad = new T.Mesh(new T.PlaneGeometry(3, 3), new T.ShaderMaterial({
      uniforms: this.uniforms, fragmentShader: frag, transparent: true, premultipliedAlpha: true, depthTest: false,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    }))
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
    this.euler = new T.Euler(); this.m4 = new T.Matrix4()
    this.ratio = 2 // finer than most screens, which smooths the facet edges
    this.cut = 1
  }

  // Trade sharpness for speed on slower GPUs.
  coarser() { this.ratio = Math.max(1, this.ratio * .75) }

  // `cut` spreads over the groups in the order a cutter works.
  set cut(v) {
    if (v === this._cut) return
    this._cut = v
    const P = this.uniforms.uPlane.value, ease = t => 1 - (1 - t) ** 3
    facets.forEach((f, i) => {
      const t = ease(Math.min(1, Math.max(0, v * 6 - f.group)))
      P[i].set(...f.n, f.d + (1 - t) * .8)
    })
    this.uniforms.uFrost.value = .72 * (1 - Math.min(1, v * 1.5))
    const gone = ease(Math.min(1, Math.max(0, v * 6 - 4))) * .6
    rough.forEach((f, i) => P[facets.length + i].set(...f.n, f.d + gone))
  }
  get cut() { return this._cut }

  // Move into `host`, matching its size. `field` is the colour past the page's edge.
  mount(host, field) {
    if (this.canvas.parentNode !== host) host.append(this.canvas)
    this.uniforms.uField.value.set(...field)
    const w = host.clientWidth, h = host.clientHeight
    if (w === this.w && h === this.h && this.ratio === this.set) return
    this.set = this.ratio
    this.w = w; this.h = h
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(w, h, false)
    Object.assign(this.camera, { right: w, bottom: -h }); this.camera.updateProjectionMatrix()
    this.uniforms.uSize.value.set(w, h)
    this.scale = Math.min(1.5, 1800 / w)
    this.back.width = w * this.scale; this.back.height = h * this.scale
    this.uniforms.uBack.value?.dispose()
    const t = new T.CanvasTexture(this.back)
    t.colorSpace = T.NoColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter
    this.uniforms.uBack.value = t
  }

  // Draw what the stone sees behind it, in the host's own pixels.
  paint(draw) {
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    draw(this.ctx, this.w, this.h)
    this.uniforms.uBack.value.needsUpdate = true
  }

  // x, y and r are in the host's pixels, y down.
  render(x, y, r, { tilt, lean, spin, time }) {
    const u = this.uniforms
    this.quad.position.set(x, -y, 0); this.quad.scale.setScalar(r)
    u.uCenter.value.set(x, this.h - y); u.uRadius.value = r
    u.uPx.value = 1 / (r * this.renderer.getPixelRatio()); u.uTime.value = time
    this.euler.set(tilt, spin, lean, 'ZXY')
    u.uRot.value.setFromMatrix4(this.m4.makeRotationFromEuler(this.euler))
    this.renderer.render(this.scene, this.camera)
  }
}
