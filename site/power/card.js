// The live card on /power/: drag to turn, click a part. Same behaviour as the encoder page.
import * as T from 'three'
import { loadCard, studio } from '/card3d.js'
import { PARTS } from './parts.js'
import { small, doubleTap } from '/shared/touch.js?v=41'
import { blend, direct3d, ease, GLIDE } from '/transitions/place.js?v=41'
import { measure } from '/transitions/place.js?v=41'

const RAD = Math.PI / 180, LONG = 80.77, FOV = 22
const VIEW = { tilt: -28, spin: 48 }
export const fit = (w, h) => small.matches ? Math.min(w * .78, h * .8) : Math.min(w * .47, h * .82) // card length in pixels; page.css sizes the still picture the same way

export async function createCard(canvas, { onPick, onTurn, entry, landed: here }) {
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.35
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 10, 2000), relight = studio(renderer, scene)
  scene.environmentRotation.set(Math.PI / 2, 0, 0) // light falls on the side facing you
  canvas.addEventListener('webglcontextrestored', () => { relight(); draw() })
  const { model, parts } = await loadCard(), rig = new T.Group(); rig.add(model); model.position.z = .8; scene.add(rig)

  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(110,60,0,.62)'); gr.addColorStop(.55, 'rgba(110,60,0,.26)'); gr.addColorStop(1, 'rgba(110,60,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  const shadow = new T.Mesh(new T.PlaneGeometry(118, 40), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); shadow.renderOrder = -1; shadow.position.set(0, -9, -46); scene.add(shadow) // behind the card however it turns

  const START = { tilt: -28, spin: 52, far: 165 }; if (entry) Object.assign(START, measure(model, START))
  // On the homepage the model waits where its picture is (START) and enter(1) moves it to its place on the page, over GLIDE seconds.
  let inAt = entry && !here ? 0 : 1, inTo = inAt, arrived = null
  const step = dt => { if (inAt !== inTo) inAt = reduced ? inTo : inTo ? Math.min(1, inAt + dt / GLIDE) : Math.max(0, inAt - dt / GLIDE) }
  const landed = () => { if (inAt === inTo && arrived) { arrived(); arrived = null } }
  let W = 1, H = 1, turned = false, resetting = false, picked = null, visible = true, queued = false, last = 0
  const q = new T.Quaternion(), qa = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), user = new T.Quaternion(), REST = new T.Quaternion(), along = new T.Vector3()
  const turn = (x, y) => { resetting = false; if (!turned) { turned = true; onTurn?.(true) } user.premultiply(qa.setFromAxisAngle(Y, x)).premultiply(qa.setFromAxisAngle(X, y)).normalize(); draw() }
  function draw() { if (!queued) { queued = true; requestAnimationFrame(frame) } }
  function resize() { W = canvas.clientWidth; H = canvas.clientHeight; renderer.setSize(W, H, false); camera.aspect = W / H; draw() }
  let checked = false
  function frame(t) {
    queued = false; if (!visible) { last = 0; return }
    const dt = last ? Math.min(.05, (t - last) / 1000) : .016; last = t
    if (resetting) { user.slerp(REST, reduced ? 1 : 1 - Math.exp(-7 * dt)); if (user.angleTo(REST) < .002) { user.identity(); resetting = false } }
    step(dt); const e = ease(inAt), px = fit(W, H), m = (a, b) => a + (b - a) * e; shadow.material.opacity = e
    blend(camera, W, H, e, START, entry, { far: LONG / (2 * Math.tan(FOV / 2 * RAD)) * (H / px), scale: px / LONG, x: W * (small.matches ? .5 : .73), y: H / 2 })
    q.copy(user).multiply(qa.setFromAxisAngle(X, m(START.tilt, VIEW.tilt) * RAD)).multiply(qa.setFromAxisAngle(Z, m(START.spin, VIEW.spin) * RAD))
    along.copy(X).applyQuaternion(q); shadow.rotation.z = Math.atan2(along.y, along.x); shadow.scale.x = Math.max(.4, Math.hypot(along.x, along.y)) // the shadow follows the card's long side
    rig.quaternion.copy(q); renderer.render(scene, camera)
    for (let i = 0; i < 3 && checked && !solid(); i++) renderer.render(scene, camera) // the driver dropped some parts: draw this frame again before it's shown
    if (resetting || inAt !== inTo) draw(); else last = 0
    landed()
  }

  const ray = new T.Raycaster(), hitAt = e => {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2), camera)
    const n = ray.intersectObject(model, true)[0]?.object.userData.part; return PARTS[n] ? n : null
  }
  function pick(name) {
    if (!name && !picked) return
    if (picked) parts.get(picked).holder.traverse(o => { if (o.userData.base) { o.material.dispose(); o.material = o.userData.base; o.userData.base = null } })
    picked = name
    if (picked) parts.get(picked).holder.traverse(o => { if (o.isMesh) { o.userData.base = o.material; o.material = o.material.clone(); o.material.emissive = new T.Color('#2f8cff'); o.material.emissiveIntensity = .55 } })
    onPick(picked && PARTS[picked]); draw()
  }
  let down = null
  canvas.addEventListener('pointerdown', e => { if (down) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId) })
  canvas.addEventListener('pointermove', e => {
    if (!down) { if (e.pointerType === 'mouse') canvas.classList.toggle('over-part', !!hitAt(e)); return }
    if (e.pointerId !== down.id) return
    const dx = e.clientX - down.x, dy = e.clientY - down.y, rate = 3.2 / fit(W, H)
    if (!down.moved) { if (Math.hypot(dx, dy) <= 5) return; down.moved = true; resetting = false; canvas.classList.add('dragging') }
    down.x = e.clientX; down.y = e.clientY
    turn(dx * rate, dy * rate)
  })
  const up = e => { if (e.pointerId !== down?.id) return; if (!down.moved && e.type === 'pointerup') pick(hitAt(e)); down = null; canvas.classList.remove('dragging') }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
  const back = () => { pick(null); turned = false; onTurn?.(false); resetting = true; draw() }
  canvas.addEventListener('dblclick', back); doubleTap(canvas, back)
  canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); turn(k[0] * 15 * RAD, k[1] * 15 * RAD) } })
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) draw(); else if (small.matches) pick(null) }).observe(canvas)
  resize(); await renderer.compileAsync(scene, camera)
  // Some drivers leave holes where parts should be in the first frames: draw behind the still picture until the big parts show, 8 seconds at most
  const gl = renderer.getContext(), px = new Uint8Array(4), at = new T.Vector3()
  let trust = false // skip the check
  const solid = () => trust || ['U1', 'L1', 'Q1', 'Q2', 'F1', 'F2'].every(n => {
    model.localToWorld(parts.get(n).box.getCenter(at)).project(camera)
    gl.readPixels((at.x + 1) / 2 * gl.drawingBufferWidth, (at.y + 1) / 2 * gl.drawingBufferHeight, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[3] > 200
  })
  await new Promise(ok => { const t0 = performance.now(); let good = 0; const warm = () => {
    frame(performance.now()); good = solid() ? good + 1 : 0; const t = performance.now() - t0; (t > 600 && good > 20) || t > 8000 ? ok() : requestAnimationFrame(warm) }; warm() })
  for (let ms = 300; ms <= 6000; ms += 300) setTimeout(draw, ms)
  checked = true; trust = direct3d(gl)
  return { pick, home() { turned = false; resetting = true; draw() }, // back to its first view
    // draws every frame while on() is true, until the big parts have shown up in `need` frames running
    async warm(on = () => true, need = 6, most = 400) { const t0 = performance.now(); let good = 0; while (on() && good < need && performance.now() - t0 < most) { await new Promise(requestAnimationFrame); frame(performance.now()); good = solid() ? good + 1 : 0 } },
    enter(to, atOnce) { inTo = to; if (atOnce) inAt = to; resetting = true; return new Promise(ok => { arrived = ok; draw() }) },
  }
}
