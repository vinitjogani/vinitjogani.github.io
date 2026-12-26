// Vinit's digital home: a toy house with one room for each section of the page.
import * as T from '/vendor/three.min.js'

const INK = '#08080a', WHITE = '#ffffff', WOOD = '#ffd9a0'
const BLUE = '#3d3dff', RED = '#e8392a', YELLOW = '#f5a623', GREEN = '#34a853'

const mats = {}
const mat = c => mats[c] ??= new T.MeshStandardMaterial({ color: c, roughness: .55 })
const add = (parent, geometry, color, x = 0, y = 0, z = 0, turn) => {
  const m = new T.Mesh(geometry, mat(color))
  m.position.set(x, y, z); if (turn) m.rotation.set(...turn)
  m.castShadow = m.receiveShadow = true
  parent.add(m); return m
}
const box = (w, h, d, r = .025) => new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
const tube = (r, h, r2 = r) => new T.CylinderGeometry(r, r2, h, 40)

const W = 1.2, H = 1.02, D = .95, WALL = .07

// Each room's things stand on y = 0, the floor.
const things = {
  projects(g) { // a desk, a screen, and app icons on the wall
    add(g, box(.72, .05, .36), WHITE, -.08, .34, .02)
    for (const x of [-.4, .24]) add(g, box(.05, .32, .3), WHITE, x, .16, .02)
    add(g, box(.44, .3, .04), INK, -.08, .57, -.04)
    add(g, box(.38, .24, .02), '#9fe3ff', -.08, .57, -.015)
    add(g, box(.05, .1, .04), INK, -.08, .4, -.04)
    add(g, box(.3, .025, .11), WHITE, -.08, .378, .1)
    ;[[RED, .33, .76], [YELLOW, .33, .57], [GREEN, .33, .38]].forEach(([c, x, y]) => add(g, box(.14, .14, .06, .035), c, x + .06, y, -.38))
  },
  story(g) { // a stack of books under a graduation cap
    ;[['#ffd3cc', .62, 0], [INK, .54, .05], [YELLOW, .58, -.04], [WHITE, .5, .06]].forEach(([c, w, x], i) =>
      add(g, box(w, .115, .4, .03), c, x - .02, .06 + i * .118, .04, [0, x * 2.4, 0]))
    const cap = new T.Group(); cap.position.set(0, .5, .04); cap.rotation.set(.1, .5, -.06); g.add(cap)
    add(cap, tube(.13, .1, .15), INK, 0, .04)
    add(cap, box(.42, .035, .42, .012), INK, 0, .11)
    add(cap, tube(.02, .03), YELLOW, 0, .14)
    add(cap, box(.018, .17, .018, .008), YELLOW, .19, .03, .19)
    add(cap, box(.2, .012, .018, .005), YELLOW, .1, .133, .1, [0, -.78, 0])
  },
  coverage(g) { // a microphone on a round stage
    add(g, tube(.4, .09), WHITE, 0, .045, .02)
    add(g, tube(.12, .03), INK, 0, .105, .02)
    add(g, tube(.017, .42), INK, 0, .32, .02)
    const mic = new T.Group(); mic.position.set(0, .56, .04); mic.rotation.x = .55; g.add(mic)
    add(mic, tube(.055, .2, .035), INK)
    add(mic, new T.SphereGeometry(.088, 32, 24), '#c9ccd6', 0, .14)
    for (const x of [-.36, .36]) {
      add(g, tube(.045, .12, .08), INK, x, .8, .12, [-.7, 0, x > 0 ? -.45 : .45])
    }
  },
  follow(g) { // a mailbox with its flag up
    add(g, box(.08, .4, .08), WOOD, 0, .2, .02)
    const b = new T.Group(); b.position.set(0, .5, .02); b.rotation.y = .45; g.add(b)
    add(b, box(.34, .2, .5, .03), WHITE, 0, -.03)
    add(b, tube(.17, .5), WHITE, 0, .07, 0, [Math.PI / 2, 0, 0])
    add(b, box(.2, .14, .02, .01), BLUE, 0, .03, .255)
    add(b, box(.025, .24, .03, .01), RED, .19, .16, .02)
    add(b, box(.025, .09, .13, .01), RED, .19, .245, .07)
    add(g, new T.SphereGeometry(.12, 24, 18), '#8fdcb0', -.4, .1, .18)
    add(g, new T.SphereGeometry(.08, 24, 18), '#8fdcb0', -.26, .06, .28)
  },
}

export class House {
  constructor(host, { onHover, onPick, calm }) {
    Object.assign(this, { host, calm, rooms: {}, look: { x: 0, y: 0 }, turn: 0, tip: 0 })
    const r = this.renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
    r.setPixelRatio(Math.min(devicePixelRatio, 2))
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap
    host.append(r.domElement)
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(22, 1, .1, 50)
    this.camera.position.set(0, 2.5, 10.4); this.camera.lookAt(0, 1.62, 0)
    this.scene.add(new T.HemisphereLight('#ffffff', '#ece9ff', 2.5))
    const sun = new T.DirectionalLight('#fff4e0', 2.4)
    sun.position.set(2.6, 5, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2 }); sun.shadow.normalBias = .02; sun.shadow.radius = 5
    this.scene.add(sun)
    this.body = new T.Group(); this.scene.add(this.body)
    this.build()
    this.resize()
    new ResizeObserver(() => this.resize()).observe(host)

