// The coverage press: p5 prints each photo as halftone dots that swell into the picture.
const loadScript = src => new Promise((ok, no) => {
  const s = document.createElement('script')
  s.src = src; s.onload = ok; s.onerror = no
  document.head.append(s)
})

export async function startPress(host, images, field) {
  await loadScript('/vendor/p5.min.js')
  await Promise.all(images.map(i => { i.loading = 'eager'; return i.decode() }))
  const state = { from: 0, to: 0, t: 1, side: 1 }
  const mouse = { x: 0, y: 0, on: false, w: 0 }
  let sheets = [], cols, rows, cell, sketch, tween

  // Lay a photo out on the stage, plus one averaged colour per dot.
  const sheet = (img, w, h, ratio) => {
    const k = Math.min(w / img.naturalWidth, h / img.naturalHeight)
    const iw = img.naturalWidth * k, ih = img.naturalHeight * k
    const corner = getComputedStyle(host.querySelector('img')).objectPosition.startsWith('100')
    const x = corner ? w - iw : (w - iw) / 2, y = corner ? h - ih : (h - ih) / 2
    const make = (cw, ch, s) => {
      const c = document.createElement('canvas'); c.width = cw; c.height = ch
      const g = c.getContext('2d'); g.scale(...s); g.imageSmoothingQuality = 'high'
      g.drawImage(img, x, y, iw, ih)
      return [c, g]
    }
    const [full] = make(w * ratio, h * ratio, [ratio, ratio])
    const [, g] = make(cols, rows, [1 / cell, 1 / cell])
    return { full, dots: g.getImageData(0, 0, cols, rows).data }
  }

  new p5(p => {
    sketch = p
    const lay = () => {
      const w = host.clientWidth, h = host.clientHeight
      cell = w < 600 ? 7 : 10; cols = Math.ceil(w / cell); rows = Math.ceil(h / cell)
      sheets = images.map(i => sheet(i, w, h, p.pixelDensity()))
    }
    p.setup = () => {
      p.pixelDensity(Math.min(devicePixelRatio, 2))
      p.createCanvas(host.clientWidth, host.clientHeight).elt.setAttribute('aria-hidden', 'true')
      p.noStroke(); lay(); p.noLoop()
      host.classList.add('inked')
    }
    p.windowResized = () => { p.resizeCanvas(host.clientWidth, host.clientHeight); lay(); p.redraw() }
    p.draw = () => {
      mouse.w += ((mouse.on ? 1 : 0) - mouse.w) * .16
      const g = p.drawingContext, A = sheets[state.from], B = sheets[state.to], R = 130
      const still = state.t >= 1
      p.clear()
      if (still) g.drawImage(B.full, 0, 0, p.width, p.height)
      const whole = (s, x, y) => g.drawImage(s.full, x * p.pixelDensity(), y * p.pixelDensity(), cell * p.pixelDensity(), cell * p.pixelDensity(), x, y, cell, cell)

      const lens = still && mouse.w > .01
      if (!still || lens) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * cell, y = r * cell, i = (r * cols + c) * 4
        if (still) {
          const d = Math.hypot(x - mouse.x, y - mouse.y) / R
          if (d >= 1 || !B.dots[i + 3]) continue
          // Under the pointer the photo goes back to black ink on yellow stock.
          const k = Math.min(1, (1 - d) * 2.4) * mouse.w, D = B.dots
          const lum = (D[i] * .3 + D[i + 1] * .59 + D[i + 2] * .11) / 255
          const size = cell * (1.5 * (1 - k) + Math.sqrt(1 - lum) * 1.25 * k)
          p.fill(field); p.rect(x, y, cell, cell)
          p.fill(D[i] * (1 - k) + 13 * k, D[i + 1] * (1 - k) + 13 * k, D[i + 2] * (1 - k) + 13 * k)
          p.circle(x + cell / 2, y + cell / 2, Math.min(size, cell * 1.42))
          continue
        }
        const across = state.side > 0 ? 1 - c / cols : c / cols
        const wave = across * .8 + .2 * Math.sin(r / rows * Math.PI)
        const u = Math.min(1, Math.max(0, state.t * 1.75 - wave * .75))
        if (u <= 0) { whole(A, x, y); continue }
        if (u >= 1) { whole(B, x, y); continue }
        const D = (u < .5 ? A : B).dots
        if (!D[i + 3]) continue
        p.fill(D[i], D[i + 1], D[i + 2])
        p.circle(x + cell / 2, y + cell / 2, cell * 1.42 * Math.abs(1 - 2 * u))
      }
      if (still && Math.abs((mouse.on ? 1 : 0) - mouse.w) < .01 && !mouse.on) p.noLoop()
    }
  }, host)

  host.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return
    const b = host.getBoundingClientRect()
    Object.assign(mouse, { x: e.clientX - b.left, y: e.clientY - b.top, on: true }); sketch.loop()
  })
  host.addEventListener('pointerleave', () => { mouse.on = false })

  return (to, side) => {
    tween?.kill()
    Object.assign(state, { from: state.to, to, side, t: 0 })
    sketch.loop()
    tween = gsap.to(state, { t: 1, duration: 1.15, ease: 'power1.inOut' })
  }
}
