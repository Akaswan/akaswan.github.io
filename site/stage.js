import * as THREE from 'three';

const $ = id => document.getElementById(id), root = document.documentElement;
// The homepage's 3D: the building map in the mesh section.
const still = matchMedia('(prefers-reduced-motion:reduce)');
const cv = $('gl'), view = $('view');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const out = x => 1 - Math.pow(1 - clamp(x), 4);

let R;
try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
catch { root.classList.add('no-gl'); }
if (R) start().catch(e => { console.error(e); root.classList.add('no-gl'); });

async function start() {
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.NeutralToneMapping;
  const navy = new THREE.Color('#001f42');
  const cam = new THREE.PerspectiveCamera(26, 1, 1, 600); cam.up.set(0, 0, 1);

  const [mesh, walls] = await Promise.all([fetch('/assets/mesh-data.json').then(r => r.json()), new THREE.TextureLoader().loadAsync('/assets/mesh-walls.webp')]);

  /* ---------- the building floor ---------- */
  const S2 = new THREE.Scene(); S2.background = navy.clone();
  S2.add(new THREE.HemisphereLight('#ffffff', '#5b86b8', 2.1));
  const key = new THREE.DirectionalLight('#fff', 2.2); key.position.set(-30, -50, 60); S2.add(key);
  const [x0, x1, y0, y1] = mesh.extent, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  walls.colorSpace = THREE.SRGBColorSpace; walls.anisotropy = 16;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ map: walls, transparent: true, color: '#7fa6cf', opacity: .75, toneMapped: false })); S2.add(wall);
  const N = mesh.cells.C.length, box = new THREE.BoxGeometry(.86, .86, 1); box.translate(0, 0, .5);
  const bars = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: .75 }), N); bars.frustumCulled = false; S2.add(bars);
  const weak = new THREE.Color('#2f6fae'), strong = new THREE.Color('#cfe8ff'), relay = new THREE.Color('#ffc91f');
  const data = {};
  for (const k of 'ABC') {
    const [nx, ny] = mesh.nodes[k];
    data[k] = mesh.cells[k].map(([x, y, rssi, loss, ms, route]) => {
      const q = rssi == null ? 0 : clamp((rssi + 84) / 54), direct = route === 'direct';
      return { x, y, rssi, loss, ms, route, h: rssi == null ? .12 : .4 + q * 7.4, col: direct ? weak.clone().lerp(strong, q) : relay, d: Math.hypot(x - nx, y - ny) / 62 };
    });
  }
  const curH = new Float32Array(N), curC = Array.from({ length: N }, () => weak.clone());
  let node = 'C', waveAt = -1, from = curH.slice(), fromC = curC.map(c => c.clone());
  const posts = {};
  for (const k of 'ABC') { const m = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1, 12), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false })); m.rotation.x = Math.PI / 2; const [x, y] = mesh.nodes[k]; m.scale.y = 11.5; m.position.set(x - cx, y - cy, 5.75); S2.add(m); posts[k] = m; }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3();
  function layBars(now) {
    const t = waveAt < 0 ? 0 : still.matches ? 9 : (now - waveAt) / 1000; let busy = false;
    data[node].forEach((d, i) => {
      const e = out((t - d.d * 1.1) / .75); if (e < 1) busy = true;
      curH[i] = mix(from[i], d.h, e); curC[i].copy(fromC[i]).lerp(d.col, e);
      M.compose(P.set(d.x - cx, d.y - cy, 0), Q, Z.set(1, 1, Math.max(.02, curH[i]))); bars.setMatrixAt(i, M); bars.setColorAt(i, curC[i]);
    });
    bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true; bars.boundingSphere = null;
    return busy && waveAt >= 0;
  }
  function wave() { from = curH.slice(); fromC = curC.map(c => c.clone()); waveAt = performance.now(); laying = true; ask(); }
  let laying = true;
  document.querySelectorAll('.switch button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.n === node) return; node = b.dataset.n;
    document.querySelectorAll('.switch button').forEach(x => x.setAttribute('aria-pressed', x === b));
    marks(); hideTip(); wave();
  }));
  const pins = [...document.querySelectorAll('.pins i')], marks = () => pins.forEach(p => p.classList.toggle('on', p.dataset.node === node)); marks();

  /* ---------- camera ---------- */
  // az/el in degrees, d distance, target, sx/sy shift the picture on screen (fraction of the view)
  const MAP = { az: -112, el: 40, d: 158, x: 0, y: 0, z: 0, sx: .2, sy: -.02 };
  let W, H;
  function size() { W = view.clientWidth; H = view.clientHeight; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H, false); cam.aspect = W / H; ask(); }
  const spin = { az: 0, el: 0 }, ptr = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
  function aim(k, free) {
    const fit = Math.max(1, 1.6 / (W / H)), d = k.d * fit;
    const az = (k.az + (spin.az + lean.x * 5) * free) * Math.PI / 180, el = clamp(k.el + (spin.el + lean.y * 3) * free, 4, 89.5) * Math.PI / 180;
    cam.position.set(k.x + d * Math.cos(el) * Math.cos(az), k.y + d * Math.cos(el) * Math.sin(az), k.z + d * Math.sin(el));
    cam.lookAt(k.x, k.y, k.z); cam.setViewOffset(W, H, -k.sx * W, -k.sy * H, W, H); cam.updateMatrixWorld();
  }
  const v = new THREE.Vector3(), scr = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };

  /* ---------- frame ---------- */
  // screens scrolled past the top of the section; negative while it is still coming up
  const stage = $('stage'), where = () => -stage.getBoundingClientRect().top / innerHeight, near = () => { const w = where(); return w > -1.1 && w < 1.1; };
  let settle = 0, asked = false, last = 0, risen = false;
  function ask() { if (!asked) { asked = true; requestAnimationFrame(frame); } }
  function frame(now) {
    asked = false; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let more = false;
    if (!near()) return;
    if (!still.matches) for (const a of ['x', 'y']) { lean[a] += (ptr[a] - lean[a]) * (1 - Math.exp(-dt * 6)); if (Math.abs(ptr[a] - lean[a]) > .002) more = true; }
    if (!risen && where() > -.55) { risen = true; wave(); } // the bars rise once, when the map is about half in view
    if (laying) { laying = layBars(now); if (laying) more = true; }
    aim(MAP, .7); R.render(S2, cam);
    for (const p of pins) { const [nx, ny] = mesh.nodes[p.dataset.node], [x, y] = scr(nx - cx, ny - cy, 11.5); p.style.transform = `translate(${x}px,${y}px)`; }
    $('pins').style.opacity = 1;
    if (more) { ask(); clearTimeout(settle); settle = setTimeout(ask, 250); } // one more draw once things stop
  }

  /* ---------- input ---------- */
  const ray = new THREE.Raycaster(), tip = $('tip'), m2 = new THREE.Vector2();
  const hideTip = () => tip.style.opacity = 0;
  let drag = null;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: spin.az, el: spin.el }; cv.setPointerCapture(e.pointerId); cv.classList.add('grab'); hideTip(); });
  const drop = () => { drag = null; cv.classList.remove('grab'); };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  cv.addEventListener('pointermove', e => {
    if (drag) { spin.az = drag.az - (e.clientX - drag.x) * .3; spin.el = clamp(drag.el + (e.clientY - drag.y) * .2, -30, 40); ask(); return; }
    const b = cv.getBoundingClientRect(); m2.set((e.clientX - b.left) / W * 2 - 1, 1 - (e.clientY - b.top) / H * 2);
    ray.setFromCamera(m2, cam); const hit = ray.intersectObject(bars)[0]; if (!hit) return hideTip();
    const d = data[node][hit.instanceId];
    tip.innerHTML = `<b>${d.rssi == null ? 'No signal reading' : d.rssi.toFixed(0).replace('-', '−') + ' dBm'}</b><br>${d.route === 'direct' ? 'Direct to ' + node : `Through ${d.route} to ${node}`}`;
    const x = e.clientX - b.left; tip.style.transform = `translate(${Math.min(x + 16, W - 190)}px,${e.clientY - b.top - 58}px)`; tip.style.opacity = 1;
  });
  cv.addEventListener('pointerleave', hideTip);
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !near()) return; ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; ask(); }, { passive: true });
  addEventListener('scroll', () => { hideTip(); ask(); }, { passive: true });
  addEventListener('resize', size); still.addEventListener('change', ask);
  layBars(0); await R.compileAsync(S2, cam);
  R.initTexture(walls); size();
  // some drivers drop parts from the first frames, so keep drawing for a moment after loading
  const t0 = performance.now(), warm = () => { ask(); if (performance.now() - t0 < 2500) requestAnimationFrame(warm); }; warm();
  for (let ms = 2800; ms <= 10000; ms += 300) setTimeout(ask, ms);
}
