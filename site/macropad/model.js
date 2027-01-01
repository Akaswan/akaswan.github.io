// The live macropad on its page. Drag turns it, a click picks a piece. Built like ../encoder/board.js.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

import { small, doubleTap } from '/shared/touch.js?v=41'
import { blend, ease, GLIDE } from '/transitions/place.js?v=41'
import { measure } from '/transitions/place.js?v=41'

const RAD = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t
const PARTS = {
  cap: ['Keycaps', 'Nine keys'],
  knob: ['Knob', 'PEC11R-4215F-S0024', 'A rotary encoder you can also press.'],
  oled: ['Display', 'Adafruit 1.3 inch OLED', '128 × 64 pixels, over I²C.'],
  top: ['Top case', 'Modeled in Onshape', 'Still in progress.'],
  switch: ['Switches', 'S1 to S9', 'Each has its own diode, on six GPIO pins in total.'],
  pcb: ['Circuit board', 'RP2040, 4 MB flash, USB-C', 'Schematic done in Altium. The board is in progress.'],
  bottom: ['Bottom case', 'Modeled in Onshape', 'Still in progress.'],
  screw: ['Case screws', 'Four M2 screws', 'They go up through the bottom case and the board into the top case.'],
  fix: ['Display screws', 'Four M2 screws', 'They hold the display to the top case.'],
  insert: ['Threaded inserts', 'Brass', 'Set into the top case for the screws.'],
}
// tilt: lean back from face-on; spin: in-plane; apart: how far the pieces are pulled apart; bare: 1 shows only the circuit board; x, y: how far right of and below its usual place it sits, in shares of the width and height
const VIEWS = {
  whole: { tilt: -42, spin: -26, zoom: 1.13, apart: 0, bare: 0, x: 0, y: 0 },
  exploded: { tilt: -64, spin: -30, zoom: .8, apart: 1, bare: 0, x: .05, y: .035 },
  board: { tilt: -36, spin: -20, zoom: 1.3, apart: 0, bare: 1, x: 0, y: .03 },
}
const LIFT = { screw: -68, bottom: -48, pcb: -20, switch: 4, fix: 6, oled: 20, insert: 34, top: 42, cap: 58, knob: 58 } // mm each piece moves in the exploded view
const SWITCH = .8 // seconds from one view to another

