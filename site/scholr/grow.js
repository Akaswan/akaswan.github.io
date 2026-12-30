// The running Scholr app, waiting at the size and place of its homepage picture. enter(1) grows it into the demo window; the app lays itself out as it goes.
import { ease, GLIDE } from '/transitions/place.js?v=35'
const mix = (a, b, t) => a + (b - a) * t, PW = 1040, PH = 940 // the window size in the picture
export async function growApp(root, entry, landed) {
  const quick = matchMedia('(prefers-reduced-motion:reduce)').matches, screen = root.querySelector('#screen'), demo = root.querySelector('#demo'), still = screen.querySelector('img')
  const TOP = [5, 8] // the hour at the top of the calendar: in the picture (tall, so it shows almost the whole day) and on the page
  const app = () => screen.querySelector('iframe'); let now = landed ? 1 : 0, to = now, last = 0, arrived = null, asked = false
  if (landed) demo.classList.add('ready')
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(frame) } }
  const hour = e => { const c = app()?.contentDocument?.querySelector('.calendar-scroll'); if (c) c.scrollTop = c.scrollHeight / 24 * mix(TOP[0], TOP[1], e) }
  function place() {
    const f = app(); if (!f) return
    if (now === 1) { f.style.cssText = ''; hour(1); return }
    // lands exactly on the page's own window: the same size, scale, corners and shadow
    const e = ease(now), z = +screen.style.getPropertyValue('--z') || 1; hour(e); const s = entry(screen), k = mix(s.size / PW, z, e), w = mix(PW, screen.clientWidth / z, e), h = mix(PH, screen.clientHeight / z, e)
    const x = mix(s.x - s.size / 2, 0, e), y = mix(s.y - s.size * PH / PW / 2, 0, e)
    f.style.cssText = `inset:auto;left:0;top:0;width:${w}px;height:${h}px;transform-origin:0 0;transform:translate(${x}px,${y}px) scale(${k});border-radius:${mix(15, 14 / z, e)}px;box-shadow:0 ${mix(28, 18 / z, e)}px ${mix(60, 44 / z, e)}px rgba(74,47,0,${mix(.45, .34, e)})`
  }
  function frame(t) {
    asked = false; const dt = last ? Math.min(.05, (t - last) / 1000) : .016; last = t
    if (now !== to) now = quick ? to : to ? Math.min(1, now + dt / GLIDE) : Math.max(0, now - dt / GLIDE)
    place(); if (now !== to) ask(); else { last = 0; if (arrived) { arrived(); arrived = null } }
  }
  const t0 = Date.now(); while (!still.hidden) { if (Date.now() - t0 > 15000) throw Error('The demo did not load'); place(); await new Promise(r => setTimeout(r, 60)) }
  addEventListener('resize', () => { if (now === to) place() })
  return { warm: async (on = () => true) => { demo.classList.add('warm'); place(); for (let i = 0; i < 8 && on(); i++) await new Promise(requestAnimationFrame) }, peek: on => demo.classList.toggle('peeking', on), show: on => demo.classList.toggle('ready', on), enter(x, atOnce) { to = x; if (atOnce) now = x; return new Promise(ok => { arrived = ok; ask() }) }, reset() {} }
}
