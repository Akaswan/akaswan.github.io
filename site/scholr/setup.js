// The page's controls, for the page itself or for a copy of it inside the homepage (then entry says where its picture is)
import { small, touch } from '/shared/touch.js?v=41'
import { growApp } from './grow.js?v=41'
export async function setup(root, entry, landed) { // landed: it starts in its place on the page
  const $ = id => root.querySelector('#' + id), demo = $('demo'), screen = $('screen'), still = screen.querySelector('img'), state = $('state'), full = $('full')
  const SRC = '/scholr-demo/index.html?v=5#/calendar'
  let frame, run = 0
  if (touch) state.nextSibling.data = ' This is the actual app with sample data, shrunk to fit. Try running Auto-schedule on Homework 10.' // sessions are dragged with a mouse

  // The sample week runs Monday to Saturday, so at the weekend open the whole week instead of the next five days.
  // Phones get three days, which is what fits.
  const days = () => {
    const n = new Date().getDay() % 6 ? small.matches ? 3 : 5 : 7; if (n === 5) return
    try {
      const s = JSON.parse(localStorage.getItem('scholr-storage'))
      if (s.state.settings.calDays === 5) { s.state.settings.calDays = n; localStorage.setItem('scholr-storage', JSON.stringify(s)) }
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
        return setTimeout(() => { if (me === run) { if (small.matches) { const c = doc.querySelector('.calendar-scroll'); c.scrollTop = c.scrollHeight * 8 / 24 } /* a short window: start at 8 in the morning */ still.hidden = true; state.textContent = 'Live demo.' } }, 600)
      }
      if (Date.now() - began > 15000) { state.textContent = 'The demo didn’t load.'; return }
      setTimeout(tick, 60)
    }
    tick()
  }

  // Scale the app down when its window is narrower than its toolbar needs, which is more with the sidebar open
  const size = () => { let open = false; try { open = localStorage['sidebar-collapsed'] !== 'true' } catch {} screen.style.setProperty('--z', Math.min(1, screen.clientWidth / (small.matches ? open ? 860 : 680 : open ? 1080 : 900)) || 1) }
  new ResizeObserver(size).observe(screen); size()

  // The wheel scrolls the calendar, then the page once the calendar reaches its end
  const settle = doc => {
    const css = doc.createElement('style'); css.textContent = '.calendar-scroll{overscroll-behavior:auto!important}'; doc.head.append(css)
    doc.addEventListener('click', () => setTimeout(size, 30)) // the sidebar may have opened or closed
    size()
  }

  // Scholr's own seed script fills in the sample week; running it here first lets the view be set before the app opens.
  const start = () => {
    const seed = document.createElement('script'); seed.src = '/scholr-demo/seed.js?v=5'
    seed.onload = seed.onerror = () => { days(); try { if (!localStorage['scholr-demo-narrow']) localStorage['sidebar-collapsed'] = localStorage['scholr-demo-narrow'] = 'true' } catch {} show(); seed.remove() } // the narrow sidebar leaves more room for the week
    document.head.append(seed)
  }

  $('reset').onclick = () => {
    run++; frame?.remove(); frame = null
    try { localStorage.removeItem('scholr-storage'); localStorage.removeItem('scholr-demo-week-3') } catch {}
    start()
  }

  if (demo.requestFullscreen) {
    full.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return
      e.preventDefault()
      if (document.fullscreenElement) document.exitFullscreen()
      else demo.requestFullscreen().catch(() => window.open(full.href, '_blank', 'noopener'))
    }
    document.addEventListener('fullscreenchange', () => { size() })
  }
  start()
  if (entry) return growApp(root, entry, landed)
}
