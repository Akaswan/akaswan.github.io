// Replaces the page scrollbar with a strip of circuit board: a copper trace with a pad for each section.
// Mouse only. Touch devices keep their own scrollbar, and screen readers and keyboards already have the page and the nav.
export function rail(stops) {
  const root = document.documentElement, use = matchMedia('(min-width:821px) and (hover:hover) and (pointer:fine) and (forced-colors:none)')
  const el = document.createElement('div'); el.className = 'rail'; el.setAttribute('aria-hidden', 'true')
  el.innerHTML = `${stops.map(() => '<i></i>').join('')}<b></b><span></span>`
  document.body.append(el)
  const pads = [...el.querySelectorAll('i')], thumb = el.querySelector('b'), label = el.querySelector('span')
  let H = 1, max = 1, size = 40, tops = [], drag = null

  const y = scroll => scroll / max * (H - size) // Top of the thumb at a scroll position
  const sectionAt = scroll => Math.max(0, tops.findLastIndex(t => scroll >= t - 2))
  function paint() {
    thumb.style.transform = `translateY(${y(Math.min(max, Math.max(0, scrollY)))}px)`
    const now = sectionAt(scrollY + innerHeight * .4); pads.forEach((p, i) => p.classList.toggle('on', i === now))
  }
  function measure() {
    root.classList.toggle('railed', use.matches); if (!use.matches) return
    H = innerHeight; max = Math.max(1, root.scrollHeight - H); size = Math.max(40, H * H / root.scrollHeight)
    tops = stops.map(([sel]) => Math.min(max, Math.max(0, document.querySelector(sel).getBoundingClientRect().top + scrollY)))
    thumb.style.height = size + 'px'; pads.forEach((p, i) => { p.style.top = y(tops[i]) + size / 2 + 'px' })
    paint()
  }
  const nearest = py => pads.findIndex((p, i) => Math.abs(y(tops[i]) + size / 2 - py) < 10)
  const go = top => scrollTo({ top, behavior: 'instant' })
  function name(py) {
    const pad = drag ? -1 : nearest(py), i = pad >= 0 ? pad : sectionAt(drag ? scrollY + innerHeight * .4 : (py - size / 2) / (H - size) * max)
    label.textContent = stops[i][1]; label.style.top = Math.min(H - 20, Math.max(20, py)) + 'px'
  }
  el.addEventListener('pointerdown', e => {
    if (e.button) return
    e.preventDefault()
    const at = y(scrollY), onThumb = e.clientY >= at && e.clientY <= at + size, pad = nearest(e.clientY)
    if (!onThumb && pad >= 0) return scrollTo({ top: tops[pad] }) // Smooth, unless reduced motion is on
    drag = { grip: onThumb ? e.clientY - at : size / 2 }; el.setPointerCapture(e.pointerId); el.classList.add('dragging')
    if (!onThumb) go((e.clientY - drag.grip) / (H - size) * max)
    name(e.clientY)
  })
  el.addEventListener('pointermove', e => { if (drag) go((e.clientY - drag.grip) / (H - size) * max); name(e.clientY) })
  const end = () => { drag = null; el.classList.remove('dragging') }
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end)
  addEventListener('scroll', paint, { passive: true }); addEventListener('resize', measure); use.addEventListener('change', measure)
  new ResizeObserver(measure).observe(document.body)
  measure()
}
