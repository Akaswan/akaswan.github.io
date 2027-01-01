// Clicking a project on the homepage turns the homepage into that project's page. Back plays it in reverse.
import { small } from '/shared/touch.js?v=41'
import { able, plain, text, sleep, within, scope, dress, entryFrom } from './shared.js?v=41'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const HOME = '/', V = '?v=41', home = $('#main'), hero = $('.hero', home), first = window.startPage, homeTitle = first?.homeTitle || document.title // first: the project page this visit started on
const quick = matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, quick ? 0 : ms))
history.scrollRestoration = 'manual'

// lead: the page's first section. rise: what comes up one after another. late: what appears once the object has landed.
const PAGES = {
  encoder: { lead: '.intro', rise: '.about>p,.facts>div,.turn', line: '.facts' },
  macropad: { lead: '.intro', rise: '.about>p,.facts>div,.turn,.views', line: '.facts' },
  mesh: { shade: false, lead: '.hero', rise: '.intro>p,.facts>div,.ctl,.under', line: '.facts', ink: '#fff', late: '#map' },
  power: { lead: '.intro', rise: '.about>p,.facts>div,.turn', line: '.facts' },
  scholr: { shade: false, lead: '.try', rise: '.about>p,.facts>div,.tools', line: '.facts' },
}
const shade = new Image(); shade.className = 'shade'; shade.alt = ''; $('.peek', home).append(shade) // the picture's shadow on its own, to fade out under the live object
let turn = 0, current = null // the page that is open or moving
const list = Object.entries(PAGES).map(([key, p], i) => Object.assign(p, { key, path: `${HOME}${key}/`, link: $$('.index a', home)[i], pic: $$('.peek img', home)[i], ready: false, anims: null }))
const byPath = path => list.find(p => p.path === path)

// Keep the homepage's own styles off the project pages waiting beside it
let done = first ? Promise.resolve() : null
const scoped = () => done ??= (async () => {
  const link = $('link[href^="/home.css"]'); scope('main', await text(link.href)); link.disabled = true
})()

// Fetch a page, put it on top of the homepage unseen, and get its object ready
const load = p => p.loading ??= (async () => {
  await scoped()
  const [html, css] = await Promise.all([p.path, `/${p.key}/page.css${V}`].map(text))
  const doc = new DOMParser().parseFromString(html, 'text/html'), box = p.box = document.createElement('div'); box.className = 'detail'; box.id = 'd-' + p.key; box.inert = true; p.title = doc.title
  const own = $$('head style', doc).map(s => s.textContent).join('\n'); scope(box.id, `${css}\n${own}`)
  for (const i of $$('img', doc)) i.decoding = 'async' // pictures further down must not hold up the first frames
  $('main', doc).removeAttribute('id'); box.append($('.top', doc), $('main', doc), $('.foot', doc)); $('#details').append(box)
  dress(box)
  $('.top', box).addEventListener('click', e => { const a = e.target.closest('a[href="/"],a[href^="/#"]'); if (a && plain(e) && !small.matches) { e.preventDefault(); leave(a.getAttribute('href')) } })
  p.scene = await (await import(`${p.path}setup.js${V}`)).setup(box, entryFrom($(p.lead, box))); p.ready = true
})().catch(e => { p.loading = null; p.box?.remove(); throw e }) // so the next try starts fresh

