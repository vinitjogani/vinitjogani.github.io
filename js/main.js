/* global gsap, ScrollTrigger, Flip */
gsap.registerPlugin(ScrollTrigger, Flip)

const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const INK = '#0d0d0d', RED = '#e8392a', YELLOW = '#f5a623'

/* Headline: one span per letter, so letters can move and the stone can redraw them. */
const h1 = $('h1')
h1.innerHTML = h1.textContent.split(' ').map((w, i, all) =>
  `<span class="word" aria-hidden="true">${[...w].map(c => `<span class="ch">${c}</span>`).join('')}${i < all.length - 1 ? '<span>&nbsp;</span>' : ''}</span>`).join('')

/* Wink on hover or tap. */
const portrait = $('#portrait'), hero = $('.hero')
let repaint = () => {}
const wink = on => { portrait.classList.toggle('winking', on); repaint() }
portrait.addEventListener('pointerenter', () => wink(true))
portrait.addEventListener('pointerleave', () => wink(false))

if (!calm) {
  gsap.timeline({ defaults: { ease: 'back.out(1.7)' } })
    .from('.ch', { yPercent: 130, rotation: () => gsap.utils.random(-25, 25), opacity: 0, duration: .8, stagger: .035 })
    .from('.ring', { scale: 0, duration: .8 }, .15)
    .from('.bust img', { yPercent: 105, duration: .9, ease: 'back.out(1.25)' }, .4)
    .from('.hello > *', { y: 40, opacity: 0, duration: .6, stagger: .1 }, .8)
    .call(() => wink(true), null, 1.7).call(() => wink(false), null, 2.15)

  /* Letters hop when the pointer runs over them. */
  $$('.ch').forEach(ch => ch.addEventListener('pointerenter', () => {
    if (!gsap.isTweening(ch)) gsap.timeline().to(ch, { yPercent: -16, rotation: gsap.utils.random(-9, 9), duration: .16 }).to(ch, { yPercent: 0, rotation: 0, duration: .7, ease: 'elastic.out(1,.4)' })
  }))

  $$('.projects h2, .coverage h2, .follow h2, .statement p').forEach(el =>
    gsap.from(el, { x: -70, opacity: 0, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } }))
  ScrollTrigger.batch('.tile', {
    start: 'top 92%', once: true,
    onEnter: t => gsap.from(t.map(x => x.querySelector('img')), { scale: 0, rotation: -40, duration: .8, stagger: .07, ease: 'back.out(2)', clearProps: 'all' }),
  })
  gsap.from('.peek', { yPercent: 100, ease: 'none', scrollTrigger: { trigger: '.follow', start: 'bottom bottom+=360', end: 'bottom bottom', scrub: .4 } })
}

/* Project filters */
const tiles = $$('.tile'), quilt = $('.quilt')
let flip = null
$$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
  flip?.progress(1)
  $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === btn))
  const f = btn.dataset.filter, state = Flip.getState(tiles), was = quilt.offsetHeight
  tiles.forEach(t => t.classList.toggle('hide', f !== 'All' && !t.dataset.cat.split(',').includes(f)))
  if (calm) return ScrollTrigger.refresh()
  const now = quilt.offsetHeight
  flip = Flip.from(state, {
    duration: .55, ease: 'power3.inOut', absolute: true,
    onEnter: els => gsap.fromTo(els, { opacity: 0, scale: .7 }, { opacity: 1, scale: 1, duration: .45 }),
    onLeave: els => gsap.to(els, { opacity: 0, scale: .7, duration: .3 }),
    onComplete: () => { gsap.set(tiles, { clearProps: 'opacity,scale,transform' }); gsap.killTweensOf(quilt); gsap.set(quilt, { clearProps: 'height' }); ScrollTrigger.refresh() },
  })
  /* Tiles leave the flow while they fly, so the quilt carries its own height. */
  gsap.fromTo(quilt, { height: was }, { height: now, duration: .55, ease: 'power3.inOut', overwrite: true })
}))

