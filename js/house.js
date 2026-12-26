// Vinit's digital home. The model and its light are made in Blender (see model/); this file shows it and flies the camera.
import * as T from '/vendor/three.min.js'

const FOV = 30, TAN = Math.tan(FOV * Math.PI / 360)
const ROOMS = { projects: [-.83, 2.2], story: [.83, 2.2], coverage: [-.83, .82], follow: [.83, .82] }
// Each flight ends facing a bare patch of wall, so the room's colour becomes the page.
const WALL = { projects: [.44, .16], story: [.12, .3], coverage: [.27, .12], follow: [.44, .1] }
const DOOR = .72, OUT = 5.6 // how close the camera gets to a room, and how far it backs out between two
const clamp = x => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k

// The baked picture already holds the light. This adds the shine that moves with the camera.
const toy = map => new T.ShaderMaterial({
  uniforms: { map: { value: map }, lift: { value: 0 } },
  vertexShader: 'varying vec2 u; varying vec3 n, v; void main() { u = uv; n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); v = -p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform sampler2D map; uniform float lift; varying vec2 u; varying vec3 n, v;
    void main() {
      vec3 N = normalize(n), V = normalize(v), c = texture2D(map, u).rgb;
      float shine = pow(max(dot(N, normalize(V + normalize(vec3(.5, .8, .7)))), 0.), 70.) * .3;
      c = c * (1. + lift) + shine + pow(1. - max(dot(N, V), 0.), 4.) * .1;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
})

async function loadModel(path) {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  const data = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return new Promise((ok, no) => new T.GLTFLoader().parse(data, '', g => ok(g.scene), no))
}
const loadPicture = path => new T.TextureLoader().loadAsync(path).then(t => {
  t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t
})

export class House {
  constructor(canvas, spot, { calm }) {
    Object.assign(this, { canvas, spot, calm, look: { x: 0, y: 0 }, turn: -.36, tip: 0, trip: { from: 'top', to: 'top', t: 0 }, pieces: {} })
    const r = this.renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
    r.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(FOV, 1, .1, 80); this.body = new T.Group(); this.scene.add(this.body)
    this.ray = new T.Raycaster(); this.point = new T.Vector2()
  }

  async load() {
    const names = ['ext', ...Object.keys(ROOMS)]
    const [model, ...pictures] = await Promise.all([loadModel('/house/house.glb.gz'), ...names.map(n => loadPicture(`/house/${n}.webp`))])
    const mats = this.mats = Object.fromEntries(names.map((n, i) => [n, toy(pictures[i])]))
    model.updateMatrixWorld(true)
    const box = new T.Box3()
    for (const mesh of model.children.slice()) {
      const [n, part] = mesh.name.replace(/__x.*/, '').split('_'), key = n === 'smoke' ? 'ext' : n
      mesh.traverse(m => { if (m.isMesh) m.material = mats[key] })
      // Each piece turns and hops around the point it stands on.
      box.setFromObject(mesh); const g = new T.Group()
      g.position.set((box.min.x + box.max.x) / 2, n === 'smoke' ? (box.min.y + box.max.y) / 2 : box.min.y, (box.min.z + box.max.z) / 2)
      this.body.add(g); g.updateMatrixWorld(true); g.attach(mesh)
      if (n === 'smoke') this.smoke = [g, g.clone(), g.clone()]
      else if (part && part !== 'room') (this.pieces[n] ??= []).push(g)
    }
    this.smoke.forEach(s => this.body.add(s)); this.vent = this.smoke[0].position.clone()
    this.resize(); new ResizeObserver(() => this.resize()).observe(this.canvas)
    return this
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h
    // At home, the house fills its spot in the hero.
    const c = this.canvas.getBoundingClientRect(), s = this.spot.getBoundingClientRect()
    this.w = w; this.h = h; this.home = { far: 5.5 * h / s.height / (2 * TAN), dx: s.left + s.width / 2 - c.left - w / 2, dy: s.top + s.height / 2 - c.top - h / 2 }
    this.render(this.time || 0)
  }

  // Where the camera is: k = 0 at home, 1 inside a room.
  pose() {
    const { from, to, t } = this.trip, { far, dx, dy } = this.home, cam = this.camera
    let x, y, z, k = 1, lead = 0
    if (from === to && from !== 'top') { [x, y] = ROOMS[to]; z = DOOR }
    else if (from !== 'top' && to !== 'top') {
      const [ax, ay] = ROOMS[from], [bx, by] = ROOMS[to], m = smooth(.18, .82, t)
      x = mix(ax, bx, m); y = mix(ay, by, m); lead = (bx - ax) * Math.sin(m * Math.PI) * .22
      z = DOOR + (OUT - DOOR) * Math.sin(Math.PI * t) ** 1.25
    } else {
      k = from === to ? 0 : to === 'top' ? 1 - t : t
      const r = ROOMS[from === 'top' ? to : from] || [0, 2.2], m = smooth(0, .75, k)
      x = mix(0, r[0], m); y = mix(3.1, r[1], m); z = Math.exp(mix(Math.log(far), Math.log(DOOR), k)); k = m
    }
    const near = to === 'top' ? from : from === 'top' || t > .5 ? to : from, close = smooth(DOOR + 1.9, DOOR, z)
    if (near !== 'top') { x += WALL[near][0] * close; y += WALL[near][1] * close }
    cam.position.set(x, y, z); cam.lookAt(x + lead, mix(2.28, y, k), k < 1 ? mix(0, -2, k) : z - 5)
    if (k < 1) cam.setViewOffset(this.w, this.h, -dx * (1 - k), -dy * (1 - k), this.w, this.h); else cam.clearViewOffset()
    cam.updateProjectionMatrix()
    this.inside = k
  }

  roomAt(px, py) {
    const b = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(this.point.set((px - b.left) / b.width * 2 - 1, 1 - (py - b.top) / b.height * 2), this.camera)
    const p = this.ray.ray.intersectPlane(this.face ??= new T.Plane(), this.hit ??= new T.Vector3())
    if (!p) return null
    this.body.worldToLocal(p)
    for (const [n, [x, y]] of Object.entries(ROOMS)) if (Math.abs(p.x - x) < .78 && Math.abs(p.y - y) < .68) return n
    return Math.abs(p.x) < 1.8 && p.y > 0 && p.y < 4.6 ? 'house' : null
  }

  arrive() {
    const all = Object.values(this.pieces).flat().map(g => g.scale)
    gsap.from(this.body.scale, { x: .001, y: .001, z: .001, duration: .9, ease: 'back.out(1.6)' })
    gsap.from(all, { x: .001, y: .001, z: .001, duration: .6, ease: 'back.out(2.4)', stagger: .05, delay: .35 })
  }

  hop(name) {
    for (const [n, m] of Object.entries(this.mats || {})) gsap.to(m.uniforms.lift, { value: n === name ? .07 : 0, duration: .25 })
    if (this.calm) return
    this.pieces[name]?.forEach((g, i) => {
      if (gsap.isTweening(g.position)) return
      const y = g.position.y, d = i * .06
      gsap.timeline({ delay: d }).to(g.scale, { y: .86, x: 1.07, z: 1.07, duration: .1 }).to(g.scale, { y: 1.08, x: .96, z: .96, duration: .14 }).to(g.scale, { y: 1, x: 1, z: 1, duration: .6, ease: 'elastic.out(1,.4)' })
      gsap.timeline({ delay: d }).to(g.position, { y: y + .13, duration: .2, delay: .09, ease: 'power2.out' }).to(g.position, { y, duration: .22, ease: 'power2.in' })
    })
  }

  render(time) {
    this.time = time; this.pose()
    const free = 1 - this.inside
    this.turn += (this.look.x * .55 - .36 - this.turn) * .07; this.tip += (this.look.y * .1 - this.tip) * .07
    if (this.calm) { this.turn = -.36; this.tip = 0 }
    this.body.rotation.set(this.tip * free, (this.turn + (this.calm ? 0 : Math.sin(time * .7) * .05)) * free, 0)
    this.body.updateMatrixWorld(true); (this.face ??= new T.Plane()).set(new T.Vector3(0, 0, 1), -.6).applyMatrix4(this.body.matrixWorld)
    this.smoke.forEach((s, i) => {
      const k = (time * .24 + i / 3) % 1
      s.position.set(this.vent.x + Math.sin(k * 5 + i) * .1 * k, this.vent.y - .3 + k * .85, this.vent.z); s.scale.setScalar(Math.max(.001, Math.sin(k * Math.PI) * (.45 + k * .6)))
    })
    this.renderer.render(this.scene, this.camera)
  }
}
