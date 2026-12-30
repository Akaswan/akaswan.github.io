// The homepage encoder board, drawn live. It leans with the mouse and levels out when the mouse leaves; with touch or reduced motion it stays still.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const sec = document.querySelector('.enc'), box = document.getElementById('board'), cv = document.getElementById('enc-gl');
const still = matchMedia('(prefers-reduced-motion:reduce)'), D = Math.PI / 180;
const TURN = 16, TIP = 11; // most the view moves, in degrees
// without WebGL a picture stands in
start().catch(e => { console.error(e); box.innerHTML = '<img src="/assets/encoder-still.webp" width="2001" height="1641" alt="The encoder board">'; });

async function start() {
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.setClearColor(0, 0); R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.35;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 10, 400);

  // a small studio: a big soft box, a strip and a low fill in a dim room
  const ew = 512, eh = 256, px = new Uint16Array(ew * eh * 4), half = THREE.DataUtils.toHalfFloat;
  const boxes = [[.5, .8, .12, .12, 9], [.62, .66, .05, .22, 3], [.36, .56, .1, .06, 1.2]];
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) {
    const u = x / ew, v = y / eh; let l = .3 + .12 * v;
    for (const [cx, cy, sx, sy, p] of boxes) { let d = Math.abs(u - cx); d = Math.min(d, 1 - d); l += p * (1 - THREE.MathUtils.smoothstep(Math.max(d / sx, Math.abs(v - cy) / sy), .85, 1.05)); }
    const i = (y * ew + x) * 4; px[i] = half(l * 1.02); px[i + 1] = half(l); px[i + 2] = half(l * .97); px[i + 3] = half(1);
  }
  const env = new THREE.DataTexture(px, ew, eh, THREE.RGBAFormat, THREE.HalfFloatType); env.mapping = THREE.EquirectangularReflectionMapping; env.minFilter = env.magFilter = THREE.LinearFilter; env.wrapS = THREE.RepeatWrapping; env.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromEquirectangular(env).texture; env.dispose();

  const TL = new THREE.TextureLoader(), tex = (u, srgb, flip = false) => TL.loadAsync('/assets/board3d/' + u).then(t => { t.flipY = flip; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; });
  const [g, top, bot, topM, botM, shade, desk] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/board3d/encoder.glb'),
    tex('top.webp', 1), tex('bottom.webp', 1), tex('top-metal.webp'), tex('bottom-metal.webp'), tex('shade-top.webp', 0, true), tex('shade-desk.webp', 0, true)]);
  const board = g.scene, HALF = 19.05; board.updateMatrixWorld(true);
  const faces = { top: [top, topM], bottom: [bot, botM] }, paint = { edge: '#a89a5e', m6: '#c9511c', m9: '#d9c796', m11: '#d9b562' }, done = new Map();
  shade.channel = 1;
  const remake = m => {
    if (done.has(m)) return done.get(m);
    const f = faces[m.name], n = f
      ? new THREE.MeshPhysicalMaterial({ map: f[0], metalnessMap: f[1], metalness: 1, roughness: .5, specularIntensity: .5, clearcoat: .25, clearcoatRoughness: .16, color: new THREE.Color(.8, .8, .8), aoMap: m.name === 'top' ? shade : null })
      : new THREE.MeshPhysicalMaterial({ color: paint[m.name] || m.color, metalness: m.metalness, roughness: m.metalness > .5 ? .26 : .5, specularIntensity: m.metalness > .5 ? 1 : .55, side: THREE.DoubleSide });
    done.set(m, n); return n;
  };
  // One mesh per material, in plain floats. Drawn as 94 separate parts, some graphics drivers skip a few now and then.
  const sets = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), body = new THREE.Group();
  board.traverse(o => { if (o.isMesh) { const m = remake(o.material); sets.has(m) ? sets.get(m).push(o) : sets.set(m, [o]); } });
  for (const [m, list] of sets) {
    let nv = 0, ni = 0; for (const { geometry: q } of list) { nv += q.attributes.position.count; ni += q.index ? q.index.count : q.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), uv1 = new Float32Array(nv * 2), idx = new Uint32Array(ni); let a = 0, b = 0;
    for (const o of list) {
      const { position: p, normal: n, uv: t } = o.geometry.attributes, ix = o.geometry.index; nm.getNormalMatrix(o.matrixWorld);
      for (let k = 0, c = ix ? ix.count : p.count; k < c; k++) idx[b++] = a + (ix ? ix.getX(k) : k);
      for (let k = 0; k < p.count; k++, a++) {
        v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).toArray(pos, a * 3);
        uv1[a * 2] = (v.x + HALF) / (2 * HALF); uv1[a * 2 + 1] = (v.y + HALF) / (2 * HALF); // baked shadows lie flat across the face
        v.fromBufferAttribute(n, k).applyNormalMatrix(nm).toArray(nor, a * 3);
        if (t) { uv[a * 2] = t.getX(k); uv[a * 2 + 1] = t.getY(k); }
      }
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (faces.top[0] === m.map || faces.bottom[0] === m.map) { q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); }
    q.setIndex(new THREE.BufferAttribute(idx, 1)); body.add(new THREE.Mesh(q, m));
  }
  const table = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: desk } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D m;varying vec2 u;void main(){float a=max(0.,1.-texture2D(m,u).r-.03)*.93*(1.-smoothstep(.2,.46,length(u-.5)));gl_FragColor=vec4(vec3(90.,48.,0.)/255.,a);}' }));
  table.position.z = -4.8; table.renderOrder = -1;
  const rig = new THREE.Group(); rig.add(body, table); body.position.z += .8; table.position.z += .8;
  rig.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -28 * D)); S.add(rig);

  // frame the board in its box, but let it draw across the whole section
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
    const az = at.x * TURN * D, el = (50 - at.y * TIP) * D, d = 122;
    cam.position.set(d * Math.cos(el) * Math.sin(az), d * Math.sin(el), d * Math.cos(el) * Math.cos(az)); cam.lookAt(0, 0, 0); R.render(S, cam);
    if (more) { ask(); clearTimeout(settle); settle = setTimeout(ask, 200); } // one more draw once it stops, in case the driver skipped something
  }
  await R.compileAsync(S, cam); [top, bot, topM, botM, shade, desk].forEach(t => R.initTexture(t));
  sec.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || still.matches) return; const b = sec.getBoundingClientRect(); to.x = (e.clientX - b.left) / W * 2 - 1; to.y = Math.max(-1, Math.min(1, (e.clientY - b.top) / H * 2 - 1)); ask(); });
  sec.addEventListener('pointerleave', () => { to.x = to.y = 0; ask(); });
  still.addEventListener('change', () => { to.x = to.y = 0; ask(); });
  new ResizeObserver(size).observe(box); addEventListener('resize', size); size();
  // some drivers skip parts in the odd frame, so draw a few more before and after it appears
  for (let ms = 100; ms <= 3000; ms += 100) setTimeout(ask, ms); setTimeout(() => sec.classList.add('live'), 120);
}
