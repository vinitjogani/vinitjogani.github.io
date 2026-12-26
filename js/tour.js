// The tour: one scroll, one room. The camera flies out of the room you are in and into the next,
// and that room's colour becomes the page. Used when the screen fits whole slides; otherwise the page just scrolls.
export const fits = matchMedia('(min-width: 1080px) and (min-height: 680px) and (min-aspect-ratio: 1/1)')

export function startTour({ slides, house, onEnter, onLeave, onSettle }) {
  const root = document.documentElement, ids = slides.map(s => s.id)
  let at = 0, busy = false, on = false, last = 0, power = 0, first = true

  const show = i => {
    slides.forEach((s, j) => { s.classList.toggle('here', j === i); s.style.opacity = '' })
    house.trip = { from: ids[i], to: ids[i], t: 0 }; at = i; onSettle(ids[i])
  }

  const go = (i, { push = true } = {}) => {
    if (!on || busy || i === at || i < 0 || i >= slides.length) return
    busy = true
    const from = slides[at], to = slides[i], trip = house.trip = { from: ids[at], to: ids[i], t: 0 }
    onLeave(ids[at], ids[i])
    if (push) try { history.pushState(null, '', i ? '#' + ids[i] : location.pathname + location.search) } catch { /* not allowed inside some embeds */ }
    const long = at === 0 || i === 0 ? 1.45 : 1.6
    gsap.timeline({ onComplete() { show(i); busy = false } })
      .to(from, { opacity: 0, duration: .3, ease: 'power1.in' }, 0)
      .to(trip, { t: 1, duration: long, ease: 'power2.inOut' }, .08)
      .add(() => { to.classList.add('here'); gsap.set(to, { opacity: 0 }); onEnter(ids[i]) }, long - .28)
      .to(to, { opacity: 1, duration: .36, ease: 'power1.out' }, long - .27)
  }
  const index = hash => Math.max(0, ids.indexOf(hash.slice(1)))

  const set = () => {
    const want = fits.matches
    if (want === on) return
    const linked = first && location.hash; first = false
    const i = want ? (!linked && scrollY > innerHeight / 2 ? slides.findIndex(s => s.getBoundingClientRect().bottom > innerHeight / 2) : index(location.hash)) : at
    on = want; root.classList.toggle('tour', on)
    if (on) { scrollTo(0, 0); show(Math.max(0, i)); if (i) onEnter(ids[i]) } else { slides.forEach(s => { s.style.opacity = '' }); house.trip = { from: 'top', to: 'top', t: 0 }; slides[i].scrollIntoView({ behavior: 'instant' }) }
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
