// The page's controls, for the page itself or for a copy of it inside the homepage (then entry says where its picture is)
import { createCard } from './card.js?v=4'
export async function setup(root, entry) {
const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)]
// photo and render, one frame
const cmp = $('.compare'), range = $('.compare input')
const set = v => { v = Math.min(100, Math.max(0, v)); cmp.style.setProperty('--x', v + '%'); return v }
const at = e => { const r = cmp.getBoundingClientRect(); range.value = set((e.clientX - r.left) / r.width * 100) }
cmp.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); cmp.setPointerCapture(e.pointerId); at(e); range.focus({ preventScroll: true, focusVisible: false }) })
cmp.addEventListener('pointermove', e => { if (cmp.hasPointerCapture(e.pointerId)) at(e) })
range.addEventListener('input', () => set(+range.value)); set(+range.value)

// the schematic at full size
const dlg = $('#big'), pan = $('.pan'), fitBtn = $('#bz')
const fit = f => { dlg.classList.toggle('fit', f); fitBtn.textContent = f ? 'Full size' : 'Fit to screen' }
$('.sheet').addEventListener('click', () => { fit(false); dlg.showModal(); document.documentElement.style.overflow = 'hidden'; pan.scrollTo(0, 0) })
fitBtn.addEventListener('click', () => fit(!dlg.classList.contains('fit'))); $('#bx').addEventListener('click', () => dlg.close()); dlg.addEventListener('close', () => { document.documentElement.style.overflow = '' })
let grab; pan.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { grab = [e.clientX + pan.scrollLeft, e.clientY + pan.scrollTop]; pan.setPointerCapture(e.pointerId); e.preventDefault(); pan.focus() } })
pan.addEventListener('pointermove', e => { if (grab) pan.scrollTo(grab[0] - e.clientX, grab[1] - e.clientY) }); for (const n of ['pointerup', 'pointercancel']) pan.addEventListener(n, () => { grab = null })

// the live card
const canvas = $('#card'), views = $$('.views button'), hint = $('#hint'), part = $('#part')
const show = x => { hint.hidden = !!x; part.hidden = !x; if (x) { $('#part-name').textContent = x[0]; $('#part-meta').textContent = x[1]; $('#part-role').textContent = x[2] } }
return createCard(canvas, { onPick: show, entry }).then(c => {
  if (!entry) canvas.classList.add('ready')
  views.forEach((x, i) => x.addEventListener('click', () => { views.forEach(y => y.setAttribute('aria-pressed', y === x)); c.pick(null); c.view(i) }))
  $('#part-close').addEventListener('click', () => c.pick(null)); addEventListener('keydown', e => { if (e.key === 'Escape') c.pick(null) })
  return { ...c, show: on => canvas.classList.toggle('ready', on), reset() { c.pick(null); views[0].click() } }
})
}
