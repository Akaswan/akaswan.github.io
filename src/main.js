import { lightbox } from './lightbox.js'
import { expandable } from './expand.js'
import { rail } from './rail.js'
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]

// --- Encoder board
const canvas = $('#board'), card = $('#part')
const chapters = $$('.chapter')
let board
function progress() {
  const mid = innerHeight / 2, c = chapters.map(e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 })
  if (mid <= c[0]) return 0
  for (let i = 0; i < c.length - 1; i++) if (mid < c[i + 1]) return i + (mid - c[i]) / (c[i + 1] - c[i])
  return c.length - 1
}
// On phones the card sits above the part buttons while they are on screen, so the next part stays one tap away.
const phone = matchMedia('(max-width:820px) and (not ((max-height:500px) and (orientation:landscape)))'), picks = $('.picks')
const place = () => {
  if (card.hidden) return
  const r = picks.getBoundingClientRect(), clear = phone.matches && r.height && r.top > card.offsetHeight + 24 && r.top < innerHeight - 12
  clear ? card.style.setProperty('--lift', innerHeight - r.top + 12 + 'px') : card.style.removeProperty('--lift')
}
const show = (name, info) => {
  card.hidden = !info
  if (info) { $('#part-name').textContent = info[0]; $('#part-meta').textContent = info[1]; $('#part-role').textContent = info[2]; place() }
  $$('.picks button').forEach(b => b.setAttribute('aria-pressed', b.dataset.part === name))
}
import('./board.js').then(m => m.createBoard(canvas, { onPick: show, photo: $('.built') })).then(b => {
  board = b; canvas.classList.add('ready'); b.progress(progress())
  let step = Math.round(progress())
  addEventListener('scroll', () => { const p = progress(); b.progress(p); place(); if (Math.round(p) !== step) { step = Math.round(p); b.pick(null) } if ($('#encoder-stage').getBoundingClientRect().bottom < innerHeight * .6) b.pick(null) }, { passive: true })
}).catch(e => { console.warn('3D board unavailable:', e); canvas.hidden = true; $('.stage').classList.add('flat'); $('.built').hidden = false; $$('.picks,.hero .hint').forEach(x => x.hidden = true) })
$$('.picks button').forEach(b => b.addEventListener('click', () => board?.pick(b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.part)))
$('#part-close').addEventListener('click', () => board?.pick(null))
addEventListener('keydown', e => { if (e.key === 'Escape') board?.pick(null) })

import('./mesh.js').then(m => m.meshMap()).catch(e => { console.warn('Map unavailable:', e); $$('.map-bar,.map,.map-foot,.mesh details').forEach(x => x.hidden = true) })

// --- Scrollbar
rail([['#top', 'Encoder'], ['#macropad', 'Macropad'], ['#scholr', 'Scholr'], ['#mesh', 'Mesh'], ['#more', 'More'], ['#contact', 'Contact']])

// --- Pictures open in place
lightbox($$('.built,.sheets img:not(.closeup),.app img,.mesh-more img,.jobs img'))

// --- Scholr loads only when it is close, and only where there is room to use it
const app = $('#scholr-app')
expandable($('.app'), app, $('.full'))
if (matchMedia('(min-width:821px)').matches) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { app.src = app.dataset.src; o.disconnect() } }, { rootMargin: '600px' }).observe(app)