// Every text move, written forwards; going back runs the same ones in reverse
function moves(p) {
  const all = [], box = p.box, add = (el, frames, duration, delay = 0, easing = 'cubic-bezier(.3,0,.2,1)') => { const a = el.animate(frames, { duration: quick ? 1 : duration, delay: quick ? 0 : delay, easing, fill: 'both' }); a.pause(); all.push(a) }
  for (const [i, el] of [...$('.hero-copy', home).children].entries()) add(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-28px)' }], 260, i * 30)
  add($('.index', home), [{ transform: 'none' }, { transform: 'translateY(100%)' }], 480, 60)
  // the page's color comes in once the live object covers its picture
  const lead = $(p.lead, box), color = getComputedStyle(lead).backgroundColor, clear = color.replace('rgb(', 'rgba(').replace(')', ', 0)')
  add(lead, [{ backgroundColor: clear }, { backgroundColor: color }], 520, 130)
  if (p.shade !== false) { shade.src = `/img/shade-${p.key}.webp`; add(shade, [{ opacity: 0 }, { opacity: 1, offset: .02 }, { opacity: 0 }], 320, 110, 'linear') }
  // the project's name leaves the band and becomes the title
  const h = $('h1', box), words = $$('.w', h), b = $('b', p.link), text = b.firstChild, same = s => s.toLowerCase().replace(/[^a-z0-9]/g, ''), ink = getComputedStyle(h).color
  const k = parseFloat(getComputedStyle(b).fontSize) / parseFloat(getComputedStyle(h).fontSize); let at = 0
  for (const w of text.data.split(' ')) {
    const el = words.find(x => same(x.textContent) === same(w)), range = document.createRange(); range.setStart(text, at); range.setEnd(text, at + w.length); at += w.length + 1
    const r = range.getBoundingClientRect(), t = el.getBoundingClientRect(); el.flies = true
    // it slides left before it rises, to stay clear of the object. Heights: line up the middles, since the two line heights differ
    add(el, [{ transform: `translateX(${r.left - t.left}px) scale(${k})` }, { transform: 'none' }], 700, 0, 'cubic-bezier(.3,0,.1,1)')
    add(el, [{ color: '#001f42', translate: `0 ${r.top + r.height / 2 - (t.top + t.height * k / 2)}px` }, { color: ink, translate: '0 0' }], 800, 0, 'cubic-bezier(.65,0,.15,1)')
  }
  words.filter(w => !w.flies).forEach((w, i) => add(w, [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], 380, 480 + i * 35))
  $$(p.rise, box).forEach((el, i) => add(el, [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], 380, 420 + i * 45))
  if (p.line) add($(p.line, box), [{ borderColor: 'transparent' }, { borderColor: p.ink || '#001f42' }], 300, 420)
  if (p.late) add($(p.late, box), [{ opacity: 0 }, { opacity: 1 }], 200, 900)
  // on tall windows the next sections already show
  for (const el of [...$('main', box).children, $('.foot', box)]) if (el !== lead && /SECTION|FOOTER/.test(el.tagName)) add(el, [{ opacity: 0 }, { opacity: 1 }], 380, 520)
  return all
}
const endOf = a => a.effect.getComputedTiming().endTime
// play() starts over when an animation is already at that end, so leave those alone
const go = (a, rate) => { if (rate > 0 ? a.currentTime >= endOf(a) : a.currentTime <= 0) return; a.playbackRate = rate; a.play(); return a.finished.catch(() => {}) } // cancelled when another move takes over
const hold = (p, on) => { hero.classList.toggle('moving', on); p.link.classList.toggle('held', on); p.pic.classList.toggle('held', on) }

// Scrolled too far for the object to be in view: the two pages just cross-fade, each staying where it is
const far = () => scrollY > innerHeight * .35
async function fade(p, opening) {
  const my = turn, { scene, box } = p, y = opening ? 0 : scrollY
  if (opening) { scene.enter(1, true); await scene.warm(); if (my !== turn) return }
  box.style.cssText = `position:fixed;top:${-y}px`; box.classList.add('on', 'there'); scene.show(true); scene.peek?.(false); scene.settle?.(true); home.classList.remove('gone')
  if (!opening) scrollTo({ top: location.hash === '#work' ? $('#work').getBoundingClientRect().top + scrollY : 0, behavior: 'instant' })
  const a = box.animate([{ opacity: +!opening }, { opacity: +opening }], { duration: quick ? 1 : 280, easing: 'ease', fill: 'both' })
  p.finish = () => {
    p.finish = null; box.style.cssText = ''; a.cancel(); p.shown = opening; box.inert = !opening; home.inert = opening
    if (opening) { home.classList.add('gone'); scrollTo({ top: 0, behavior: 'instant' }) }
    else { box.classList.remove('on', 'there'); scene.settle?.(false); scene.show(false); scene.reset?.(); scene.enter(0, true); current = null }
  }
  await a.finished.catch(() => {}); if (my !== turn) return
  p.finish(); (opening ? $('h1', box) : p.link).focus({ preventScroll: true, focusVisible: false }); return true
}
// a short glide to the top
async function rise(my) {
  const from = scrollY, t0 = performance.now(); let t = quick ? 1 : 0
  while (from && my === turn) { scrollTo({ top: from * (1 - t) ** 3, behavior: 'instant' }); if (t === 1) break; await new Promise(requestAnimationFrame); t = Math.min(1, (performance.now() - t0) / 220) }
}

