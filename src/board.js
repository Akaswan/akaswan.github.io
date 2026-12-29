import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { PARTS } from './parts.js'

const SIDEWAYS = matchMedia('(max-height:500px) and (orientation:landscape)') // Phone on its side; same condition as in style.css
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t
const smooth = t => t * t * (3 - 2 * t)
// tilt: lean back from face-on; flip: turn over; spin: in-plane; zoom: board widths; pan: extra shift right on wide screens; explode, magnet, shadow: 0..1
const POSES = [
  { tilt: -24, flip: 0, spin: -14, zoom: 1, pan: 0, explode: 0, magnet: 0, shadow: 1 },
  { tilt: -58, flip: 0, spin: -38, zoom: 1.05, pan: 0, explode: 0, magnet: 0, shadow: .5 },
  { tilt: -38, flip: 180, spin: 24, zoom: 1.45, pan: .08, explode: 0, magnet: 1, shadow: 0 },
  { tilt: -66, flip: 360, spin: -30, zoom: .82, pan: 0, explode: 1, magnet: 0, shadow: 0 },
  { tilt: 0, flip: 360, spin: 0, zoom: 1.1, pan: 0, explode: 0, magnet: 0, shadow: 0 }, // Square on, like the photo that replaces it
]
const KEYS = Object.keys(POSES[0]), LAST = POSES.length - 1
const BOARD_IN_PHOTO = 1223 / 1400 // Board width as a share of the photo, which has it square and centered

