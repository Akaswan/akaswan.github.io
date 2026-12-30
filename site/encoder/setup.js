// The page's controls, for the page itself or for a copy of it inside the homepage (then entry says where its picture is)
import { createBoard } from './board.js?v=4'
export async function setup(root, entry) {
const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)]
// photo and render, one frame
const cmp = $('.compare'), range = $('.compare input')
const set = v => { v = Math.min(100, Math.max(0, v)); cmp.style.setProperty('--x', v + '%'); return v }
const at = e => { const r = cmp.getBoundingClientRect(); range.value = set((e.clientX - r.left) / r.width * 100) }
cmp.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); cmp.setPointerCapture(e.pointerId); at(e); range.focus({ preventScroll: true, focusVisible: false }) })
cmp.addEventListener('pointermove', e => { if (cmp.hasPointerCapture(e.pointerId)) at(e) })
range.addEventListener('input', () => set(+range.value)); set(+range.value)

// the live board
const canvas = $('#board'), card = $('#part'), views = $$('.views button')
const show = (name, info) => { card.hidden = !info; if (info) { $('#part-name').textContent = info[0]; $('#part-meta').textContent = info[1]; $('#part-role').textContent = info[2] } }
return createBoard(canvas, { onPick: show, entry }).then(b => {
  if (!entry) canvas.classList.add('ready')
  views.forEach((x, i) => x.addEventListener('click', () => { views.forEach(y => y.setAttribute('aria-pressed', y === x)); b.pick(null); b.view(i) }))
  $('#part-close').addEventListener('click', () => b.pick(null)); addEventListener('keydown', e => { if (e.key === 'Escape') b.pick(null) })
  return { ...b, show: on => canvas.classList.toggle('ready', on), reset() { b.pick(null); views[0].click() } }
})
}
