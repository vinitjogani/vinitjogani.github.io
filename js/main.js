/* global gsap */
import { startReel } from './reel.js'
import { startFan } from './fan.js'
import { startTour } from './tour.js'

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
    .from('.hello, .hero .cta', { y: 40, opacity: 0, duration: .6, stagger: .1 }, .8)
    .fromTo('.hero', { '--down': 0, '--over': 0 }, { '--down': 1, '--over': 1, duration: 1.2, ease: 'power3.inOut' }, 0)
    .call(() => wink(true), null, 1.7).call(() => wink(false), null, 2.15)

  /* Letters hop when the pointer runs over them. */
  $$('.ch').forEach(ch => ch.addEventListener('pointerenter', () => {
    if (!gsap.isTweening(ch)) gsap.timeline().to(ch, { yPercent: -16, rotation: gsap.utils.random(-9, 9), duration: .16 }).to(ch, { yPercent: 0, rotation: 0, duration: .7, ease: 'elastic.out(1,.4)' })
  }))

}

/* Each slide's pieces rise as you arrive. */
const parts = {
  projects: 'h2, header p, .bar', story: 'h2, header p, .say p, .path li',
  coverage: 'h2, header p, .show > :not(.fan)', follow: 'h2, header p, li',
}
const risen = new Set()
const hide = id => { gsap.set($$(parts[id], $('#' + id)), { y: 36, opacity: 0 }); if (id === 'follow') gsap.set('.peek', { yPercent: 100 }) }
const rise = (id, covered) => {
  if (calm || !parts[id]) return
  // The dot uncovers My Story, so it is already in place underneath.
  if (id === 'story' && covered) {
    const s = $('#story'), all = $$(parts.story, s)
    risen.add(id); gsap.killTweensOf([s, ...all]); gsap.set(all, { clearProps: 'transform,opacity' }); gsap.set(s, { '--down': 1, '--over': 1 })
    return
  }
  hide(id); risen.add(id)
  const s = $('#' + id)
  if (s.matches('.lines')) gsap.fromTo(s, { '--down': 0, '--over': 0 }, { '--down': 1, '--over': 1, duration: 1, ease: 'power3.inOut', overwrite: true })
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

/* A label that follows the pointer over the photos. */
const tag = $('#tag'), finger = matchMedia('(hover: none)').matches
if (!calm && !finger) {
  const tx = gsap.quickTo(tag, 'x', { duration: .35, ease: 'power3' }), ty = gsap.quickTo(tag, 'y', { duration: .35, ease: 'power3' })
  addEventListener('pointermove', e => { tx(e.clientX); ty(e.clientY) }, { passive: true })
  $('.fan').addEventListener('pointerenter', () => tag.classList.add('on'))
  $('.fan').addEventListener('pointerleave', () => tag.classList.remove('on'))
}

/* The tour between slides */
const links = $$('nav a'), id = a => a.hash.slice(1), root = document.documentElement
const mark = at => { links.forEach(a => a.classList.toggle('on', id(a) === at)); root.dataset.at = at }
if (!calm) {
  tour = startTour({
    slides: $$('.slide'), dot: $('#dot'), onSettle: mark,
    // On the way out of the hero, Vinit ducks behind the ring first.
    onLeave(from) { tag.classList.remove('on'); if (from !== 'top') return 0; gsap.to('.bust img', { yPercent: 105, duration: .28, ease: 'power2.in', overwrite: true }); return .24 },
    onEnter(at, covered) {
      if (at !== 'top') return rise(at, covered)
      gsap.fromTo('.bust img', { yPercent: 105 }, { yPercent: 0, duration: .8, delay: .9, ease: 'back.out(1.25)', overwrite: true })
    },
  })
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]')
  if (!a || !tour?.on || e.metaKey || e.ctrlKey || e.shiftKey) return
  e.preventDefault(); tour.go(id(a))
})
scrollReveal()