    const ray = new T.Raycaster(), at = new T.Vector2()
    const find = e => {
      const b = host.getBoundingClientRect()
      at.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2)
      ray.setFromCamera(at, this.camera)
      for (const hit of ray.intersectObject(this.body, true)) for (let o = hit.object; o; o = o.parent) if (o.name) return o.name
      return null
    }
    host.addEventListener('pointermove', e => { const n = find(e); host.style.cursor = n ? 'pointer' : ''; if (n !== this.over) { this.over = n; onHover(n) } })
    host.addEventListener('pointerleave', () => { this.over = null; onHover(null) })
    host.addEventListener('click', e => { const n = find(e); if (n) onPick(n) })
  }

  build() {
    const b = this.body, full = W * 2 + WALL * 3
    this.base = add(b, box(full + .5, .12, D + .75, .05), '#b8ecc9', 0, -.1, .12)
    ;[['projects', BLUE, 0, 1], ['story', RED, 1, 1], ['coverage', YELLOW, 0, 0], ['follow', GREEN, 1, 0]].forEach(([name, color, cx, cy]) => {
      const room = new T.Group(); room.name = name
      room.position.set((cx - .5) * (W + WALL), cy * (H + WALL), 0); b.add(room)
      // The back wall glows a little, so each room reads as its section's colour.
      add(room, box(W + WALL, H + WALL, WALL, .02), color, 0, H / 2 + WALL / 2, -D / 2)
        .material = new T.MeshStandardMaterial({ color, roughness: .8, emissive: color, emissiveIntensity: .45 })
      add(room, box(W + WALL * 2, WALL, D + WALL, .02), WHITE, 0, 0, 0)
      add(room, box(W + WALL * 2, WALL, D + WALL, .02), WHITE, 0, H + WALL, 0)
      for (const s of [-1, 1]) add(room, box(WALL, H + WALL * 2, D + WALL, .02), WHITE, s * (W + WALL) / 2, H / 2 + WALL / 2, 0)
      const g = new T.Group(); g.position.y = WALL / 2; room.add(g); things[name](g)
      this.rooms[name] = { room, g }
    })
    // The roof carries the portrait's ring as its window.
    const roof = this.roof = new T.Group(); roof.position.y = H * 2 + WALL * 2.5; b.add(roof)
    const half = full / 2 + .16, tall = .98, tri = new T.Shape()
    tri.moveTo(-half, 0); tri.lineTo(half, 0); tri.lineTo(0, tall); tri.closePath()
    const slab = new T.ExtrudeGeometry(tri, { depth: D + .1, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 4 })
    slab.translate(0, .04, -D / 2 - .05); add(roof, slab, INK)
    const z = D / 2 + .1
    add(roof, new T.TorusGeometry(.2, .045, 20, 48), WHITE, 0, .38, z)
    add(roof, tube(.19, .03), YELLOW, 0, .38, z, [Math.PI / 2, 0, 0])
    this.chimney = add(roof, box(.24, .62, .24), RED, .78, .62, -.12)
    this.smoke = [0, 1, 2].map(i => add(roof, new T.SphereGeometry(.12, 24, 18), '#f1f1f6', .78, 1.1 + i * .2, -.12))
    this.smoke.forEach(s => { s.castShadow = false })
  }

  // Pieces land one after another.
  arrive(gsap) {
    const tl = gsap.timeline()
    tl.from(this.base.scale, { x: 0, z: 0, duration: .5, ease: 'back.out(1.6)' })
    ;['coverage', 'follow', 'projects', 'story'].forEach((n, i) => {
      const { room, g } = this.rooms[n]
      tl.from(room.scale, { x: .001, y: .001, z: .001, duration: .55, ease: 'back.out(1.7)' }, .2 + i * .13)
        .from(g.scale, { x: .001, y: .001, z: .001, duration: .6, ease: 'back.out(2.4)' }, .5 + i * .13)
    })
    tl.from(this.roof.position, { y: 5.6, duration: .7, ease: 'bounce.out' }, .85)
  }

  hop(name, gsap) {
    const r = this.rooms[name]
    if (!r || this.calm || gsap.isTweening(r.g.position)) return
    gsap.timeline().to(r.g.position, { y: .2, duration: .16, ease: 'power2.out' }).to(r.g.position, { y: WALL / 2, duration: .5, ease: 'bounce.out' })
    gsap.fromTo(r.g.rotation, { y: 0 }, { y: Math.PI * 2, duration: .7, ease: 'power2.out' })
  }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    if (this.calm) this.render(0)
  }

  render(time) {
    this.turn += (-.34 + this.look.x * .5 - this.turn) * .07; this.tip += (this.look.y * .12 - this.tip) * .07
    if (this.calm) { this.turn = -.34; this.tip = 0 }
    this.body.rotation.set(this.tip, this.turn + Math.sin(time * .7) * .04, 0)
    this.smoke.forEach((s, i) => {
      const k = (time * .28 + i / 3) % 1
      s.position.set(.78 + Math.sin(k * 5 + i) * .07 * k, .98 + k * .62, -.12); s.scale.setScalar(Math.max(.001, Math.sin(k * Math.PI) * (.6 + k * .5)))
    })
    this.renderer.render(this.scene, this.camera)
  }
}
