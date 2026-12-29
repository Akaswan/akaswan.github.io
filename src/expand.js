// Grows the live Scholr embed to fill the window, and back. The iframe never moves in the DOM, because that would reload it.
const BAR = 48
export function expandable(app, frame, link) {
  const still = matchMedia('(prefers-reduced-motion:reduce)'), root = document.documentElement
  const bar = document.createElement('div'); bar.className = 'app-bar'
  bar.innerHTML = '<span>Scholr</span><button type="button">Exit full screen</button>'
  app.prepend(bar)
  const gap = document.createElement('div')
  let full = false, busy = false, inert = []

  // Everything but the embed's old rectangle is clipped away, with the app's top left corner kept where it was.
  const at = r => ({ transform: `translate(${r.left}px,${r.top - BAR}px)`, clipPath: `inset(${BAR}px ${innerWidth - r.width}px ${innerHeight - BAR - r.height}px 0px round 12px)` })
  const FULL = { transform: 'none', clipPath: 'inset(0px 0px 0px 0px round 0px)' }
  const run = (frames, ms) => app.animate(frames, { duration: still.matches ? 0 : ms, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' })

  async function open() {
    if (full || busy) return
    busy = full = true
    if (!frame.src) frame.src = frame.dataset.src
    const from = app.getBoundingClientRect(), scrollbar = innerWidth - root.clientWidth
    gap.style.height = from.height + 'px'; app.before(gap); app.classList.add('expanded')
    root.style.backgroundColor = getComputedStyle(app.closest('section')).backgroundColor // Shows where the scrollbar was
    root.style.overflow = 'hidden'; document.body.style.paddingRight = scrollbar + 'px'
    for (let e = app; e !== document.body; e = e.parentElement) for (const s of e.parentElement.children) if (s !== e && !s.inert) { s.inert = true; inert.push(s) }
    const a = run([at(from), FULL], 550); frame.focus({ preventScroll: true })
    await a.finished; a.cancel(); busy = false
  }
  async function shut() {
    if (!full || busy) return
    busy = true
    const a = run([FULL, at(gap.getBoundingClientRect())], 380)
    await a.finished
    app.classList.remove('expanded'); gap.remove(); a.cancel()
    root.style.overflow = root.style.backgroundColor = document.body.style.paddingRight = ''
    inert.forEach(s => { s.inert = false }); inert = []
    link.focus({ preventScroll: true }); full = busy = false
  }

  link.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); open() })
  bar.lastChild.addEventListener('click', shut)
  addEventListener('keydown', e => { if (e.key === 'Escape') shut() })
  // Escape inside Scholr belongs to Scholr first: it closes menus, dialogs and text fields there.
  const listen = () => {
    const w = frame.contentWindow, d = frame.contentDocument
    if (!d) return
    let taken = false
    w.addEventListener('keydown', e => { if (e.key === 'Escape') taken = !!d.querySelector('[role="dialog"],[data-popover],.fixed.inset-0,[aria-expanded="true"][aria-haspopup]') || !!d.activeElement?.closest('input,textarea,select,[contenteditable="true"]') }, true)
    w.addEventListener('keydown', e => { if (e.key === 'Escape' && !taken && !e.defaultPrevented) shut() })
  }
  frame.addEventListener('load', listen)
}
