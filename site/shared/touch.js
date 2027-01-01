// What the pages do differently on phones and tablets
export const small = matchMedia('screen and (max-width:1079px)') // the stacked layout; the same width as in the page styles
export const touch = matchMedia('(pointer:coarse)').matches
// "Click" and "double-click" in the page's own words, for a finger
export const words = s => touch ? s.replace('Double-click', 'Double-tap').replace('Click', 'Tap').replace('Point at', 'Tap') : s
// Calls back on two quick taps: browsers don't reliably send dblclick for touch
export function doubleTap(el, done) {
  let at = 0, x = 0, y = 0, start = null
  el.addEventListener('pointerdown', e => { start = e.pointerType === 'touch' ? [e.clientX, e.clientY] : null })
  el.addEventListener('pointerup', e => {
    if (!start) return
    if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) { at = 0; return }
    if (e.timeStamp - at < 350 && Math.hypot(e.clientX - x, e.clientY - y) < 30) { at = 0; done() } else { at = e.timeStamp; x = e.clientX; y = e.clientY }
  })
}
