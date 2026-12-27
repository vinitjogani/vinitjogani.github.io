// The projects reel: a quilt that drifts left forever, stops under the pointer, and can be dragged.
const $$ = (s, el) => [...el.querySelectorAll(s)]

export function startReel(reel, quilt, { calm }) {
  const tiles = $$('.tile', quilt)
  let list = tiles, period = 0, pos = 0, push = 0, over = false, focus = false, drag = null, moved = 0, rest = 0

  // Lay the current tiles out, repeating them until the loop has no visible seam.
  const lay = () => {
    $$('[data-copy]', quilt).forEach(c => c.remove())
    const rows = +getComputedStyle(quilt).getPropertyValue('--rows') || 1, w = list[0].offsetWidth
    const cols = Math.ceil(list.length / rows)
    const loop = !calm && cols * w > reel.clientWidth
    reel.classList.toggle('moving', loop)
    reel.style.overflowX = calm ? 'auto' : ''
    period = 0
    // A still quilt with an empty last cell gives it to the last tile.
    tiles.forEach(t => { t.style.gridRow = !loop && list.length % rows && t === list.at(-1) ? '1 / -1' : '' })
    if (loop) {
      let sets = 1; while ((list.length * sets) % rows) sets++
      period = list.length * sets / rows * w
      const need = Math.ceil((period + reel.clientWidth) / w + 1) * rows
      for (let i = list.length; i < need; i++) {
        const c = list[i % list.length].cloneNode(true)
        c.dataset.copy = ''; c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; c.classList.remove('hide')
        c.removeAttribute('data-cat'); $$('img', c).forEach(m => { m.loading = 'eager' })
        quilt.append(c)
      }
    } else { pos = push = 0; quilt.style.transform = '' }
  }

  // Off screen, or behind another slide of the tour, it stands still and costs nothing.
  let near = true
  new IntersectionObserver(es => { near = es.at(-1).isIntersecting }).observe(reel)
  const slide = reel.closest('.slide'), tour = document.documentElement.classList
  gsap.ticker.add((_, ms) => {
    if (!period || document.hidden || !near || (tour.contains('tour') && !slide.classList.contains('here'))) return
    const dt = Math.min(ms, 50) / 1000
    if (!drag) {
      rest = Math.max(0, rest - dt)
      if (!over && !focus && !rest) pos += 46 * dt
      pos += push * dt; push *= Math.exp(-dt * 4)
    }
    const x = ((pos % period) + period) % period
    quilt.style.transform = `translate3d(${-x}px,0,0)`
  })

  reel.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') over = true })
  reel.addEventListener('pointerleave', () => { over = false })
  reel.addEventListener('pointerdown', e => { if (period && !e.button) { drag = { x: e.clientX, t: e.timeStamp }; moved = 0; push = 0 } })
  addEventListener('pointermove', e => {
    if (!drag) return
    const dx = e.clientX - drag.x, dt = Math.max(1, e.timeStamp - drag.t)
    pos -= dx; moved += Math.abs(dx); push = push * .6 - dx / dt * 1000 * .4
    drag = { x: e.clientX, t: e.timeStamp }
  })
  const drop = e => { if (!drag) return; if (e.timeStamp - drag.t > 80) push = 0; drag = null; rest = 1.5 }
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop)
  reel.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); moved = 0 } }, true)
  reel.addEventListener('dragstart', e => e.preventDefault())
  reel.addEventListener('wheel', e => { if (period && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); pos += e.deltaX; rest = 1 } }, { passive: false })
  // Tabbing through the tiles holds the reel still and brings each one into view.
  reel.addEventListener('focusin', e => {
    const t = e.target.closest('.tile')
    if (!t?.matches(':focus-visible')) return
    focus = true; reel.scrollLeft = 0; push = 0
    if (period) pos = Math.max(0, t.offsetLeft - (reel.clientWidth - t.offsetWidth) / 2)
  })
  reel.addEventListener('focusout', () => { focus = false })
  let width = innerWidth, height = innerHeight
  addEventListener('resize', () => { if (width !== innerWidth || Math.abs(height - innerHeight) > 120) { width = innerWidth; height = innerHeight; lay() } })
  lay()

  return {
    turn(by) {
      const w = tiles.find(t => t.offsetWidth).offsetWidth
      if (calm) return reel.scrollBy({ left: by * w })
      if (!period) return
      const s = { p: 0 }; let last = 0; rest = 3
      gsap.to(s, { p: by * w, duration: .6, ease: 'power3.out', onUpdate() { pos += s.p - last; last = s.p } })
    },
    filter(f) {
      list = tiles.filter(t => { const on = f === 'All' || t.dataset.cat.split(',').includes(f); t.classList.toggle('hide', !on); return on })
      pos = push = 0; reel.scrollLeft = 0; lay()
      if (!calm) gsap.fromTo($$('.tile:not(.hide) > img', quilt).slice(0, 12), { scale: 0 }, { scale: 1, duration: .5, stagger: .03, ease: 'back.out(2)', clearProps: 'all', overwrite: true })
    },
  }
}
