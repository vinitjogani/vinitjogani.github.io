/* global gsap */
import { startReel } from './reel.js'
import { startFan } from './fan.js'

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

}

/* Each slide's pieces rise as you arrive. */
const parts = {
  projects: 'h2, header p, .bar', story: 'h2, header p, .say p, .path',
  coverage: 'h2, header p, .show > :not(.fan)', follow: 'h2, header p, li',
}
const risen = new Set()
const hide = id => { gsap.set($$(parts[id], $('#' + id)), { y: 36, opacity: 0 }); if (id === 'follow') gsap.set('.peek', { yPercent: 100 }) }
const rise = id => {
  if (calm || !parts[id]) return
  hide(id); risen.add(id)
  gsap.to($$(parts[id], $('#' + id)), { y: 0, opacity: 1, duration: .6, stagger: .05, ease: 'power3.out', clearProps: 'transform,opacity', overwrite: true })
  if (id === 'follow') gsap.to('.peek', { yPercent: 0, duration: .9, delay: .2, ease: 'back.out(1.3)', overwrite: true })
  if (id === 'coverage') fan.open()
}

/* Projects */
const reel = startReel($('.reel'), $('.quilt'), { calm })
$$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
  $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === btn))
  reel.filter(btn.dataset.filter)
}))
$$('[data-turn]').forEach(b => b.addEventListener('click', () => reel.turn(+b.dataset.turn)))

/* Coverage */
const fan = startFan($('.show'), { calm })
addEventListener('keydown', e => {
  const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
  if (by && (tour?.at === 'coverage' || $('#coverage').contains(e.target))) fan.step(by)
})

/* Without the tour, slides rise as they scroll in. */
let tour = null
const scrollReveal = () => {
  if (calm) return
  const io = new IntersectionObserver(es => es.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return
    io.unobserve(target)
    if (!tour?.on && !risen.has(target.id)) rise(target.id)
  }), { threshold: .2 })
  Object.keys(parts).forEach(id => { if (!risen.has(id)) hide(id); io.observe($('#' + id)) })
}

/* A label that follows the pointer over the house and the photos. */
const tag = $('#tag'), finger = matchMedia('(hover: none)').matches
const tx = gsap.quickTo(tag, 'x', { duration: .35, ease: 'power3' }), ty = gsap.quickTo(tag, 'y', { duration: .35, ease: 'power3' })
const say = text => { if (text) tag.textContent = text; tag.classList.toggle('on', !!text && !finger) }
if (!calm) addEventListener('pointermove', e => { tx(e.clientX); ty(e.clientY) }, { passive: true })
$('.fan').addEventListener('pointerenter', () => say('Drag me')); $('.fan').addEventListener('pointerleave', () => say(''))

/* The house, and the tour through it. */
const links = $$('nav a'), id = a => a.hash.slice(1), hero = $('.hero'), stage = $('#stage'), slides = $$('.slide')
const light = name => links.forEach(a => a.classList.toggle('on', id(a) === name))
import('./house.js').then(({ House }) => new House(stage, $('#house'), { calm }).load()).then(async house => {
  let over = null
  const hover = name => { if (name !== over) { over = name; light(name === 'house' ? null : name); house.hop(name); hero.style.cursor = name && name !== 'house' ? 'pointer' : ''; say(name && name !== 'house' ? $(`nav a[href="#${name}"]`).textContent + ' →' : '') } }
  const home = () => !(tour?.on ? tour.busy || tour.at !== 'top' : scrollY > hero.offsetHeight / 2) && !diving
  const pick = e => home() && !e.target.closest('a, button') ? house.roomAt(e.clientX, e.clientY) : null
  let diving = false

  // On a small screen the camera still flies into the room, then the page is there.
  const dive = name => {
    if (calm || name === 'top' || !home()) return $('#' + name).scrollIntoView()
    diving = true; stage.classList.add('dive'); house.trip = { from: 'top', to: name, t: 0 }
    gsap.timeline({ onComplete() { diving = false; stage.classList.remove('dive'); stage.style.opacity = ''; house.trip = { from: 'top', to: 'top', t: 0 } } })
      .to(house.trip, { t: 1, duration: 1.2, ease: 'power2.inOut' })
      .add(() => { $('#' + name).scrollIntoView({ behavior: 'instant' }); rise(name) }, 1.05)
      .to(stage, { opacity: 0, duration: .3 }, 1.1)
  }
  const visit = name => { hover(null); if (tour?.on) tour.go(name); else dive(name) }

  addEventListener('pointermove', e => {
    house.look = { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5 }
    if (e.pointerType === 'mouse') hover(pick(e))
  }, { passive: true })
  hero.addEventListener('click', e => { const n = pick(e); if (n && n !== 'house') visit(n) })
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault(); visit(id(a))
    if (!tour?.on) try { history.replaceState(null, '', a.hash) } catch { /* not allowed inside some embeds */ }
  })
  links.forEach(a => a.addEventListener('pointerenter', () => { if (home()) house.hop(id(a)) }))
  if (calm) return
  const { startTour } = await import('./tour.js')
  tour = startTour({ slides, house, onEnter: rise, onLeave: (from, to) => { light(to); say(''); document.documentElement.dataset.at = to }, onSettle: at => { light(at); document.documentElement.dataset.at = at } })
  if (tour.at === 'top') house.arrive()
  gsap.ticker.add(time => {
    if (document.hidden) return
    const show = tour.on ? tour.busy || tour.at === 'top' : diving || scrollY < hero.offsetHeight
    stage.style.visibility = show ? '' : 'hidden'
    if (show) house.render(time)
  })
}).catch(err => {
  console.warn('The house needs WebGL. Showing the page without it.', err)
  stage.remove(); $('#house').remove()
}).finally(scrollReveal)
