// Pictures grow from their place on the page into a full-window view, and shrink back when closed.
const EASE = 'cubic-bezier(.16,1,.3,1)'
const still = matchMedia('(prefers-reduced-motion:reduce)')

export function lightbox(thumbs) {
  const box = document.createElement('dialog'); box.className = 'lightbox'
  box.innerHTML = '<div class="lightbox-scroll"><img alt=""></div><button type="button" aria-label="Close picture"><svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg></button>'
  document.body.append(box)
  const pane = box.firstChild, img = pane.firstChild, close = box.lastChild
  let thumb = null, closing = false

  // Transform that makes the picture, as laid out now, cover the rectangle r.
  const cover = r => { const b = img.getBoundingClientRect(); return `translate(${r.left - b.left}px,${r.top - b.top}px) scale(${r.width / b.width},${r.height / b.height})` }
  // Some thumbnails show only part of their picture: clip the rest away, so the picture opens out of its frame.
  const RADIUS = 'round 6px'
  const clip = t => {
    const f = t.closest('.crop')?.getBoundingClientRect(), r = t.getBoundingClientRect(); if (!f) return `inset(0% 0% 0% 0% ${RADIUS})`
    const pct = (v, of) => Math.max(0, v / of * 100) + '%'
    return `inset(${pct(f.top - r.top, r.height)} ${pct(r.right - f.right, r.width)} ${pct(r.bottom - f.bottom, r.height)} ${pct(f.left - r.left, r.width)} ${RADIUS})`
  }
  const OPEN = `inset(0% 0% 0% 0% ${RADIUS})`
  const play = (el, frames, duration) => el.animate(frames, { duration: still.matches ? 0 : duration, easing: EASE, fill: 'backwards' })
  const roomy = () => img.naturalWidth > img.clientWidth * 1.15
  const cursor = () => { img.style.cursor = box.classList.contains('zoomed') ? 'zoom-out' : roomy() ? 'zoom-in' : 'default' }

  async function open(t) {
    if (box.open) return
    thumb = t; img.src = t.currentSrc || t.src; img.alt = t.alt; box.setAttribute('aria-label', t.alt)
    img.width = t.getAttribute('width'); img.height = t.getAttribute('height')
    await img.decode().catch(() => {})
    if (box.open || thumb !== t) return
    box.showModal(); cursor()
    play(img, [{ transform: cover(t.getBoundingClientRect()), clipPath: clip(t) }, { transform: 'none', clipPath: OPEN }], 500)
    play(box, [{ backgroundColor: 'transparent' }, {}], 300); play(close, [{ opacity: 0 }, {}], 300)
    t.style.visibility = 'hidden'
  }
  async function shut() {
    if (!box.open || closing) return
    closing = true
    const from = img.getBoundingClientRect() // Before cancelling, so closing halfway through opening doesn't jump
    img.getAnimations().forEach(a => a.cancel()); box.classList.remove('zoomed'); pane.scrollTo(0, 0)
    const ms = still.matches ? 0 : 320, end = { duration: ms, easing: EASE, fill: 'forwards' }
    const all = [img.animate([{ transform: cover(from), clipPath: OPEN }, { transform: cover(thumb.getBoundingClientRect()), clipPath: clip(thumb) }], end), box.animate([{}, { backgroundColor: 'transparent' }], end), close.animate([{}, { opacity: 0 }], end)]
    await Promise.allSettled(all.map(a => a.finished))
    thumb.style.visibility = ''; box.close(); all.forEach(a => a.cancel()); closing = false
  }
  function zoom(e) {
    if (closing || !(box.classList.contains('zoomed') || roomy())) return
    const from = img.getBoundingClientRect(), u = (e.clientX - from.left) / from.width, v = (e.clientY - from.top) / from.height
    img.getAnimations().forEach(a => a.cancel()); box.classList.toggle('zoomed')
    // Keep the clicked spot under the pointer.
    const b = img.getBoundingClientRect(); pane.scrollBy({ left: b.left + u * b.width - e.clientX, top: b.top + v * b.height - e.clientY, behavior: 'instant' })
    cursor(); play(img, [{ transform: cover(from) }, { transform: 'none' }], 400)
  }

  img.addEventListener('click', zoom)
  pane.addEventListener('click', e => { if (e.target === pane) shut() })
  close.addEventListener('click', shut)
  box.addEventListener('cancel', e => { e.preventDefault(); shut() })
  box.addEventListener('close', () => { if (thumb) thumb.style.visibility = '' }) // The browser can force a close
  // The page behind stays put; a zoomed picture still scrolls.
  for (const type of ['wheel', 'touchmove']) box.addEventListener(type, e => { if (!box.classList.contains('zoomed') && !(e.touches?.length > 1)) e.preventDefault() }, { passive: false })

  for (const t of thumbs) {
    const link = t.closest('a')
    if (link) { link.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); open(t) }); continue }
    t.tabIndex = 0; t.setAttribute('role', 'button'); t.setAttribute('aria-label', `Enlarge picture: ${t.alt}`); t.style.cursor = 'zoom-in'
    t.addEventListener('click', () => open(t))
    t.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(t) } })
  }
}