async function open(p) {
  const my = ++turn; p.finish?.(); current = p; const { scene, box } = p
  if (!p.anims && far()) { home.inert = true; document.title = p.title; return fade(p, true) }
  if (!p.anims) { scrollTo({ top: 0, behavior: 'instant' }); hold(p, true); box.classList.add('on'); p.anims = moves(p) }
  home.inert = true; document.title = p.title
  if (!p.shown) { await scene.warm(undefined, over === p ? 1 : 6); if (my !== turn) return }
  p.shown = true; scene.show(true); scene.peek?.(false) // the live object fades in on top of its picture, then the picture goes
  const swap = wait(110).then(() => { if (my === turn) hero.classList.add('handed') })
  await Promise.all([...p.anims.map(a => go(a, 1)), scene.enter(1), swap]); if (my !== turn) return
  scene.settle?.(true); box.classList.add('there'); home.classList.add('gone'); box.inert = false
  p.anims.forEach(a => a.cancel()); p.anims = null; hold(p, false); hero.classList.remove('handed')
  $('h1', box).focus({ preventScroll: true })
}
async function close() {
  const my = ++turn, p = current, { scene, box } = p; p.finish?.()
  box.inert = true; box.classList.remove('first'); document.title = homeTitle
  if (!p.anims) { if (far()) return fade(p, false); scene.reset?.(); await rise(my); if (my !== turn) return }
  else scene.reset?.()
  scene.settle?.(false)
  if (!p.anims) {
    home.classList.remove('gone'); box.classList.remove('there'); hold(p, true); hero.classList.add('handed'); scrollTo({ top: 0, behavior: 'instant' })
    p.anims = moves(p); p.anims.forEach(a => { a.currentTime = endOf(a) })
  }
  const longest = Math.max(...p.anims.map(endOf)) // so that the reverse mirrors the way in
  await Promise.all([...p.anims.map(async a => { if (a.currentTime >= endOf(a)) await wait(longest - endOf(a)); if (my === turn) await go(a, -1) }), scene.enter(0)]); if (my !== turn) return
  hero.classList.remove('handed'); scene.show(false); p.shown = false; await wait(120); if (my !== turn) return
  box.classList.remove('on'); p.anims.forEach(a => a.cancel()); p.anims = null; hold(p, false); home.inert = false; current = null; p.link.focus({ preventScroll: true, focusVisible: false }); return true
}

// keep the object drawing while its link is pointed at, so nothing is missing when it takes over from the picture
let over = null
for (const p of list) {
  const keep = async () => { if (!able || over === p) return; over = p; await load(p).catch(() => {}); if (over === p && p.ready && !home.inert) p.scene.peek?.(true); while (over === p && !home.inert && p.ready) { await p.scene.warm(() => over === p && !home.inert, 60, 1e3); await new Promise(requestAnimationFrame) } }
  p.link.addEventListener('pointerenter', keep); p.link.addEventListener('focus', () => { if (p.link.matches(':focus-visible')) keep() })
  for (const e of ['pointerleave', 'blur']) p.link.addEventListener(e, () => { if (over === p) over = null; if (!home.inert) p.scene?.peek?.(false) })
  p.link.addEventListener('click', e => { if (!able || !plain(e) || home.inert || small.matches) return; e.preventDefault(); visit(p, true) })
}
// Open a project, first getting it ready if it isn't yet. If that takes too long, load its page normally.
let wanted = null
async function visit(p, push) {
  wanted = p
  if (!p.ready) { hero.style.cursor = p.link.style.cursor = 'progress'; const ok = await within(load(p), 4000); hero.style.cursor = p.link.style.cursor = ''; if (wanted !== p) return; if (!ok) { wanted = null; return push ? location.assign(p.path) : location.reload() } }
  wanted = null; if (push) history.pushState({ fromHome: true }, '', p.path); open(p)
}
// From a project to the homepage, or on to its work and contact screen
export function leave(href) {
  if (!current) return
  const work = href.endsWith('#work'); if (!work && history.state?.fromHome) return history.back()
  history.pushState(null, '', work ? '/#work' : HOME); close().then(done => { if (done && work) $('#work').scrollIntoView() })
}
export function follow() {
  const next = byPath(location.pathname), open_ = current && document.title === current.title ? current : null // where we are, or are heading
  if (!next) wanted = null
  if (next === (open_ ?? undefined)) return
  if (small.matches) location.reload() // the window was narrowed: no transitions in the stacked layout
  else if (!next) close(); else if (able && (!current || current === next)) visit(next); else location.reload()
}
addEventListener('popstate', follow)
if (first) {
  const p = current = list.find(x => x.key === first.key); Object.assign(p, first, { ready: true, shown: true, loading: Promise.resolve() })
  p.scene.show(true); p.scene.settle?.(true)
}
// Get them ready one at a time, once the page has finished loading, and only while the homepage is showing and nothing moves
const prepare = async () => {
  if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }))
  await sleep(300); for (const p of list) { while (current || wanted) await sleep(200); await load(p).catch(e => console.warn('No transition for', p.key, e)) }
  window.transitions = PAGES
}
if (able && !/3g/.test(navigator.connection?.effectiveType || '')) prepare()
