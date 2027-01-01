// Runs a project page opened on its own. Once it works, the homepage is put behind it, so that leaving can play the transition.
import { small } from '/shared/touch.js?v=41'
import { able, plain, text, within, scope, dress, entryFrom } from './shared.js?v=41'
const $ = (s, r = document) => r.querySelector(s), key = $('script[data-page]').dataset.page, here = location.pathname
let box, entry
if (able) {
  const all = document.createElement('div'); all.id = 'details'; box = document.createElement('div'); box.id = 'd-' + key; box.className = 'detail on there first'
  $('.top').before(all); all.append(box); box.append($('.top'), $('main'), $('.foot')); dress(box); entry = entryFrom($('main>section', box))
}
const scene = import(`/${key}/setup.js?v=41`).then(m => m.setup(box || document, entry, true))
scene.catch(e => { console.warn('3D unavailable:', e); document.querySelectorAll('canvas,.views,.model,.turn').forEach(x => { x.hidden = true }) })

let moves = null // transitions.js, once the homepage is in place
const ready = able ? (async () => {
  const live = await scene, doc = new DOMParser().parseFromString(await text('/'), 'text/html'), old = $(`link[href^="/${key}/page.css"]`)
  const [homeCss, pageCss] = await Promise.all([$('link[href^="/home.css"]', doc).getAttribute('href'), old.getAttribute('href')].map(text))
  const own = $('main', box), home = $('#main', doc); own.id = 'page'; $('.skip').href = '#page'; home.className = 'gone'; home.inert = true
  scope('main', homeCss); scope(box.id, pageCss); old.remove(); $('#details').before(home)
  window.startPage = { key, box, scene: live, title: document.title, homeTitle: doc.title }
  moves = await import('./transitions.js?v=41')
})() : Promise.reject(); ready.catch(() => {})

if (able) $('.top', box).addEventListener('click', async e => {
  const a = e.target.closest('a[href="/"],a[href^="/#"]'); if (!a || !plain(e) || small.matches) return
  e.preventDefault(); if (await within(ready, 4000)) moves.leave(a.getAttribute('href')); else location.href = a.href
})
// Back after a refresh only changes the address
addEventListener('popstate', async () => {
  if (moves || location.pathname === here) return // transitions.js takes over once it is there
  if (await within(ready, 4000)) moves.follow(); else location.reload()
})
