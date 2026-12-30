// A schematic sheet grows from its place on the page to fill the window, zooms in where it's clicked, and shrinks back when closed.
const EASE = 'cubic-bezier(.16,1,.3,1)', still = matchMedia('(prefers-reduced-motion:reduce)')

export function sheets(buttons, box) {
  const pane = box.querySelector('.pane'), img = pane.querySelector('img'), close = box.querySelector('button')
  let thumb = null, closing = false
  // the transform that makes the picture, as laid out now, cover the rectangle r
  const cover = r => { const b = img.getBoundingClientRect(); return `translate(${r.left - b.left}px,${r.top - b.top}px) scale(${r.width / b.width},${r.height / b.height})` }
  const play = (el, frames, duration, fill = 'backwards') => el.animate(frames, { duration: still.matches ? 0 : duration, easing: EASE, fill })
  const roomy = () => img.naturalWidth * .65 > img.clientWidth * 1.15
  const cursor = () => { img.style.cursor = box.classList.contains('zoomed') ? 'zoom-out' : roomy() ? 'zoom-in' : 'default' }

  async function open(t) {
    if (box.open) return
    thumb = t; img.src = t.currentSrc || t.src; img.alt = t.alt; img.width = t.getAttribute('width'); img.height = t.getAttribute('height'); img.style.setProperty('--n', img.width); box.setAttribute('aria-label', t.alt)
    await img.decode().catch(() => {}); if (box.open || thumb !== t) return
    box.showModal(); cursor(); t.style.visibility = 'hidden'
    play(img, [{ transform: cover(t.getBoundingClientRect()) }, { transform: 'none' }], 500); play(box, [{ backgroundColor: 'transparent' }, {}], 300); play(close, [{ opacity: 0 }, {}], 300)
  }
  async function shut() {
    if (!box.open || closing) return
    closing = true; const from = img.getBoundingClientRect() // measured first, so closing halfway through opening doesn't jump
    img.getAnimations().forEach(a => a.cancel()); box.classList.remove('zoomed'); pane.scrollTo(0, 0)
    const all = [play(img, [{ transform: cover(from) }, { transform: cover(thumb.getBoundingClientRect()) }], 320, 'both'), play(box, [{}, { backgroundColor: 'transparent' }], 320, 'both'), play(close, [{}, { opacity: 0 }], 320, 'both')]
    await Promise.allSettled(all.map(a => a.finished)); thumb.style.visibility = ''; box.close(); all.forEach(a => a.cancel()); closing = false
  }
  function zoom(e) {
    if (closing || !(box.classList.contains('zoomed') || roomy())) return
    const from = img.getBoundingClientRect(), u = (e.clientX - from.left) / from.width, v = (e.clientY - from.top) / from.height
    img.getAnimations().forEach(a => a.cancel()); box.classList.toggle('zoomed')
    const b = img.getBoundingClientRect(); pane.scrollBy({ left: b.left + u * b.width - e.clientX, top: b.top + v * b.height - e.clientY, behavior: 'instant' }) // the clicked spot stays under the pointer
    cursor(); play(img, [{ transform: cover(from) }, { transform: 'none' }], 400)
  }
  img.addEventListener('click', zoom); close.addEventListener('click', shut)
  pane.addEventListener('click', e => { if (e.target === pane) shut() })
  box.addEventListener('cancel', e => { e.preventDefault(); shut() })
  box.addEventListener('close', () => { box.classList.remove('zoomed'); if (thumb) thumb.style.visibility = '' })
  // the page behind stays put; a zoomed sheet still scrolls
  for (const type of ['wheel', 'touchmove']) box.addEventListener(type, e => { if (!box.classList.contains('zoomed') && !(e.touches?.length > 1)) e.preventDefault() }, { passive: false })
  for (const b of buttons) b.addEventListener('click', () => open(b.querySelector('img')))
  return () => { if (box.open) box.close() }
}