/* Coverage */
const press = $('#press'), thumbs = $$('.thumbs button'), caption = $('.caption')
let shown = 0, print = null
const show = (i, side = Math.sign(i - shown) || 1) => {
  i = (i + thumbs.length) % thumbs.length
  if (i === shown) return
  shown = i
  const b = thumbs[i], img = $('img', b)
  thumbs.forEach(t => t.toggleAttribute('aria-current', t === b)); b.setAttribute('aria-current', 'true')
  $('h3', caption).textContent = b.dataset.title; $('p', caption).textContent = b.dataset.place
  Object.assign($('img', press), { src: img.src, alt: img.alt })
  if (print) { print(i, side); gsap.from(caption.children, { y: 24, opacity: 0, duration: .5, stagger: .06, ease: 'power3.out' }) }
}
thumbs.forEach((t, i) => t.addEventListener('click', () => show(i)))
$$('[data-step]').forEach(b => b.addEventListener('click', () => show(shown + +b.dataset.step, +b.dataset.step)))
let startX = null
press.addEventListener('pointerdown', e => { startX = e.clientX })
addEventListener('pointerup', e => {
  if (startX === null) return
  const dx = e.clientX - startX; startX = null
  if (Math.abs(dx) > 40) show(shown - Math.sign(dx), -Math.sign(dx))
})
press.addEventListener('dragstart', e => e.preventDefault())
if (!calm) new IntersectionObserver((e, io) => {
  if (!e[0].isIntersecting) return
  io.disconnect()
  import('./press.js').then(m => m.startPress(press, thumbs.map(t => $('img', t)), YELLOW)).then(go => {
    print = go
    if (shown) go(shown, 1)
  }).catch(err => console.warn('Halftone press unavailable, showing plain photos.', err))
}, { rootMargin: '1200px' }).observe(press)

