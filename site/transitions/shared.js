// Used by the homepage and by a project page opened on its own
const net = navigator.connection
// A mouse, room for the side-by-side layout, a usable connection, and a browser that can keep the pages' styles apart. Everyone else gets normal links.
export const able = 'CSSScopeRule' in window && matchMedia('(hover:hover) and (pointer:fine)').matches && matchMedia('(min-width:1080px)').matches && !net?.saveData && !/2g/.test(net?.effectiveType || '')
export const plain = e => !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
export const text = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.text() }
export const sleep = ms => new Promise(r => setTimeout(r, ms))
// true once it's done, false if it fails or takes too long
export const within = (work, ms) => Promise.race([work.then(() => true, () => false), sleep(ms).then(() => false)])
export const scope = (id, css) => { const s = document.createElement('style'); s.textContent = `@scope (#${id}){${css}}`; document.querySelector('#transitions-css').before(s) }
// the title's words move separately
export function dress(box) {
  const h = box.querySelector('h1'); h.setAttribute('aria-label', h.textContent); h.tabIndex = -1; h.style.outline = 'none'
  h.innerHTML = h.textContent.split(' ').map(w => `<span class="w" aria-hidden="true">${w}</span>`).join(' ')
}
// the middle and size of the homepage picture's object, seen from `lead`: the same as the photo's. While the homepage is hidden, where it was last.
export function entryFrom(lead) {
  const last = new Map()
  return (el = lead) => {
    const me = document.querySelector('#main .me'), s = me?.offsetWidth
    if (s) { const r = me.getBoundingClientRect(), c = el.getBoundingClientRect(); last.set(el, { x: r.left + s / 2 - c.left, y: r.top + s / 2 - c.top, size: s }) }
    return last.get(el) || { x: 0, y: 0, size: 500 }
  }
}
