import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { PARTS } from './parts.js'
import { blend, direct3d, ease, GLIDE } from '/transitions/place.js?v=35'

const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t
const smooth = t => t * t * (3 - 2 * t)
// front, back. tilt: lean back from face-on; flip: turn over; spin: in-plane; zoom: board widths; shadow: 0..1
const POSES = [{ tilt: -34, flip: 0, spin: -20, zoom: 1, shadow: 1 }, { tilt: -30, flip: 180, spin: 18, zoom: 1, shadow: 1 }]
const KEYS = Object.keys(POSES[0])

export async function createBoard(canvas, { onPick, onTurn, entry, landed: here }) {
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.35
  const scene = new T.Scene()
  // the homepage board's studio: a big soft box, a strip and a low fill in a dim room
  const ew = 512, eh = 256, room = new Uint16Array(ew * eh * 4), half = T.DataUtils.toHalfFloat
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) {
    const u = x / ew, v = y / eh; let l = .3 + .12 * v
    for (const [cx, cy, sx, sy, p] of [[.5, .8, .12, .12, 9], [.62, .66, .05, .22, 3], [.36, .56, .1, .06, 1.2]]) { let d = Math.abs(u - cx); d = Math.min(d, 1 - d); l += p * (1 - T.MathUtils.smoothstep(Math.max(d / sx, Math.abs(v - cy) / sy), .85, 1.05)) }
    const i = (y * ew + x) * 4; room[i] = half(l * 1.02); room[i + 1] = half(l); room[i + 2] = half(l * .97); room[i + 3] = half(1)
  }
  const env = new T.DataTexture(room, ew, eh, T.RGBAFormat, T.HalfFloatType); env.mapping = T.EquirectangularReflectionMapping; env.minFilter = env.magFilter = T.LinearFilter; env.wrapS = T.RepeatWrapping; env.needsUpdate = true
  const reflections = () => { const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(env).texture; pm.dispose() }
  reflections(); scene.environmentRotation.set(Math.PI / 2, 0, 0) // light falls on the side facing you
  // A graphics reset (sleep, GPU switch) wipes generated textures, and three.js can't rebuild this one itself.
  canvas.addEventListener('webglcontextrestored', () => { reflections(); draw() })
  const camera = new T.PerspectiveCamera(26, 1, 10, 600)

  const load = async (url, srgb, flip = false) => { const t = await new T.TextureLoader().loadAsync(url); t.flipY = flip; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t }
  const [gltf, top, bottom, topM, bottomM, shade] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/board3d/encoder.glb'),
    load('/assets/board3d/top.webp', true), load('/assets/board3d/bottom.webp', true), load('/assets/board3d/top-metal.webp'), load('/assets/board3d/bottom-metal.webp'), load('/assets/board3d/shade-top.webp', false, true),
  ])
  const rig = new T.Group(), model = new T.Group(); rig.add(model); scene.add(rig)
  const faces = { top: [top, topM], bottom: [bottom, bottomM] }, paint = { edge: '#a89a5e', m6: '#c9511c', m9: '#d9c796', m11: '#d9b562' }, done = new Map(), HALF = 19.05, v = new T.Vector3()
  shade.channel = 1
  const remake = m => {
    if (!done.has(m)) { const f = faces[m.name]; done.set(m, f
      ? new T.MeshPhysicalMaterial({ map: f[0], metalnessMap: f[1], metalness: 1, roughness: .5, specularIntensity: .5, clearcoat: .25, clearcoatRoughness: .16, color: new T.Color(.8, .8, .8), aoMap: m.name === 'top' ? shade : null })
      : new T.MeshPhysicalMaterial({ color: paint[m.name] || m.color, metalness: m.metalness, roughness: m.metalness > .5 ? .26 : .5, specularIntensity: m.metalness > .5 ? 1 : .55, side: T.DoubleSide })) }
    return done.get(m)
  }
  const parts = new Map()
  for (const node of [...gltf.scene.children]) {
    const holder = new T.Group(); holder.name = node.name; holder.add(node); model.add(holder)
    const box = new T.Box3().setFromObject(holder)
    parts.set(node.name, { holder, box, side: node.name === 'Board' ? 0 : box.getCenter(new T.Vector3()).z > -.8 ? 1 : -1, height: box.max.z - box.min.z })
    node.traverse(o => {
      if (!o.isMesh) return
      o.userData.part = node.name
      if (o.material.name === 'top') { // baked shadows lie flat across the face
        o.updateWorldMatrix(true, false); const p = o.geometry.attributes.position, uv = new Float32Array(p.count * 2)
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); uv[i * 2] = (v.x + HALF) / (2 * HALF); uv[i * 2 + 1] = (v.y + HALF) / (2 * HALF) }
        o.geometry.setAttribute('uv1', new T.BufferAttribute(uv, 2))
      }
      o.material = remake(o.material)
    })
  }
  model.position.z = .8

  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 18, 64, 64, 64); gr.addColorStop(0, 'rgba(110,60,0,.6)'); gr.addColorStop(.55, 'rgba(110,60,0,.26)'); gr.addColorStop(1, 'rgba(110,60,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  const shadow = new T.Mesh(new T.PlaneGeometry(76, 76), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); shadow.renderOrder = -1; // Far enough back that the board can't turn through it
  scene.add(shadow)

  let W = 1, H = 1, wide = true, target = 0, now = 0, turnRate = .006, resetting = false, picked = null, visible = true, queued = false, last = 0
  const fit = () => wide ? Math.min(W * .41, H * .71) : Math.min(W * .68, H * .6) // Board width in pixels at zoom 1
  const near = z => wide || z < 1 ? z : 1 + (z - 1) * .6 // Phones have less room around the board
  const aim = () => { wide ? camera.setViewOffset(W, H, -W * .225, 0, W, H) : camera.setViewOffset(W, H, 0, -H * .04, W, H); camera.updateProjectionMatrix() }
  const resize = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; wide = true
    renderer.setSize(W, H, false); camera.aspect = W / H
    // Keep the board clear of the text: right of it on wide screens, above it on phones.
    aim()
    draw()
  }
  const q = new T.Quaternion(), qa = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1)
  // The visitor's own rotation, applied in screen space on top of the chapter's pose, so drags always follow the pointer.
  const user = new T.Quaternion(), REST = new T.Quaternion()
  const pose = {}, START = { tilt: 0, spin: 0, far: 116, span: 38.1, x: 0, y: 0, light: 1.05, glare: 62 }
  // On the homepage the model waits where its picture is (START) and enter(1) moves it to its place on the page, over GLIDE seconds.
  let inAt = entry && !here ? 0 : 1, inTo = inAt, arrived = null
  const step = dt => { if (inAt !== inTo) inAt = reduced ? inTo : inTo ? Math.min(1, inAt + dt / GLIDE) : Math.max(0, inAt - dt / GLIDE) }
  const landed = () => { if (inAt === inTo && arrived) { arrived(); arrived = null } }
  let turned = false
  const turn = (x, y) => { resetting = false; if (!turned) { turned = true; onTurn?.(true) } user.premultiply(qa.setFromAxisAngle(Y, x)).premultiply(qa.setFromAxisAngle(X, y)).normalize(); draw() }
  function draw() { if (!queued) { queued = true; requestAnimationFrame(frame) } }
  let checked = false
  function frame(t) {
    queued = false; if (!visible) { last = 0; return }
    const dt = last ? Math.min(.05, (t - last) / 1000) : .016; last = t
    const d = target - now; now = reduced || Math.abs(d) < .0005 ? target : now + Math.sign(d) * Math.min(Math.abs(d), dt / .8)
    const k = smooth(clamp(now, 0, 1)); for (const n of KEYS) pose[n] = mix(POSES[0][n], POSES[1][n], k)
    step(dt); const e = ease(inAt), px = fit(); pose.tilt = mix(START.tilt, pose.tilt, e); pose.spin = mix(START.spin, pose.spin, e); pose.flip *= e
    renderer.toneMappingExposure = mix(START.light, 1.35, e); scene.environmentRotation.x = mix(START.glare, 90, e) * RAD // the picture's softer light
    if (resetting) { user.slerp(REST, reduced ? 1 : 1 - Math.exp(-7 * dt)); if (user.angleTo(REST) < .002) { user.identity(); resetting = false } }
    q.copy(user).multiply(qa.setFromAxisAngle(X, pose.tilt * RAD)).multiply(qa.setFromAxisAngle(Z, pose.spin * RAD)).multiply(qa.setFromAxisAngle(Y, pose.flip * RAD))
    rig.quaternion.copy(q)
    turnRate = 3.2 / fit() // Same feel at any size: dragging one board width turns it about 180 degrees
    blend(camera, W, H, e, START, entry, { far: 38.1 / near(pose.zoom) / (2 * Math.tan(13 * RAD)) * (H / px), scale: px * near(pose.zoom) / 38.1, x: W * .725, y: H / 2 }, .85 / .88)
    shadow.position.set(3, -4, -36); shadow.material.opacity = pose.shadow
    renderer.render(scene, camera)
    for (let i = 0; i < 3 && checked && !solid(); i++) renderer.render(scene, camera) // the driver dropped some parts: draw this frame again before it's shown
    if (now !== target || resetting || inAt !== inTo) draw(); else last = 0
    landed()
  }

  const ray = new T.Raycaster(), hitAt = e => {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2), camera)
    return ray.intersectObject(model, true)[0]?.object.userData.part
  }
  function pick(name) {
    if (!name && !picked) return
    if (picked) parts.get(picked).holder.traverse(o => { if (o.userData.base) { o.material.dispose(); o.material = o.userData.base; o.userData.base = null } })
    picked = name && PARTS[name] ? name : null
    if (picked && picked !== 'Board') parts.get(picked).holder.traverse(o => { if (o.isMesh) { o.userData.base = o.material; o.material = o.material.clone(); o.material.emissive = new T.Color('#2f8cff'); o.material.emissiveIntensity = .55 } })
    onPick(picked, picked && PARTS[picked]); draw()
  }
  let down = null
  canvas.addEventListener('pointerdown', e => { if (down) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId) })
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== down?.id) return
    const dx = e.clientX - down.x, dy = e.clientY - down.y
    if (!down.moved) { if (Math.hypot(dx, dy) <= 5) return; down.moved = true; resetting = false; canvas.classList.add('dragging') }
    down.x = e.clientX; down.y = e.clientY
    turn(dx * turnRate, dy * turnRate)
  })
  const up = e => { if (e.pointerId !== down?.id) return; if (!down.moved && e.type === 'pointerup') pick(hitAt(e)); down = null; canvas.classList.remove('dragging') }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('dblclick', () => { pick(null); turned = false; onTurn?.(false); resetting = true; draw() })
  canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); turn(k[0] * 15 * RAD, k[1] * 15 * RAD) } })
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) draw() }).observe(canvas)
  resize(); await renderer.compileAsync(scene, camera); queued = false
  // Some drivers leave holes where parts should be in the first frames. Keep drawing behind the still picture until
  // the big parts really show up (a hole is a see-through pixel), or give up waiting after 8 seconds.
  const gl = renderer.getContext(), px = new Uint8Array(4), at = new T.Vector3()
  let trust = false // skip the check
  const solid = () => trust || ['U1', 'U2', 'J1', 'J2', 'J3', 'J4', 'I1'].every(n => {
    const p = parts.get(n); p.box.getCenter(at); at.z += p.holder.position.z; model.localToWorld(at).project(camera)
    const x = (at.x + 1) / 2 * gl.drawingBufferWidth, y = (at.y + 1) / 2 * gl.drawingBufferHeight
    if (x < 0 || y < 0 || x >= gl.drawingBufferWidth || y >= gl.drawingBufferHeight) return true
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[3] > 200
  })
  await new Promise(ok => {
    const t0 = performance.now(); let good = 0
    const warm = () => {
      frame(performance.now()); good = solid() ? good + 1 : 0; const t = performance.now() - t0
      ;(t > 600 && good > 20) || t > 8000 ? ok() : requestAnimationFrame(warm)
    }; warm()
  })
  for (let ms = 300; ms <= 6000; ms += 300) setTimeout(draw, ms)

  checked = true; trust = direct3d(gl)
  return {
    home() { turned = false; resetting = true; draw() }, // back to its first view

    pick,
    // draws every frame while on() is true, until the big parts have shown up in `need` frames running
    async warm(on = () => true, need = 6, most = 400) { const t0 = performance.now(); let good = 0; while (on() && good < need && performance.now() - t0 < most) { await new Promise(requestAnimationFrame); frame(performance.now()); good = solid() ? good + 1 : 0 } },
    enter(to, atOnce) { inTo = to; if (atOnce) inAt = to; resetting = true; return new Promise(ok => { arrived = ok; draw() }) },
  }
}
