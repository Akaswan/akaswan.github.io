// Clicking a project on the homepage turns the homepage into that project's page. Back plays it in reverse.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const HOME = '/', V = '?v=4', hero = $('.hero'), home = $('#main'), me = $('.me'), homeTitle = document.title
const quick = matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, quick ? 0 : ms))
const plain = e => !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
history.scrollRestoration = 'manual'

// lead: the page's first section. rise: what comes up one after another. late: what appears once the object has landed.
const PAGES = {
  encoder: { lead: '.intro', rise: '.about>p,.facts>div,.views', line: '.facts' },
  macropad: { lead: '.intro', rise: '.about>p,.facts>div,.views', line: '.facts' },
  mesh: { shade: false, lead: '.hero', rise: '.intro>p,.ctl,.under', late: '#map' },
  power: { lead: '.hero', rise: '.title>p,.roles>div' },
  scholr: { shade: false, lead: '.try', rise: '.intro>p', late: '.bar', frame: '.demo' },
}
const shade = new Image(); shade.className = 'shade'; shade.alt = ''; $('.peek').append(shade) // the picture's shadow on its own, to fade out under the live object
let turn = 0, current = null // the page that is open or moving
const list = Object.entries(PAGES).map(([key, p], i) => Object.assign(p, { key, path: `${HOME}${key}/`, link: $$('.index a')[i], pic: $$('.peek img')[i], ready: false, anims: null }))
const byPath = path => list.find(p => p.path === path)

// Keep the homepage's own styles off the project pages waiting beside it
let done = null
const scoped = () => done ??= (async () => {
  const link = $('link[href^="/home.css"]'), css = await (await fetch(link.href)).text(), style = document.createElement('style')
  style.textContent = `@scope (#main){${css}}`; link.before(style); link.disabled = true
})()

// Fetch a page, put it on top of the homepage unseen, and get its object ready
const load = p => p.loading ??= (async () => {
  await scoped()
  const [html, css] = await Promise.all([p.path, `/${p.key}/page.css${V}`].map(async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.text() }))
  const doc = new DOMParser().parseFromString(html, 'text/html'), box = p.box = document.createElement('div'); box.className = 'detail'; box.id = 'd-' + p.key; box.inert = true; p.title = doc.title
  const own = $$('head style', doc).map(s => s.textContent).join('\n'), style = document.createElement('style'); style.textContent = `@scope (#${box.id}){${css}\n${own}}`; $('#transitions-css').before(style)
  $('main', doc).removeAttribute('id'); box.append($('.top', doc), $('main', doc), $('.foot', doc)); $('#details').append(box)
  const h = $('h1', box); h.setAttribute('aria-label', h.textContent); h.tabIndex = -1; h.style.outline = 'none'
  h.innerHTML = h.textContent.split(' ').map(w => `<span class="w" aria-hidden="true">${w}</span>`).join(' ')
  $('.name', box).addEventListener('click', e => { if (plain(e) && history.state?.fromHome) { e.preventDefault(); history.back() } })
  const lead = $(p.lead, box)
  // the middle and size of the picture's object: the same as the photo's
  const entry = (el = lead) => { const s = me.offsetWidth, r = me.getBoundingClientRect(), c = el.getBoundingClientRect(); return { x: r.left + s / 2 - c.left, y: r.top + s / 2 - c.top, size: s } }
  p.scene = await (await import(`${p.path}setup.js${V}`)).setup(box, entry); p.ready = true
})()