export async function createBoard(canvas, { onPick, photo }) {
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.05
  const scene = new T.Scene()
  const reflections = () => { const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture; pm.dispose() }
  reflections(); scene.environmentIntensity = .5
  // A graphics reset (sleep, GPU switch) wipes generated textures, and three.js can't rebuild this one itself.
  canvas.addEventListener('webglcontextrestored', () => { reflections(); draw() })
  const key = new T.DirectionalLight('#fff6e8', 1.35); key.position.set(-40, 50, 90); scene.add(key)
  scene.add(new T.HemisphereLight('#ffffff', '#9cc4de', .25))
  const rim = new T.DirectionalLight('#dcefff', .4); rim.position.set(60, -50, 60); scene.add(rim)
  const camera = new T.PerspectiveCamera(26, 1, 10, 600)

  const load = async (url, srgb) => { const t = await new T.TextureLoader().loadAsync(url); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t }
  const [gltf, top, bottom, topM, bottomM] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/encoder.glb'),
    load('/models/top.webp', true), load('/models/bottom.webp', true), load('/models/top-metal.webp'), load('/models/bottom-metal.webp'),
  ])
  const rig = new T.Group(), model = new T.Group(); rig.add(model); scene.add(rig)
  const parts = new Map()
  for (const node of [...gltf.scene.children]) {
    const holder = new T.Group(); holder.name = node.name; holder.add(node); model.add(holder)
    const box = new T.Box3().setFromObject(holder)
    parts.set(node.name, { holder, box, side: node.name === 'Board' ? 0 : box.getCenter(new T.Vector3()).z > -.8 ? 1 : -1, height: box.max.z - box.min.z })
    node.traverse(o => {
      if (!o.isMesh) return
      o.userData.part = node.name
      const face = { top: [top, topM], bottom: [bottom, bottomM] }[o.material.name]
      if (face) o.material = new T.MeshPhysicalMaterial({ map: face[0], metalnessMap: face[1], metalness: .8, roughness: .5, clearcoat: .2, clearcoatRoughness: .4 })
    })
  }
  model.position.z = .8

  // Diametric magnet, in front of the sensor on the back face.
  const magnet = new T.Group(), half = (color, start) => new T.Mesh(new T.CylinderGeometry(4, 4, 3, 48, 1, false, start, Math.PI), new T.MeshStandardMaterial({ color, roughness: .35, metalness: .25, side: T.DoubleSide }))
  magnet.add(half('#d23b2e', 0), half('#dfe3e2', Math.PI)); for (const m of magnet.children) m.rotation.x = Math.PI / 2
  rig.add(magnet)
  // Dashed joint axis through magnet, sensor and board.
  const axis = new T.Group(), dash = new T.CylinderGeometry(.22, .22, 2.6, 12), yellow = new T.MeshBasicMaterial({ color: '#ffe564', transparent: true, toneMapped: false })
  for (let z = -34; z <= 14; z += 4) { const m = new T.Mesh(dash, yellow); m.rotation.x = Math.PI / 2; m.position.z = z; axis.add(m) }
  rig.add(axis)

  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 18, 64, 64, 64); gr.addColorStop(0, 'rgba(4,28,46,.75)'); gr.addColorStop(.55, 'rgba(4,28,46,.35)'); gr.addColorStop(1, 'rgba(4,28,46,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  const shadow = new T.Mesh(new T.PlaneGeometry(76, 76), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); shadow.renderOrder = -1; // Far enough back that the board can't turn through it
  scene.add(shadow)

  let W = 1, H = 1, wide = true, target = 0, now = 0, angle = 40, turnRate = .006, resetting = false, picked = null, visible = true, queued = false, last = 0, swing = 0
  const fit = () => wide ? Math.min(W * .41, H * .64) : Math.min(W * .68, H * .35) // Board width in pixels at zoom 1
  const near = z => wide || z < 1 ? z : 1 + (z - 1) * .6 // Phones have less room around the board
  const aim = pan => { wide ? camera.setViewOffset(W, H, -W * (.225 + pan), 0, W, H) : camera.setViewOffset(W, H, 0, H * .23, W, H); camera.updateProjectionMatrix() }
  const resize = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; wide = W > 820 || SIDEWAYS.matches
    renderer.setSize(W, H, false); camera.aspect = W / H
    // Keep the board clear of the text: right of it on wide screens, above it on phones.
    aim(0)
    const size = fit() * near(POSES[LAST].zoom) / BOARD_IN_PHOTO
    photo.style.width = size + 'px'; photo.style.left = (wide ? W * .725 : W / 2) - size / 2 + 'px'; photo.style.top = H * (wide ? .5 : .27) - size / 2 + 'px'
    draw()
  }
  const q = new T.Quaternion(), qa = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1)
  // The visitor's own rotation, applied in screen space on top of the chapter's pose, so drags always follow the pointer.
  const user = new T.Quaternion(), REST = new T.Quaternion()
  const pose = {}
  function draw() { if (!queued) { queued = true; requestAnimationFrame(frame) } }
  function frame(t) {
    queued = false; if (!visible) { last = 0; return }
    const dt = last ? Math.min(.05, (t - last) / 1000) : .016; last = t
    const d = target - now; now = reduced || Math.abs(d) < .0005 ? target : now + d * (1 - Math.exp(-9 * dt))
    const i = Math.min(POSES.length - 2, Math.floor(now)), k = smooth(clamp((now - i - .2) / (i === LAST - 1 ? .42 : .6), 0, 1))
    const built = smooth(clamp((now - LAST + .4) / .22, 0, 1)) // The photo fades in once the board is square on
    for (const n of KEYS) pose[n] = mix(POSES[i][n], POSES[i + 1][n], k)
    if (resetting) { user.slerp(REST, reduced ? 1 : 1 - Math.exp(-9 * dt)); if (user.angleTo(REST) < .002) { user.identity(); resetting = false } }
    if (now > LAST - 2) photo.hidden = false // Starts loading a chapter early
    photo.style.opacity = built; photo.classList.toggle('shown', built > .02)
    q.copy(user).slerp(REST, built).multiply(qa.setFromAxisAngle(X, pose.tilt * RAD)).multiply(qa.setFromAxisAngle(Z, pose.spin * RAD)).multiply(qa.setFromAxisAngle(Y, pose.flip * RAD))
    rig.quaternion.copy(q)
    for (const p of parts.values()) p.holder.position.z = p.side * pose.explode * (p.side > 0 ? 5 + p.height * 1.5 : 14)
    axis.visible = pose.magnet > .01; yellow.opacity = pose.magnet
    magnet.visible = pose.magnet > .01; magnet.position.z = -mix(40, 9, pose.magnet); magnet.rotation.z = -angle * RAD
    // The magnet turns by itself, back and forth like an arm joint, while its chapter is on screen.
    const turning = magnet.visible && !reduced; if (turning) { swing += dt; angle = 40 + 75 * Math.sin(swing * .9) }
    aim(pose.pan); turnRate = 3.2 / fit() // Same feel at any size: dragging one board width turns it about 180 degrees
    camera.position.z = 38.1 / near(pose.zoom) / (2 * Math.tan(13 * RAD)) * (H / fit())
    shadow.position.set(3, -4, -36); shadow.material.opacity = pose.shadow
    renderer.render(scene, camera)
    if (now !== target || turning || resetting) draw(); else last = 0
  }

  const ray = new T.Raycaster(), hitAt = e => {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2), camera)
    return ray.intersectObject(model, true)[0]?.object.userData.part
  }
  function pick(name) {
    if (!name && !picked) return
    if (picked) parts.get(picked).holder.traverse(o => { if (o.userData.base) { o.material.dispose(); o.material = o.userData.base; o.userData.base = null } })
    picked = name && PARTS[name] ? name : null
    if (picked && picked !== 'Board') parts.get(picked).holder.traverse(o => { if (o.isMesh) { o.userData.base = o.material; o.material = o.material.clone(); o.material.emissive = new T.Color('#ffb400'); o.material.emissiveIntensity = .55 } })
    onPick(picked, picked && PARTS[picked]); draw()
  }
  let down = null
  canvas.addEventListener('pointerdown', e => { if (down) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId) })
  canvas.addEventListener('pointermove', e => {
    if (!down) { if (e.pointerType === 'mouse') canvas.classList.toggle('over-part', !!hitAt(e)); return }
    if (e.pointerId !== down.id) return
    const dx = e.clientX - down.x, dy = e.clientY - down.y
    if (!down.moved) { if (Math.hypot(dx, dy) <= 5) return; down.moved = true; resetting = false; canvas.classList.add('dragging') }
    down.x = e.clientX; down.y = e.clientY
    user.premultiply(qa.setFromAxisAngle(Y, dx * turnRate)).premultiply(qa.setFromAxisAngle(X, dy * turnRate)).normalize(); draw()
  })
  const up = e => { if (e.pointerId !== down?.id) return; if (!down.moved && e.type === 'pointerup') pick(hitAt(e)); down = null; canvas.classList.remove('dragging') }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('dblclick', () => { resetting = true; draw() })
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) draw() }).observe(canvas)
  resize(); await renderer.compileAsync(scene, camera); queued = false; draw()

  return {
    // Scrolling eases the visitor's own rotation back out, so each chapter starts from its composed view.
    progress(v) { const moved = Math.abs(v - target); target = clamp(v, 0, POSES.length - 1); const keep = Math.max(0, 1 - moved * 3); user.slerp(REST, 1 - keep); draw() },
    pick,
  }
}
