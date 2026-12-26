// The tour: one scroll, one slide. A dot grows out of the slide you are on until its colour fills the screen,
// then the next slide appears. Used when the screen fits whole slides; otherwise the page just scrolls.
export const fits = matchMedia('(min-width: 1080px) and (min-height: 680px) and (min-aspect-ratio: 1/1)')

// Coloured slides fill with their colour. White ones have a place where the dot lives.
const LOOK = {
  top: { color: '#f5a623', home: '.ring' }, projects: { color: '#3d3dff' }, story: { color: '#e8392a', home: '#now' },
  coverage: { color: '#f5a623' }, follow: { color: '#34a853' },
}

export function startTour({ slides, dot, onEnter, onLeave, onSettle }) {
  const root = document.documentElement, ids = slides.map(s => s.id)
  let at = 0, busy = false, on = false, last = 0, power = 0, first = true

  const show = i => { slides.forEach((s, j) => s.classList.toggle('here', j === i)); at = i; onSettle(ids[i]) }

  // Where the dot rests on a slide, as a circle.
  const rest = id => {
    const el = document.querySelector(LOOK[id].home), b = el.getBoundingClientRect()
    if (id !== 'story') return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: el.clientWidth / 2 }
    const d = getComputedStyle(el, '::before')
    return { x: b.left + 1 + parseFloat(d.left) + 5.5, y: b.top + parseFloat(d.top) + 5.5, r: 5.5 }
  }
  const reach = (x, y) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 2

  const go = (i, { push = true } = {}) => {
    if (!on || busy || i === at || i < 0 || i >= slides.length) return
    busy = true
    const a = ids[at], b = ids[i], A = LOOK[a], B = LOOK[b], down = i > at
    if (push) try { history.pushState(null, '', i ? '#' + b : location.pathname + location.search) } catch { /* not allowed inside some embeds */ }
    const c = { x: innerWidth / 2, y: down ? innerHeight : 0, r: 0 }
    const draw = () => { dot.style.clipPath = `circle(${c.r}px at ${c.x}px ${c.y}px)` }
    const tl = gsap.timeline({ onComplete() { gsap.set(dot, { visibility: 'hidden', opacity: 1 }); busy = false; onSettle(b) } })
    const wait = onLeave(a, b) || 0
    if (A.home || !B.home) {
      // Grow: out of its resting place, or up from the edge you are heading for.
      tl.add(() => { if (A.home) Object.assign(c, rest(a)); draw(); gsap.set(dot, { visibility: 'visible', opacity: 1, backgroundColor: A.home ? A.color : B.color }) }, wait)
        .to(dot, { backgroundColor: B.color, duration: .45, ease: 'none' }, wait + .01)
        .to(c, { r: () => reach(c.x, c.y), duration: .75, ease: 'power3.in', onUpdate: draw }, wait + .01)
    } else {
      // Already a full colour: let the content sink into it.
      tl.add(() => { c.r = 9999; draw(); gsap.set(dot, { visibility: 'visible', opacity: 0, backgroundColor: A.color }) }).to(dot, { opacity: 1, duration: .22 }, .01)
    }
    tl.add(() => { show(i); onEnter(b) })
    if (B.home) tl.add(() => { Object.assign(c, rest(b)); c.end = c.r; c.r = reach(c.x, c.y); draw()
      gsap.to(c, { r: c.end, duration: .95, ease: 'expo.inOut', onUpdate: draw }); gsap.to(dot, { backgroundColor: B.color, duration: .7 }) }).to({}, { duration: 1 })
    else tl.to(dot, { opacity: 0, duration: .25 })
  }
  const index = hash => Math.max(0, ids.indexOf(hash.slice(1)))

  const set = () => {
    const want = fits.matches
    if (want === on) return
    const linked = first && location.hash; first = false
    const i = want ? (!linked && scrollY > innerHeight / 2 ? slides.findIndex(s => s.getBoundingClientRect().bottom > innerHeight / 2) : index(location.hash)) : at
    on = want; root.classList.toggle('tour', on)
    if (on) { scrollTo(0, 0); show(Math.max(0, i)); if (i) onEnter(ids[i]) } else { slides[i].scrollIntoView({ behavior: 'instant' }) }
  }

  addEventListener('wheel', e => {
    if (!on || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault()
    // A trackpad keeps coasting after the fingers lift. Only a fresh push counts.
    const now = e.timeStamp, d = Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1), fresh = now - last > 140 || d > power * 1.6 + 8
    last = now; power = d
    if (fresh && !busy && d > 3) go(at + Math.sign(e.deltaY))
  }, { passive: false })
  let y0 = null, x0 = 0
  addEventListener('touchstart', e => { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX }, { passive: true })
  addEventListener('touchend', e => {
    const dy = y0 - e.changedTouches[0].clientY, dx = x0 - e.changedTouches[0].clientX
    if (on && Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx)) go(at + Math.sign(dy))
  }, { passive: true })
  addEventListener('keydown', e => {
    if (!on || e.altKey || e.ctrlKey || e.metaKey) return
    const by = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key] || (e.key === ' ' && !e.target.closest('button,a') ? (e.shiftKey ? -1 : 1) : 0)
    if (by) { e.preventDefault(); go(at + by) }
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); go(e.key === 'Home' ? 0 : slides.length - 1) }
  })
  // Tabbing into another slide takes you there.
  addEventListener('focusin', e => { const i = slides.findIndex(s => s.contains(e.target)); if (i >= 0) go(i) })
  addEventListener('popstate', () => go(index(location.hash), { push: false }))
  fits.addEventListener('change', set); set()
  return { go: id => go(ids.indexOf(id)), get on() { return on }, get busy() { return busy }, get at() { return ids[at] } }
}
