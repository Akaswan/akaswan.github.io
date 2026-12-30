// The page's controls, for the page itself or for a copy of it inside the homepage (then entry says where its picture is)
import { growApp } from './grow.js?v=4'
export async function setup(root, entry) {
  const $ = id => root.querySelector('#' + id), demo = $('demo'), screen = $('screen'), still = screen.querySelector('img'), state = $('state'), full = $('full')
  const SRC = '/scholr-demo/index.html#/calendar'
  let frame, run = 0

  // The sample week runs Monday to Saturday, so at the weekend open the whole week instead of the next five days.
  const weekend = () => {
    if (new Date().getDay() % 6) return
    try {
      const s = JSON.parse(localStorage.getItem('scholr-storage'))
      if (s.state.settings.calDays === 5) { s.state.settings.calDays = 7; localStorage.setItem('scholr-storage', JSON.stringify(s)) }
    } catch {}
  }

  const show = () => {
    const me = ++run, began = Date.now()
    still.hidden = false; state.textContent = 'Loading the demo.'
    frame?.remove(); frame = document.createElement('iframe'); frame.title = 'Scholr live demo'; frame.src = SRC
    screen.append(frame)
    const tick = () => {
      if (me !== run) return
      const doc = frame.contentDocument
      if (doc?.querySelector('.calendar-scroll')) {
        settle(doc)
        return setTimeout(() => { if (me === run) { still.hidden = true; state.textContent = 'Live demo.' } }, 600)
      }
      if (Date.now() - began > 15000) { state.textContent = 'The demo didn’t load.'; return }
      setTimeout(tick, 60)
    }
    tick()
  }

  // The wheel scrolls this page until the visitor clicks inside the demo, then it scrolls the calendar.
  const settle = doc => {
    const css = doc.createElement('style'), root = doc.documentElement
    css.textContent = 'html:not(.in-use) .calendar-scroll{overflow:hidden!important;overscroll-behavior:auto!important}'
    doc.head.append(css)
    const use = on => root.classList.toggle('in-use', on || !!document.fullscreenElement)
    doc.addEventListener('pointerdown', () => use(true), true)
    doc.addEventListener('focusin', () => use(true))
    frame.addEventListener('mouseleave', () => use(false))
    document.addEventListener('fullscreenchange', () => use(false))
  }

  // Scholr's own seed script fills in the sample week; running it here first lets the view be set before the app opens.
  const start = () => {
    const seed = document.createElement('script'); seed.src = '/scholr-demo/seed.js'
    seed.onload = seed.onerror = () => { weekend(); show(); seed.remove() }
    document.head.append(seed)
  }

  $('reset').onclick = () => {
    run++; frame?.remove(); frame = null
    try { localStorage.removeItem('scholr-storage'); localStorage.removeItem('scholr-demo-week') } catch {}
    start()
  }

  if (demo.requestFullscreen) {
    full.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return
      e.preventDefault()
      if (document.fullscreenElement) document.exitFullscreen()
      else demo.requestFullscreen().catch(() => window.open(full.href, '_blank', 'noopener'))
    }
    document.addEventListener('fullscreenchange', () => { full.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen' })
  }
  start()
  if (entry) return growApp(root, entry)
}
