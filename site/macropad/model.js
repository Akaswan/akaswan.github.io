// The live macropad on its page. Drag turns it, a click picks a piece, and the views move between together, apart and board only. Built like ../encoder/board.js.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

import { blend, ease, GLIDE } from '/transitions/place.js?v=4'
import { measure } from '/transitions/place.js?v=4'

const RAD = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, smooth = t => t * t * (3 - 2 * t)
const PARTS = {
  cap: ['Keycaps', 'Nine keys'],
  knob: ['Knob', 'PEC11R-4215F-S0024', 'A rotary encoder you can also press.'],
  oled: ['Display', 'Adafruit 1.3 inch OLED', '128 × 64 pixels, over I²C.'],
  top: ['Top case', 'Modeled in Onshape', 'Still in progress.'],
  switch: ['Switches', 'S1 to S9', 'Each has its own diode, on six GPIO pins in total.'],
  pcb: ['Circuit board', 'RP2040, 4 MB flash, USB-C', 'Schematic done in Altium. The board is in progress.'],
  bottom: ['Bottom case', 'Modeled in Onshape', 'Still in progress.'],
}
// tilt: lean back from face-on; spin: in-plane; zoom; mid: height that stays centered; then how far each layer floats, in mm
const VIEWS = [
  { tilt: -42, spin: -26, zoom: 1.13, mid: 0, bottom: 0, pcb: 0, switch: 0, top: 0, oled: 0, cap: 0, knob: 0 },
  { tilt: -63, spin: -32, zoom: .82, mid: 17, bottom: -46, pcb: -14, switch: 6, top: 34, oled: 62, cap: 80, knob: 80 },
  { tilt: -30, spin: -14, zoom: 1.2, mid: 0, bottom: -420, pcb: 0, switch: 0, top: 420, oled: 440, cap: 460, knob: 460 },
]
const KEYS = Object.keys(VIEWS[0]), AWAY = 200 // past this a layer has left the picture