export async function createPad(canvas, { onPick, onTurn, onView, entry, landed: here }) {
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = T.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 40, 1400)
  const reflections = () => { const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture; pm.dispose() }
  reflections(); scene.environmentIntensity = .55
  canvas.addEventListener('webglcontextrestored', () => { reflections(); draw() })
  const sun = new T.DirectionalLight('#fff8ee', 1.9); sun.position.set(-130, 190, 260); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 60, far: 640 }); sun.shadow.radius = 4; sun.shadow.normalBias = .3; scene.add(sun)

  const { scene: src } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/macropad3d/macropad.glb?v=40')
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
    const m = new T.Mesh(g, list[0].material.clone()); if (/pcb|oled/.test(m.material.name)) { m.material.roughness = .75; m.material.envMapIntensity = .45 } m.material.transparent = name !== 'pcb' /* from the start, so fading needs no new shaders */; m.castShadow = m.receiveShadow = true; m.userData.part = name
    if (!layers[name]) model.add(layers[name] = new T.Group()); layers[name].add(m)
  }

  const START = { tilt: -28, spin: -18, far: 330 }; if (entry) Object.assign(START, measure(model, START))
  // On the homepage the model waits where its picture is (START) and enter(1) moves it to its place on the page, over GLIDE seconds.
  let inAt = entry && !here ? 0 : 1, inTo = inAt, arrived = null
  const step = dt => { if (inAt !== inTo) inAt = reduced ? inTo : inTo ? Math.min(1, inAt + dt / GLIDE) : Math.max(0, inAt - dt / GLIDE) }
  const landed = () => { if (inAt === inTo && arrived) { arrived(); arrived = null } }
  const solid = () => true
  let W = 1, H = 1, turned = false, resetting = false, picked = null, visible = true, queued = false, last = 0
  const pose = { ...VIEWS.whole }, fit = () => small.matches ? Math.min(W * .68, H * .68) : Math.min(W * .41, H * .71) // size on screen of 126 mm, a little more than the macropad's length
  let view = 'whole', from = null, viewAt = 1
  // Moves the pieces to match the pose: apart along the macropad's height, and all but the board faded out when it's bare
  const place = () => { for (const [n, g] of Object.entries(layers)) {
    const alone = n === 'pcb', o = alone ? 1 : Math.max(0, 1 - pose.bare * 1.5)
    g.position.z = LIFT[n] * (pose.apart + (alone ? 0 : pose.bare * .5)); g.visible = o > 0
    for (const m of g.children) { m.material.opacity = o; m.castShadow = o > .5 }
  } }
  function show(name, atOnce) {
    if (name === view && !atOnce) return
    pick(null); view = name; from = { ...pose }; viewAt = atOnce || reduced ? 1 : 0; if (viewAt === 1) { Object.assign(pose, VIEWS[name]); place() }
    turned = false; onTurn?.(false); resetting = true; onView?.(name); draw()
  }
  const resize = () => { W = canvas.clientWidth; H = canvas.clientHeight; renderer.setSize(W, H, false); camera.aspect = W / H; draw() }
  const q = new T.Quaternion(), qa = new T.Quaternion(), user = new T.Quaternion(), REST = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1)
  const turn = (x, y) => { resetting = false; if (!turned) { turned = true; onTurn?.(true) } user.premultiply(qa.setFromAxisAngle(Y, x)).premultiply(qa.setFromAxisAngle(X, y)).normalize(); draw() }
  function draw() { if (!queued) { queued = true; requestAnimationFrame(frame) } }
  function frame(now) {
    queued = false; if (!visible) { last = 0; return }
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now
    step(dt); if (viewAt < 1) { viewAt = Math.min(1, viewAt + dt / SWITCH); const k = ease(viewAt); for (const n in pose) pose[n] = mix(from[n], VIEWS[view][n], k); place() }
    const e = ease(inAt), px = fit() * pose.zoom; const tilt = mix(START.tilt, pose.tilt, e), spin = mix(START.spin, pose.spin, e)
    if (resetting) { user.slerp(REST, reduced ? 1 : 1 - Math.exp(-7 * dt)); if (user.angleTo(REST) < .002) { user.identity(); resetting = false } }
    rig.quaternion.copy(q.copy(user).multiply(qa.setFromAxisAngle(X, tilt * RAD)).multiply(qa.setFromAxisAngle(Z, spin * RAD)))
    blend(camera, W, H, e, START, entry, { far: 126 / (2 * Math.tan(13 * RAD)) * (H / px), scale: px / 126, x: W * (small.matches ? .5 : .725 + pose.x), y: H * (.5 + pose.y) }, .86 / .88)
    renderer.render(scene, camera)
    if (resetting || inAt !== inTo || viewAt < 1) draw(); else last = 0
    landed()
  }

  const ray = new T.Raycaster(), hitAt = e => {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2), camera)
    return ray.intersectObjects(Object.values(layers).filter(g => g.visible), true)[0]?.object.userData.part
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
    if (e.pointerId !== down?.id) return
    const dx = e.clientX - down.x, dy = e.clientY - down.y, rate = 3.2 / fit()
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
  // some drivers skip pieces in the first frames, so draw for a moment behind the still picture before showing it
  await new Promise(ok => { const t0 = performance.now(), warm = () => { draw(); performance.now() - t0 < 700 ? requestAnimationFrame(warm) : ok() }; warm() })
  for (let ms = 300; ms <= 6000; ms += 300) setTimeout(draw, ms)
  return { pick, view: show, home() { turned = false; resetting = true; show('whole'); draw() }, // back to its first view
    // draws every frame while on() is true, until the big parts have shown up in `need` frames running
    async warm(on = () => true, need = 6, most = 400) { const t0 = performance.now(); let good = 0; while (on() && good < need && performance.now() - t0 < most) { await new Promise(requestAnimationFrame); frame(performance.now()); good = solid() ? good + 1 : 0 } },
    enter(to, atOnce) { inTo = to; if (atOnce) { inAt = to; if (!to) show('whole', true) } resetting = true; return new Promise(ok => { arrived = ok; draw() }) },
  }
}
