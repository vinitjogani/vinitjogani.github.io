// Coverage: a fan of photos. The one in the middle is the real photo; the ones waiting are halftone prints of theirs.
const $$ = (s, el) => [...el.querySelectorAll(s)]

// Black dots on yellow stock, sized by how dark the photo is there.
function print(img, w, h) {
  const cell = 7, cols = Math.ceil(w / cell), rows = Math.ceil(h / cell), k = Math.max(cols / img.naturalWidth, rows / img.naturalHeight)
  const small = new OffscreenCanvas(cols, rows).getContext('2d')
  small.imageSmoothingQuality = 'high'
  small.drawImage(img, (cols - img.naturalWidth * k) / 2, (rows - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k)
  const px = small.getImageData(0, 0, cols, rows).data, c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = w * 1.5; c.height = h * 1.5; g.scale(1.5, 1.5)
  g.fillStyle = '#ffcf6b'; g.fillRect(0, 0, w, h); g.fillStyle = '#0d0d0d'; g.beginPath()
  for (let i = 0; i < cols * rows; i++) {
    const lum = (px[i * 4] * .3 + px[i * 4 + 1] * .59 + px[i * 4 + 2] * .11) / 255
    const x = (i % cols + .5) * cell, y = (Math.floor(i / cols) + .5) * cell, r = Math.sqrt(1 - lum) * cell * .66
    g.moveTo(x + r, y); g.arc(x, y, r, 0, 7)
  }
  g.fill(); c.setAttribute('aria-hidden', 'true')
  return c
}

export function startFan(root, { calm }) {
  const fan = root.querySelector('.fan'), cards = $$('.card', fan), n = cards.length
  const title = root.querySelector('.caption h3'), place = root.querySelector('.caption p'), words = root.querySelector('.caption')
  const state = { pos: 0 }
  let at = 0, W = 0, drag = null, moved = 0

  const arrange = () => cards.forEach((c, i) => {
    let d = ((i - state.pos) % n + n) % n; if (d > n / 2) d -= n
    const a = Math.abs(d), s = Math.sign(d), near = Math.min(a, 1), far = Math.max(0, a - 1)
    c.style.transform = `translate(-50%,-50%) translate(${s * (near * W * .5 + far * W * .32)}px,${a * a * W * .022}px) rotate(${d * 5.5}deg) scale(${Math.max(.4, 1 - a * .13)})`
    c.style.zIndex = 100 - Math.round(a * 10)
    c.style.opacity = Math.min(1, Math.max(0, 3.5 - a) * 2)
    c.style.pointerEvents = a > 3 ? 'none' : ''
    if (c.print) c.print.style.opacity = Math.min(1, a * 1.6)
  })

  const lay = () => {
    const H = fan.clientHeight, room = fan.clientWidth
    if (!H) return
    const size = cards.map(c => { const m = c.querySelector('img'), r = Math.min(1.7, Math.max(.8, m.getAttribute('width') / m.getAttribute('height'))), k = Math.min(1, room * .84 / (H * r)); return [H * r * k, H * k] })
    W = Math.min(H * 1.25, room * .62)
    cards.forEach((c, i) => { c.style.width = size[i][0] + 'px'; c.style.height = size[i][1] + 'px' })
    arrange()
  }

  const say = () => {
    const c = cards[at]
    title.textContent = c.dataset.title; place.textContent = c.dataset.place
    cards.forEach((x, i) => { x.tabIndex = i === at ? 0 : -1; x.toggleAttribute('aria-current', i === at) })
  }
  const go = to => {
    const from = at
    at = ((Math.round(to) % n) + n) % n
    if (at !== from) { say(); if (!calm) gsap.fromTo(words, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: 'power3.out', overwrite: true }) }
    if (calm) { state.pos = to; return arrange() }
    gsap.to(state, { pos: Math.round(to), duration: .85, ease: 'back.out(1.7)', overwrite: true, onUpdate: arrange })
  }

  cards.forEach((c, i) => c.addEventListener('click', () => {
    if (moved > 6) return
    let d = ((i - at) % n + n) % n; if (d > n / 2) d -= n
    go(Math.round(state.pos) + (d || 1))
  }))
  const step = by => go(Math.round(state.pos) + by)
  $$('[data-step]', root).forEach(b => b.addEventListener('click', () => step(+b.dataset.step)))
  fan.addEventListener('pointerdown', e => { if (!e.button) { drag = { x: e.clientX, pos: state.pos }; moved = 0; gsap.killTweensOf(state) } })
  addEventListener('pointermove', e => {
    if (!drag) return
    moved = Math.abs(e.clientX - drag.x); state.pos = drag.pos - (e.clientX - drag.x) / (W * .55); arrange()
  })
  const drop = e => {
    if (!drag) return
    const by = state.pos - drag.pos, start = Math.round(drag.pos); drag = null
    if (moved > 6) go(Math.abs(by) < .5 && Math.abs(by) > .12 ? start + Math.sign(by) : Math.round(state.pos)); else go(start)
  }
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop)
  fan.addEventListener('dragstart', e => e.preventDefault())
  new ResizeObserver(lay).observe(fan)
  lay(); say()

  // Photos load and print shortly before the section is needed.
  const io = new IntersectionObserver(e => {
    if (!e.some(x => x.isIntersecting)) return
    io.disconnect()
    cards.forEach(async c => {
      const img = c.querySelector('img'); img.loading = 'eager'
      try { await img.decode(); c.print = print(img, Math.max(160, c.offsetWidth), Math.max(160, c.offsetHeight)); c.append(c.print); arrange() } catch (err) { console.warn('Showing a plain photo.', err) }
    })
  }, { rootMargin: '1200px' })
  io.observe(fan)
  return {
    step,
    // Riffle in from a few photos back.
    open() { if (!calm) gsap.fromTo(state, { pos: at - 3 }, { pos: at, duration: 1.3, ease: 'back.out(1.4)', overwrite: true, onUpdate: arrange }) },
  }
}