export async function createPad(canvas, { onPick, entry }) {
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = T.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 40, 1400)
  const reflections = () => { const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture; pm.dispose() }
  reflections(); scene.environmentIntensity = .55
  canvas.addEventListener('webglcontextrestored', () => { reflections(); draw() })
  const sun = new T.DirectionalLight('#fff8ee', 1.9); sun.position.set(-130, 190, 260); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 60, far: 640 }); sun.shadow.radius = 4; sun.shadow.normalBias = .3; scene.add(sun)

  const { scene: src } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/macropad3d/macropad.glb')
  src.updateMatrixWorld(true)
  // One mesh per layer and material, in plain floats: some graphics drivers skip pieces when there are many small ones.
  const rig = new T.Group(), model = new T.Group(), layers = {}, sets = new Map(), v = new T.Vector3(), nm = new T.Matrix3(); rig.add(model); scene.add(rig)
  src.traverse(o => { if (!o.isMesh) return; let n = o; while (n.parent !== src) n = n.parent; const k = n.name.replace(/\d+$/, '') + '|' + o.material.name; sets.has(k) ? sets.get(k).push(o) : sets.set(k, [o]) })
  for (const [k, list] of sets) {
    const name = k.split('|')[0]; let nv = 0, ni = 0; for (const { geometry: g } of list) { nv += g.attributes.position.count; ni += g.index.count }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni); let a = 0, b = 0
    for (const o of list) {
      const { position: p, normal: n } = o.geometry.attributes, ix = o.geometry.index; nm.getNormalMatrix(o.matrixWorld)
      for (let i = 0; i < ix.count; i++) idx[b++] = a + ix.getX(i)
      for (let i = 0; i < p.count; i++, a++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(pos, a * 3); v.fromBufferAttribute(n, i).applyNormalMatrix(nm).toArray(nor, a * 3) }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(new T.BufferAttribute(idx, 1))
    const m = new T.Mesh(g, list[0].material.clone()); if (/glass|pcb|oled/.test(m.material.name)) { m.material.roughness = .75; m.material.envMapIntensity = .45 } m.castShadow = m.receiveShadow = true; m.userData.part = name
    if (!layers[name]) model.add(layers[name] = new T.Group()); layers[name].add(m)
  }

  const START = { tilt: -28, spin: -18, far: 330 }; if (entry) Object.assign(START, measure(model, START))
  // On the homepage the model waits where its picture is (START) and enter(1) moves it to its place on the page, over GLIDE seconds.
  let inAt = entry ? 0 : 1, inTo = inAt, arrived = null
  const step = dt => { if (inAt !== inTo) inAt = reduced ? inTo : inTo ? Math.min(1, inAt + dt / GLIDE) : Math.max(0, inAt - dt / GLIDE) }
  const landed = () => { if (inAt === inTo && arrived) { arrived(); arrived = null } }
  const solid = () => true
  let W = 1, H = 1, from = { ...VIEWS[0] }, to = VIEWS[0], t = 1, resetting = false, picked = null, visible = true, queued = false, last = 0
  const pose = { ...VIEWS[0] }, fit = () => Math.min(W * .41, H * .71) // size on screen of 118 mm, about the macropad's length
  const resize = () => { W = canvas.clientWidth; H = canvas.clientHeight; renderer.setSize(W, H, false); camera.aspect = W / H; draw() }
  const q = new T.Quaternion(), qa = new T.Quaternion(), user = new T.Quaternion(), REST = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1)
  function draw() { if (!queued) { queued = true; requestAnimationFrame(frame) } }
  function frame(now) {
    queued = false; if (!visible) { last = 0; return }
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now
    if (t < 1) t = reduced ? 1 : Math.min(1, t + dt / .9)
    for (const k of KEYS) pose[k] = mix(from[k], to[k], smooth(t))
    step(dt); const e = ease(inAt), px = fit() * pose.zoom; const tilt = mix(START.tilt, pose.tilt, e), spin = mix(START.spin, pose.spin, e)
    if (resetting) { user.slerp(REST, reduced ? 1 : 1 - Math.exp(-7 * dt)); if (user.angleTo(REST) < .002) { user.identity(); resetting = false } }
    rig.quaternion.copy(q.copy(user).multiply(qa.setFromAxisAngle(X, tilt * RAD)).multiply(qa.setFromAxisAngle(Z, spin * RAD)))
    model.position.z = -pose.mid
    for (const n in layers) { layers[n].position.z = pose[n]; layers[n].visible = Math.abs(pose[n]) < AWAY }
    blend(camera, W, H, e, START, entry, { far: 118 / (2 * Math.tan(13 * RAD)) * (H / px), scale: px / 118, x: W * .725, y: H / 2 }, .86 / .88)
    renderer.render(scene, camera)
    if (t < 1 || resetting || inAt !== inTo) draw(); else last = 0
    landed()
  }

  const ray = new T.Raycaster(), hitAt = e => {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2), camera)
    return ray.intersectObjects(Object.values(layers).filter(l => l.visible), true)[0]?.object.userData.part
  }
  function pick(name) {
    if (!name && !picked) return
    const glow = (n, on) => layers[n].children.forEach(m => { m.material.emissive.set(on ? '#2f8cff' : '#000'); m.material.emissiveIntensity = on ? .4 : 1 })
    if (picked) glow(picked, false); picked = name || null; if (picked) glow(picked, true)
    onPick(picked, picked && PARTS[picked]); draw()
  }
  let down = null
  canvas.addEventListener('pointerdown', e => { if (down) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId) })
  canvas.addEventListener('pointermove', e => {
    if (!down) { if (e.pointerType === 'mouse') canvas.classList.toggle('over-part', !!hitAt(e)); return }
    if (e.pointerId !== down.id) return
    const dx = e.clientX - down.x, dy = e.clientY - down.y, rate = 3.2 / fit()
    if (!down.moved) { if (Math.hypot(dx, dy) <= 5) return; down.moved = true; resetting = false; canvas.classList.add('dragging') }
    down.x = e.clientX; down.y = e.clientY
    user.premultiply(qa.setFromAxisAngle(Y, dx * rate)).premultiply(qa.setFromAxisAngle(X, dy * rate)).normalize(); draw()
  })
  const up = e => { if (e.pointerId !== down?.id) return; if (!down.moved && e.type === 'pointerup') pick(hitAt(e)); down = null; canvas.classList.remove('dragging') }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('dblclick', () => { resetting = true; draw() })
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) draw() }).observe(canvas)
  resize(); await renderer.compileAsync(scene, camera)
  // some drivers skip pieces in the first frames, so draw for a moment behind the still picture before showing it
  await new Promise(ok => { const t0 = performance.now(), warm = () => { draw(); performance.now() - t0 < 700 ? requestAnimationFrame(warm) : ok() }; warm() })
  for (let ms = 300; ms <= 6000; ms += 300) setTimeout(draw, ms)
  return { view(i) { from = { ...pose }; to = VIEWS[i]; t = 0; resetting = true; draw() }, pick,
    // draws every frame while on() is true, until the big parts have shown up in `need` frames running
    async warm(on = () => true, need = 6, most = 400) { const t0 = performance.now(); let good = 0; while (on() && good < need && performance.now() - t0 < most) { await new Promise(requestAnimationFrame); frame(performance.now()); good = solid() ? good + 1 : 0 } },
    enter(to) { inTo = to; resetting = true; return new Promise(ok => { arrived = ok; draw() }) },
  }
}
