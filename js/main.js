/* global gsap */
import { startReel } from './reel.js'

const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/* Headline: one span per letter so letters can move. */
const h1 = $('h1')
h1.innerHTML = h1.textContent.split(' ').map((w, i, all) =>
  `<span class="word" aria-hidden="true">${[...w].map(c => `<span class="ch">${c}</span>`).join('')}${i < all.length - 1 ? '<span>&nbsp;</span>' : ''}</span>`).join('')

/* Wink on hover or tap. */
const portrait = $('#portrait')
const wink = on => portrait.classList.toggle('winking', on)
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

  /* Each slide's pieces rise once, as the slide arrives. */
  const slides = new Map([
    ['.projects', 'h2, header p, .bar'], ['.story', 'h2, header p, .say p, .path'],
    ['.coverage', 'h2, header p, .side, .press'], ['.follow', 'h2, header p, li'],
  ].map(([s, parts]) => [$(s), $$(parts, $(s))]))
  slides.forEach(parts => gsap.set(parts, { y: 36, opacity: 0 }))
  gsap.set('.peek', { yPercent: 100 })
  const io = new IntersectionObserver(es => es.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return
    io.unobserve(target)
    gsap.to(slides.get(target), { y: 0, opacity: 1, duration: .6, stagger: .06, ease: 'power3.out', clearProps: 'transform,opacity' })
    if (target.matches('.follow')) gsap.to('.peek', { yPercent: 0, duration: .9, delay: .25, ease: 'back.out(1.3)' })
  }), { threshold: .2 })
  slides.forEach((_, s) => io.observe(s))
}

/* Projects */
const reel = startReel($('.reel'), $('.quilt'), { calm })
$$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
  $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === btn))
  reel.filter(btn.dataset.filter)
}))
$$('[data-turn]').forEach(b => b.addEventListener('click', () => reel.turn(+b.dataset.turn)))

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
  import('./press.js').then(m => m.startPress(press, thumbs.map(t => $('img', t)), '#f5a623')).then(go => {
    print = go
    if (shown) go(shown, 1)
  }).catch(err => console.warn('Halftone press unavailable, showing plain photos.', err))
}, { rootMargin: '1200px' }).observe(press)

/* The house. Its rooms and the links at the top light each other up. */
import('./house.js').then(({ House }) => {
  const links = $$('.hero nav a'), id = a => a.hash.slice(1), hero = $('.hero')
  const house = new House($('#house'), {
    calm,
    onHover(name) { links.forEach(a => a.classList.toggle('on', id(a) === name)); house.hop(name, gsap) },
    onPick(name) { $('#' + name).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }) },
  })
  if (calm) return house.render(0)
  links.forEach(a => a.addEventListener('pointerenter', () => house.hop(id(a), gsap)))
  addEventListener('pointermove', e => { house.look = { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5 } }, { passive: true })
  house.arrive(gsap)
  gsap.ticker.add(time => { if (scrollY < hero.offsetHeight && !document.hidden) house.render(time) })
}).catch(err => {
  console.warn('The house needs WebGL. Showing the page without it.', err)
  $('#house').remove()
})