/* The diamond */
async function startGem() {
  const { Gem } = await import('./gem.js')
  await Promise.all([document.fonts.load('100px Dela'), ...$$('.bust img').map(i => i.decode())])
  const gem = new Gem()
  const story = $('.story'), stage = $('.stage'), track = $('.track')
  const spots = { hero: $('#gem-hero'), story: $('#gem-story') }
  const years = $$('.year'), cuts = $$('.cuts li')
  const pose = { x: 0, y: 0, vx: 0, vy: 0, spin: .3, push: 0, px: 0, py: 0, size: calm ? 1 : 0 }
  let where = null, dirty = true, storyCut = 0

  const letter = (ctx, el, host, color) => {
    const cs = getComputedStyle(el), size = parseFloat(cs.fontSize), b = el.getBoundingClientRect()
    ctx.font = `400 ${size}px Dela`; ctx.fillStyle = color
    const m = ctx.measureText(el.textContent)
    ctx.fillText(el.textContent, b.left - host.left + (b.width - m.width) / 2,
      b.top - host.top + (b.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent)
  }
  const paintHero = (ctx, w, h) => {
    const o = hero.getBoundingClientRect(), b = portrait.getBoundingClientRect(), d = b.width
    const cx = b.left - o.left + d / 2, cy = b.top - o.top + d / 2
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h)
    $$('.ch').forEach(c => letter(ctx, c, o, INK))
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, 7); ctx.fill()
    ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(cx, cy, d * .445, 0, 7); ctx.fill()
    ctx.save(); ctx.beginPath()
    ctx.moveTo(cx - d / 2, cy - d); ctx.lineTo(cx - d / 2, cy); ctx.arc(cx, cy, d / 2, Math.PI, 0, true); ctx.lineTo(cx + d / 2, cy - d); ctx.clip()
    const img = $(portrait.classList.contains('winking') ? '.wink' : '.face'), iw = d * 1.15, ih = iw * 855 / 917
    ctx.drawImage(img, cx - iw / 2, cy + d / 2 - ih, iw, ih)
    ctx.restore()
  }
  const paintStory = (ctx, w, h) => {
    const o = stage.getBoundingClientRect()
    ctx.fillStyle = RED; ctx.fillRect(0, 0, w, h)
    years.forEach((y, i) => {
      const a = +gsap.getProperty(cuts[i], 'autoAlpha')
      if (a > .01) { ctx.globalAlpha = a; letter(ctx, y, o, '#fff'); ctx.globalAlpha = 1 }
    })
  }
  repaint = () => { dirty = true }
  addEventListener('resize', repaint)

  if (!calm) {
    /* Each milestone takes one more set of facets off the rough. */
    story.classList.add('live')
    const tl = gsap.timeline({ scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: .5 }, onUpdate: repaint })
    gsap.set(cuts.slice(1), { autoAlpha: 0 })
    cuts.forEach((li, i) => {
      const y = $('.year', li), what = $('.what', li)
      if (i) tl.fromTo(li, { autoAlpha: 0 }, { autoAlpha: 1, duration: .1 }, i - .2)
        .fromTo(y, { yPercent: 70 }, { yPercent: 0, duration: .3, ease: 'power3.out' }, i - .2)
        .fromTo(what, { y: 50 }, { y: 0, duration: .3, ease: 'power3.out' }, i - .2)
      if (i < cuts.length - 1) tl.to(y, { yPercent: -70, duration: .2, ease: 'power2.in' }, i + .62)
        .to(li, { autoAlpha: 0, duration: .1 }, i + .72)
    })
    tl.to({}, { duration: .5 }, 5.3)
    ScrollTrigger.create({ trigger: track, start: 'top 60%', end: 'bottom bottom', onUpdate: s => { storyCut = s.progress } })
    ScrollTrigger.refresh()

    addEventListener('pointermove', e => { pose.px = e.clientX / innerWidth - .5; pose.py = e.clientY / innerHeight - .5 }, { passive: true })

    /* Grab the hero stone and fling it. It springs home. */
    let grab = null
    spots.hero.addEventListener('pointerdown', e => { grab = { x: e.clientX - pose.x, y: e.clientY - pose.y, last: e.clientX }; spots.hero.setPointerCapture(e.pointerId) })
    spots.hero.addEventListener('pointermove', e => {
      if (!grab) return
      pose.x = e.clientX - grab.x; pose.y = e.clientY - grab.y; pose.vx = pose.vy = 0
      pose.push += (e.clientX - grab.last) * .0016; grab.last = e.clientX
    })
    const drop = () => { grab = null }
    spots.hero.addEventListener('pointerup', drop); spots.hero.addEventListener('pointercancel', drop)
    pose.held = () => grab
    gsap.to(pose, { size: 1, duration: 1.3, delay: .5, ease: 'elastic.out(1,.6)' })
    gsap.from(pose, { push: .35, duration: .1, delay: .5 })
  }

  const inView = el => { const b = el.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight }
  let last = 0, slow = 0
  const frame = time => {
    const host = inView(hero) ? hero : !calm && inView(stage) ? stage : null
    if (!host || document.hidden) return
    if (host !== where) { where = host; dirty = true }
    if (time - last < .5 && !calm) {
      slow = slow * .95 + (time - last) * .05
      if (slow > .028 && gem.ratio > 1) { gem.coarser(); slow = 0 }
    }
    const w = gem.w, h = gem.h, sharp = gem.set
    gem.mount(host, host === hero ? [1, 1, 1] : [.91, .224, .165])
    if (dirty || w !== gem.w || h !== gem.h || sharp !== gem.set) { gem.paint(host === hero ? paintHero : paintStory); dirty = false }

    const dt = Math.min(.05, time - last); last = time
    if (!calm) {
      pose.push *= Math.exp(-dt * 1.6); pose.spin += dt * .28 + pose.push
      if (!pose.held()) {
        pose.vx += (-pose.x * 110 - pose.vx * 9) * dt; pose.vy += (-pose.y * 110 - pose.vy * 9) * dt
        pose.x += pose.vx * dt; pose.y += pose.vy * dt
      }
    }
    const o = host.getBoundingClientRect(), b = (host === hero ? spots.hero : spots.story).getBoundingClientRect()
    let x = b.left - o.left + b.width / 2, y = b.top - o.top + b.height / 2, tilt = .72, lean = -.28, size = b.width / 2
    if (host === hero) {
      x += pose.x; y += pose.y + Math.sin(time * 1.1) * 8; size *= pose.size; gem.cut = 1
    } else {
      tilt = .5 + storyCut * .35; lean = -.15; size *= .84; gem.cut = Math.min(1, Math.max(0, storyCut * 1.14 - .06))
    }
    if (size > 1) gem.render(x, y, size, { tilt: tilt + pose.py * .5, lean: lean - pose.px * .3, spin: pose.spin + pose.px * .7 + (host === stage ? storyCut * 4 : 0), time })
  }
  if (calm) { frame(1); addEventListener('resize', () => frame(1)); repaint = () => { dirty = true; frame(1) } }
  else gsap.ticker.add(frame)
  /* The letters are still landing when the stone first looks at them. */
  if (!calm) gsap.to({}, { duration: 2.4, onUpdate: repaint })
}
startGem().catch(err => {
  console.warn('The diamond needs WebGL. Showing the page without it.', err)
  $$('.gem-spot').forEach(e => e.remove())
})
