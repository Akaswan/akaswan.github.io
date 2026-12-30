// The homepage macropad, pulled apart and drawn live. It leans with the mouse like the encoder board (board-live.js) and levels out when the mouse leaves.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const sec = document.querySelector('.macro'), box = document.getElementById('pad'), cv = document.getElementById('pad-gl');
const still = matchMedia('(prefers-reduced-motion:reduce)'), D = Math.PI / 180;
const TURN = 16, TIP = 11, EL = 27, DIST = 520; // most the view moves, resting height (degrees), distance (mm)
const LIFT = { bottom: -46, pcb: -14, switch: 6, top: 34, oled: 62, cap: 80, knob: 80 }; // how far each layer floats, mm
// without WebGL a picture stands in
start().catch(e => { console.error(e); box.innerHTML = '<img src="/macropad/inside.webp" alt="The macropad pulled apart">'; });

async function start() {
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.setClearColor(0, 0); R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 50, 1200);

  // the same small studio as the encoder board, plus one light that casts the layers' shadows on each other
  const ew = 512, eh = 256, px = new Uint16Array(ew * eh * 4), half = THREE.DataUtils.toHalfFloat;
  const boxes = [[.5, .8, .12, .12, 6], [.62, .66, .05, .22, 3], [.36, .56, .1, .06, 1.2]];
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) {
    const u = x / ew, v = y / eh; let l = .3 + .12 * v;
    for (const [cx, cy, sx, sy, p] of boxes) { let d = Math.abs(u - cx); d = Math.min(d, 1 - d); l += p * (1 - THREE.MathUtils.smoothstep(Math.max(d / sx, Math.abs(v - cy) / sy), .85, 1.05)); }
    const i = (y * ew + x) * 4; px[i] = half(l * 1.02); px[i + 1] = half(l); px[i + 2] = half(l * .97); px[i + 3] = half(1);
  }
  const env = new THREE.DataTexture(px, ew, eh, THREE.RGBAFormat, THREE.HalfFloatType); env.mapping = THREE.EquirectangularReflectionMapping; env.minFilter = env.magFilter = THREE.LinearFilter; env.wrapS = THREE.RepeatWrapping; env.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromEquirectangular(env).texture; env.dispose();
  const sun = new THREE.DirectionalLight('#fff', 1.7); sun.position.set(-110, 260, 130); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 60, far: 520 }); sun.shadow.radius = 4; sun.shadow.normalBias = .3; S.add(sun);

  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/macropad3d/macropad.glb');
  for (const n of scene.children) n.position.z += LIFT[n.name.replace(/\d+$/, '')] ?? 0;
  scene.updateMatrixWorld(true);
  // One mesh per material, in plain floats: drawn as many separate parts, some graphics drivers skip a few now and then.
  const sets = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), rig = new THREE.Group();
  scene.traverse(o => { if (o.isMesh) { const k = o.material.name; sets.has(k) ? sets.get(k).push(o) : sets.set(k, [o]); } });
  for (const list of sets.values()) {
    let nv = 0, ni = 0; for (const { geometry: q } of list) { nv += q.attributes.position.count; ni += q.index.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni); let a = 0, b = 0;
    for (const o of list) {
      const { position: p, normal: n } = o.geometry.attributes, ix = o.geometry.index; nm.getNormalMatrix(o.matrixWorld);
      for (let k = 0; k < ix.count; k++) idx[b++] = a + ix.getX(k);
      for (let k = 0; k < p.count; k++, a++) { v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).toArray(pos, a * 3); v.fromBufferAttribute(n, k).applyNormalMatrix(nm).toArray(nor, a * 3); }
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); q.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(q, list[0].material); m.castShadow = m.receiveShadow = true; rig.add(m);
  }
  rig.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 32 * D)); S.add(rig);

  // frame it in its box, but let it draw across the whole section
  let W, H;
  const size = () => {
    W = sec.clientWidth; H = sec.clientHeight; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H, false);
    const w = box.offsetWidth, h = box.offsetHeight; cam.aspect = w / h; cam.setViewOffset(w, h, -box.offsetLeft, -box.offsetTop, W, H); ask();
  };
  const to = { x: 0, y: 0 }, at = { x: 0, y: 0 }; let asked = false, last = 0, settle = 0;
  function ask() { if (!asked) { asked = true; requestAnimationFrame(frame); } }
  function frame(now) {
    asked = false; const dt = Math.min(.05, (now - last) / 1000); last = now; let more = false;
    for (const k of ['x', 'y']) { at[k] += (to[k] - at[k]) * (1 - Math.exp(-dt * 5)); if (Math.abs(to[k] - at[k]) > .0008) more = true; else at[k] = to[k]; }
    const az = at.x * TURN * D, el = (EL - at.y * TIP) * D;
    cam.position.set(DIST * Math.cos(el) * Math.sin(az), 22 + DIST * Math.sin(el), DIST * Math.cos(el) * Math.cos(az)); cam.lookAt(0, 22, 0); R.render(S, cam);
    if (more) { ask(); clearTimeout(settle); settle = setTimeout(ask, 200); }
  }
  await R.compileAsync(S, cam);
  sec.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || still.matches) return; const b = sec.getBoundingClientRect(); to.x = (e.clientX - b.left) / W * 2 - 1; to.y = Math.max(-1, Math.min(1, (e.clientY - b.top) / H * 2 - 1)); ask(); });
  sec.addEventListener('pointerleave', () => { to.x = to.y = 0; ask(); });
  still.addEventListener('change', () => { to.x = to.y = 0; ask(); });
  new ResizeObserver(size).observe(box); addEventListener('resize', size); size();
  for (let ms = 100; ms <= 3000; ms += 100) setTimeout(ask, ms); setTimeout(() => sec.classList.add('live'), 120);
}
