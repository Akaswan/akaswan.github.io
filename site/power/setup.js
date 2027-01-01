// The page's controls, for the page itself or for a copy of it inside the homepage (then entry says where its picture is)
import { words } from '/shared/touch.js?v=41'
import { createCard } from './card.js?v=41'
import { sheets } from '/macropad/sheets.js?v=41'
export async function setup(root, entry, landed) { // landed: it starts in its place on the page
const $ = s => root.querySelector(s)
// photo and render, one frame
const cmp = $('.compare'), range = $('.compare input')
const set = v => { v = Math.min(100, Math.max(0, v)); cmp.style.setProperty('--x', v + '%'); return v }
const at = e => { const r = cmp.getBoundingClientRect(); range.value = set((e.clientX - r.left) / r.width * 100) }
cmp.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); cmp.setPointerCapture(e.pointerId); at(e); range.focus({ preventScroll: true, focusVisible: false }) })
cmp.addEventListener('pointermove', e => { if (cmp.hasPointerCapture(e.pointerId)) at(e) })
range.addEventListener('input', () => set(+range.value)); set(+range.value)

const closeSheet = sheets([$('.sheet')], $('#big'))

// the live card
const canvas = $('#card'), card = $('#part'), tip = $('#turn'), hint = $('#turn b'), say = $('#turn span'); say.textContent = words(say.textContent)
const show = x => { card.hidden = !x; if (x) { $('#part-name').textContent = x[0]; $('#part-meta').textContent = x[1]; $('#part-role').textContent = x[2] } }
const turned = on => { tip.classList.toggle('done', on); hint.textContent = on ? words('Double-click to put it back') : 'Drag to turn it' }
return createCard(canvas, { onPick: show, onTurn: turned, entry, landed }).then(c => {
  if (!entry || landed) canvas.classList.add('ready')
  $('#part-close').addEventListener('click', () => c.pick(null)); addEventListener('keydown', e => { if (e.key === 'Escape') c.pick(null) })
  return { ...c, show: on => canvas.classList.toggle('ready', on), reset() { closeSheet(); c.pick(null); c.home(); turned(false) } }
})
}