// Every text move, written forwards; going back runs the same ones in reverse
function moves(p) {
  const all = [], box = p.box, add = (el, frames, duration, delay = 0, easing = 'cubic-bezier(.3,0,.2,1)') => { const a = el.animate(frames, { duration: quick ? 1 : duration, delay: quick ? 0 : delay, easing, fill: 'both' }); a.pause(); all.push(a) }
  for (const [i, el] of [...$('.hero-copy').children].entries()) add(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-28px)' }], 260, i * 30)
  add($('.index'), [{ transform: 'none' }, { transform: 'translateY(100%)' }], 480, 60)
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
  if (p.line) add($(p.line, box), [{ borderColor: 'transparent' }, { borderColor: '#001f42' }], 300, 420)
  if (p.late) add($(p.late, box), [{ opacity: 0 }, { opacity: 1 }], 200, 900)
  if (p.frame) add($(p.frame, box), [{ backgroundColor: '#001f4200', borderColor: '#001f4200' }, { backgroundColor: '#001f42', borderColor: '#001f42' }], 200, 850)
  // on tall windows the next sections already show
  for (const el of [...$('main', box).children, $('.foot', box)]) if (el !== lead && /SECTION|FOOTER/.test(el.tagName)) add(el, [{ opacity: 0 }, { opacity: 1 }], 380, 520)
  return all
}
const endOf = a => a.effect.getComputedTiming().endTime
// play() starts over when an animation is already at that end, so leave those alone
const go = (a, rate) => { if (rate > 0 ? a.currentTime >= endOf(a) : a.currentTime <= 0) return; a.playbackRate = rate; a.play(); return a.finished.catch(() => {}) } // cancelled when another move takes over
const hold = (p, on) => { hero.classList.toggle('moving', on); p.link.classList.toggle('held', on); p.pic.classList.toggle('held', on) }

async function open(p) {
  const my = ++turn; current = p; const { scene, box } = p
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
  const my = ++turn, p = current, { scene, box } = p; scene.reset?.(); scene.settle?.(false);
  box.inert = true; document.title = homeTitle
  if (!p.anims) {
    home.classList.remove('gone'); box.classList.remove('there'); hold(p, true); hero.classList.add('handed'); scrollTo({ top: 0, behavior: 'instant' })
    p.anims = moves(p); p.anims.forEach(a => { a.currentTime = endOf(a) })
  }
  const longest = Math.max(...p.anims.map(endOf)) // so that the reverse mirrors the way in
  await Promise.all([...p.anims.map(async a => { if (a.currentTime >= endOf(a)) await wait(longest - endOf(a)); if (my === turn) await go(a, -1) }), scene.enter(0)]); if (my !== turn) return
  hero.classList.remove('handed'); scene.show(false); p.shown = false; await wait(120); if (my !== turn) return
  box.classList.remove('on'); p.anims.forEach(a => a.cancel()); p.anims = null; hold(p, false); home.inert = false; current = null; p.link.focus({ preventScroll: true, focusVisible: false })
}

// Only where it will run well: a mouse, a decent connection, and a browser that can keep the pages' styles apart. Everyone else gets normal links.
const net = navigator.connection, able = 'CSSScopeRule' in window && matchMedia('(hover:hover) and (pointer:fine)').matches && !net?.saveData && !/2g|3g/.test(net?.effectiveType || '')

// keep the object drawing while its link is pointed at, so nothing is missing when it takes over from the picture
let over = null
for (const p of list) {
  const keep = async () => { if (!able || over === p) return; over = p; await load(p).catch(() => {}); if (over === p && p.ready && !home.inert) p.scene.peek?.(true); while (over === p && !home.inert && p.ready) { await p.scene.warm(() => over === p && !home.inert, 60, 1e3); await new Promise(requestAnimationFrame) } }
  p.link.addEventListener('pointerenter', keep); p.link.addEventListener('focus', keep)
  for (const e of ['pointerleave', 'blur']) p.link.addEventListener(e, () => { if (over === p) over = null; if (!home.inert) p.scene?.peek?.(false) })
  p.link.addEventListener('click', e => { if (!p.ready || !plain(e) || home.inert) return; e.preventDefault(); history.pushState({ fromHome: true }, '', p.path); open(p) })
}
addEventListener('popstate', () => {
  const next = byPath(location.pathname), open_ = current && document.title === current.title ? current : null // where we are, or are heading
  if (next === (open_ ?? undefined)) return
  if (!next) close(); else if (next.ready && (!current || current === next)) open(next); else location.reload()
})
// get them ready one at a time, once the homepage has finished loading
if (able) {
  if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }))
  await wait(300); for (const p of list) await load(p).catch(e => console.warn('No transition for', p.key, e))
}
window.transitions = PAGES
