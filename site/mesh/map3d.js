// The mesh map in 3D, as in the homepage picture. enter(1) tips it flat, sinks the bars and lands it square for square on the page's own map.
import * as T from 'three'
import { blend, ease, outline, GLIDE } from '/transitions/place.js?v=40'
const RAD = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), POST = 13

export async function createMap(root, D, entry, landed) {
  const quick = matchMedia('(prefers-reduced-motion:reduce)').matches, svg = root.querySelector('#map'), lead = root.querySelector('.hero')
  const wrap = document.createElement('div'); wrap.className = 'map3d'; const cv = document.createElement('canvas'); wrap.append(cv); lead.style.position = 'relative'; lead.append(wrap)
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setPixelRatio(Math.min(devicePixelRatio, 2))
  const S = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 10, 3000), rig = new T.Group(), turn = new T.Group(); rig.add(turn); S.add(rig)
  const [x0, x1, y0, y1] = D.extent, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, at = { value: 0 }, START = { tilt: -35, spin: -40, far: 210 }
  // floor scan: amber on the yellow page, slate on the navy one
  const walls = await new T.TextureLoader().loadAsync('/assets/mesh-walls.webp'); walls.anisotropy = 16
  const floor = new T.Mesh(new T.PlaneGeometry(x1 - x0, y1 - y0), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: walls }, e: at }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D m;uniform float e;varying vec2 u;void main(){gl_FragColor=vec4(mix(vec3(.80,.56,0.),vec3(.34,.46,.6),e),texture2D(m,u).a*mix(.95,.75,e));}' }))
  floor.position.z = -.06; turn.add(floor)
  // one bar per square: height is signal to C; navy or white becomes the page's blue or yellow
  const cells = D.cells.C, box = new T.BoxGeometry(.86, .86, 1); box.translate(0, 0, .5)
  const g = new T.InstancedBufferGeometry(); g.index = box.index; g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal); g.instanceCount = cells.length
  const pos = [], hue = [], end = [], pts = [], tm = new T.Matrix4().makeRotationX(START.tilt * RAD).multiply(new T.Matrix4().makeRotationZ(START.spin * RAD)), point = (x, y, z) => pts.push(new T.Vector3(x, y, z).applyMatrix4(tm))
  for (const [x, y, rssi, , , route] of cells) { const q = rssi == null ? 0 : Math.min(1, Math.max(0, (rssi + 84) / 54)), h = rssi == null ? .5 : 1 + q * 9, direct = route === 'direct'
    pos.push(x - mx, y - my, h); hue.push(...(direct ? [mix(.05, 0, q), mix(.24, .13, q), mix(.44, .27, q)] : [1, 1, 1])); end.push(...hex(direct ? '#7fb2ea' : '#ffc91f')); point(x - mx, y - my, 0); point(x - mx, y - my, h) }
  const inst = (n, a) => g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(a), 3)); inst('spot', pos); inst('hue', hue); inst('last', end)
  const bars = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { e: at }, vertexShader: 'attribute vec3 spot,hue,last;uniform float e;varying vec3 c;void main(){vec3 p=position;p.z*=max(.03,spot.z*(1.-e));p.xy+=spot.xy;vec3 n=normalize(mat3(modelMatrix)*normal);float l=.5+.5*max(0.,dot(n,normalize(vec3(-.5,.45,.75))));c=mix(hue*l+vec3(.03,.06,.1)*(1.-l),last,e);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}' })); bars.frustumCulled = false; turn.add(bars)
  const pins = 'ABC'.split('').map(k => { const [x, y] = D.nodes[k], post = new T.Mesh(new T.CylinderGeometry(.2, .2, 1, 16), new T.MeshBasicMaterial({ color: '#001f42' })); post.rotation.x = Math.PI / 2; turn.add(post)
    const el = document.createElement('i'); el.textContent = k; wrap.append(el); point(x - mx, y - my, POST + 3); return { k, x: x - mx, y: y - my, post, el } })
  Object.assign(START, outline(pts, START.far)); let W = 1, H = 1, now = landed ? 1 : 0, to = now, arrived = null, last = 0, asked = false
  const size = () => { W = wrap.clientWidth; H = wrap.clientHeight; R.setSize(W, H, false); cam.aspect = W / H; ask() }, v = new T.Vector3()
  const tint = (a, b, e) => `rgb(${hex(a).map((c, i) => mix(c, hex(b)[i], e) * 255 | 0)})`
  function ask() { if (!asked) { asked = true; requestAnimationFrame(frame) } }
  function frame(t) {
    asked = false; const dt = last ? Math.min(.05, (t - last) / 1000) : .016; last = t
    if (now !== to) now = quick ? to : to ? Math.min(1, now + dt / GLIDE) : Math.max(0, now - dt / GLIDE)
    const e = ease(now); at.value = e; rig.rotation.x = mix(START.tilt, 0, e) * RAD; turn.rotation.z = mix(START.spin, 0, e) * RAD
    // where the page's own map is: one of its units is one metre
    const m = svg.getScreenCTM(), b = wrap.getBoundingClientRect(), scale = m.a, k = mix(entry().size / START.span, scale, e)
    blend(cam, W, H, e, START, entry, { far: 210, scale, x: m.a * (mx + 9) + m.e - b.left, y: m.d * (40 - my) + m.f - b.top })
    for (const p of pins) { const h = Math.max(.01, POST * (1 - e)); p.post.scale.y = h; p.post.position.set(p.x, p.y, h / 2); p.post.visible = e < .98 }
    S.updateMatrixWorld(true); cam.updateMatrixWorld()
    for (const p of pins) { v.set(p.x, p.y, POST * (1 - e)).applyMatrix4(turn.matrixWorld).project(cam); const r = mix(entry().size * .034, 1.74 * scale, e), c = p.k === 'C'
      p.el.style.cssText = `width:${2 * r}px;height:${2 * r}px;font-size:${mix(r * 1.2, 1.9 * scale, e)}px;border-width:${mix(r * .2, .28 * scale, e)}px;transform:translate(${(v.x + 1) / 2 * W - r}px,${(1 - v.y) / 2 * H - r - mix(r * .6, 0, e)}px);background:${tint('#ffffff', c ? '#ffffff' : '#001f42', e)};color:${tint('#001f42', c ? '#001f42' : '#ffffff', e)};border-color:${tint('#001f42', '#ffffff', e)}` }
    R.render(S, cam); if (now !== to) ask(); else { last = 0; if (arrived) { arrived(); arrived = null } }
  }
  const warm = async (on = () => true, need = 6) => { for (let i = 0; i < need && on(); i++) { await new Promise(requestAnimationFrame); frame(performance.now()) } }
  new ResizeObserver(size).observe(wrap); size(); await R.compileAsync(S, cam); await warm(undefined, 20)
  return { warm, show: on => wrap.classList.toggle('ready', on), enter(x, atOnce) { to = x; if (atOnce) now = x; return new Promise(ok => { arrived = ok; ask() }) }, settle: on => wrap.classList.toggle('done', on), late: [svg] }
}
