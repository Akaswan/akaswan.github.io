// The homepage power card, drawn live. It leans with the mouse like the encoder board above it; with touch or reduced motion it stays still.
import * as T from 'three'
import { loadCard, studio, desk, SPIN } from '/card3d.js'

const sec = document.querySelector('.power'), box = document.getElementById('pow'), cv = document.getElementById('pow-gl')
const still = matchMedia('(prefers-reduced-motion:reduce)'), D = Math.PI / 180, TURN = 12, TIP = 10 // most the view moves, in degrees
// started only when the section is near, so it costs nothing on the first screen; without WebGL the photo stands in
new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); start().catch(x => { console.error(x); box.innerHTML = '<img src="/assets/buck.webp" width="2180" height="540" alt="Photo of the 7 V power card">' }) } }, { rootMargin: '150% 0px' }).observe(sec)

async function start() {
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); R.setClearColor(0, 0); R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.35
  const S = new T.Scene(), cam = new T.PerspectiveCamera(22, 1, 10, 1000), relight = studio(R, S), [{ model }, table] = await Promise.all([loadCard(), desk([0, 31, 66])])
  // One mesh per material: drawn as many small parts, some graphics drivers skip a few now and then
  const sets = new Map(), body = new T.Group(), v = new T.Vector3(), nm = new T.Matrix3(); model.updateMatrixWorld(true)
  model.traverse(o => { if (o.isMesh) sets.has(o.material) ? sets.get(o.material).push(o) : sets.set(o.material, [o]) })
  for (const [m, list] of sets) {
    const pos = [], nor = [], uv = [], uv1 = [], idx = []
    for (const o of list) { const { position: p, normal: n, uv: t, uv1: t1 } = o.geometry.attributes, ix = o.geometry.index, a = pos.length / 3; nm.getNormalMatrix(o.matrixWorld)
      for (let k = 0; k < ix.count; k++) idx.push(a + ix.getX(k))
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, k).applyNormalMatrix(nm); nor.push(v.x, v.y, v.z); if (t) uv.push(t.getX(k), t.getY(k)); if (t1) uv1.push(t1.getX(k), t1.getY(k)) } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (uv1.length) g.setAttribute('uv1', new T.Float32BufferAttribute(uv1, 2)); g.setIndex(idx); body.add(new T.Mesh(g, m))
  }
  const rig = new T.Group(); rig.add(body, table); rig.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), SPIN * D)); S.add(rig)

  let W, H, asked = false, last = 0, settle = 0; const to = { x: 0, y: 0 }, at = { x: 0, y: 0 }
  const size = () => { W = sec.clientWidth; H = sec.clientHeight; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H, false); const w = box.offsetWidth, h = box.offsetHeight; cam.aspect = w / h; cam.setViewOffset(w, h, -box.offsetLeft, -box.offsetTop, W, H); ask() }
  function ask() { if (!asked) { asked = true; requestAnimationFrame(frame) } }
  function frame(now) {
    asked = false; const dt = Math.min(.05, (now - last) / 1000); last = now; let more = false
    for (const k of ['x', 'y']) { at[k] += (to[k] - at[k]) * (1 - Math.exp(-dt * 5)); if (Math.abs(to[k] - at[k]) > .0008) more = true; else at[k] = to[k] }
    const az = at.x * TURN * D, el = (46 - at.y * TIP) * D, d = 94
    cam.position.set(d * Math.cos(el) * Math.sin(az), d * Math.sin(el), d * Math.cos(el) * Math.cos(az)); cam.lookAt(0, -1, 0); R.render(S, cam)
    if (more) { ask(); clearTimeout(settle); settle = setTimeout(ask, 200) }
  }
  cv.addEventListener('webglcontextrestored', () => { relight(); ask() })
  await R.compileAsync(S, cam)
  sec.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || still.matches) return; const b = sec.getBoundingClientRect(); to.x = (e.clientX - b.left) / W * 2 - 1; to.y = Math.max(-1, Math.min(1, (e.clientY - b.top) / H * 2 - 1)); ask() })
  sec.addEventListener('pointerleave', () => { to.x = to.y = 0; ask() }); still.addEventListener('change', () => { to.x = to.y = 0; ask() })
  new ResizeObserver(size).observe(box); addEventListener('resize', size); size()
  for (let ms = 100; ms <= 3000; ms += 100) setTimeout(ask, ms); setTimeout(() => sec.classList.add('live'), 120) // some drivers skip parts in the first frames
}
