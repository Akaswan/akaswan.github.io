// The 7 V power card in 3D, shared by the homepage and /power/: its studio light, materials and parts. Built by tools/power-model.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export const HALF = [40.386, 10.037], DESK = { z: -13, x: 90, y: 67.5 }, SPIN = 9 // half the card and half the desk, mm; the turn the shadows were baked at, degrees
export const BOXES = [[.5, .8, .12, .12, 9], [.62, .66, .05, .22, 3], [.36, .56, .1, .06, 1.2]] // a big soft box, a strip and a low fill

export function studio(renderer, scene) {
  const w = 512, h = 256, px = new Uint16Array(w * h * 4), half = T.DataUtils.toHalfFloat
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h; let l = .3 + .12 * v
    for (const [cx, cy, sx, sy, p] of BOXES) { let d = Math.abs(u - cx); d = Math.min(d, 1 - d); l += p * (1 - T.MathUtils.smoothstep(Math.max(d / sx, Math.abs(v - cy) / sy), .85, 1.05)) }
    const i = (y * w + x) * 4; px[i] = half(l * 1.02); px[i + 1] = half(l); px[i + 2] = half(l * .97); px[i + 3] = half(1)
  }
  const env = new T.DataTexture(px, w, h, T.RGBAFormat, T.HalfFloatType); env.mapping = T.EquirectangularReflectionMapping; env.minFilter = env.magFilter = T.LinearFilter; env.wrapS = T.RepeatWrapping; env.needsUpdate = true
  const make = () => { const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(env).texture; pm.dispose() }
  make(); return make // call again after a graphics reset
}

const A = '/assets/power3d/'
export const texture = async (file, { srgb, flip = false } = {}) => { const t = await new T.TextureLoader().loadAsync(A + file); t.flipY = flip; t.anisotropy = 16; if (srgb) t.colorSpace = T.SRGBColorSpace; return t }

export async function loadCard({ shade = true } = {}) {
  const [gltf, top, bottom, topM, bottomM, mark, ao] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(A + 'power-card.glb'),
    texture('top.webp', { srgb: true }), texture('bottom.webp', { srgb: true }), texture('top-metal.webp'), texture('bottom-metal.webp'), texture('mark.webp', { srgb: true }), shade ? texture('shade-top.webp', { flip: true }) : null])
  const faces = { top: [top, topM], bottom: [bottom, bottomM] }, done = new Map(), v = new T.Vector3()
  if (ao) ao.channel = 1
  const remake = m => {
    if (!done.has(m)) { const f = faces[m.name], metal = m.metalness > .5
      done.set(m, f ? new T.MeshPhysicalMaterial({ map: f[0], metalnessMap: f[1], metalness: 1, roughness: .5, specularIntensity: .5, clearcoat: .25, clearcoatRoughness: .16, color: new T.Color(.8, .8, .8), aoMap: m.name === 'top' ? ao : null })
        : m.name === 'mark' ? new T.MeshStandardMaterial({ map: mark, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })
        : new T.MeshPhysicalMaterial({ color: m.color, metalness: m.metalness, roughness: metal ? .26 : m.name === 'core' ? .72 : .5, specularIntensity: metal ? 1 : .55, side: T.DoubleSide })) }
    return done.get(m)
  }
  const model = new T.Group(), parts = new Map()
  for (const node of [...gltf.scene.children]) {
    const holder = new T.Group(); holder.name = node.name; holder.add(node); model.add(holder)
    parts.set(node.name, { holder, box: new T.Box3().setFromObject(holder) })
    node.traverse(o => { if (!o.isMesh) return
      o.userData.part = node.name; o.userData.mat = o.material.name
      if (o.material.name === 'top') { // the baked shadows lie flat across the face
        o.updateWorldMatrix(true, false); const p = o.geometry.attributes.position, uv = new Float32Array(p.count * 2)
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); uv[i * 2] = (v.x + HALF[0]) / (2 * HALF[0]); uv[i * 2 + 1] = (v.y + HALF[1]) / (2 * HALF[1]) }
        o.geometry.setAttribute('uv1', new T.BufferAttribute(uv, 2)) }
      o.material = remake(o.material) })
  }
  return { model, parts }
}

// A card standing on its pins: the shadow under it, tinted for the page behind
export async function desk(rgb) {
  const m = new T.Mesh(new T.PlaneGeometry(DESK.x * 2, DESK.y * 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: await texture('shade-desk.webp', { flip: true }) }, c: { value: new T.Vector3(...rgb).divideScalar(255) } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D m;uniform vec3 c;varying vec2 u;void main(){vec2 e=abs(u-.5);float a=max(0.,1.-texture2D(m,u).r-.03)*.93*(1.-smoothstep(.3,.49,max(e.x,e.y)));gl_FragColor=vec4(c,a);}' }))
  m.position.z = DESK.z; m.renderOrder = -1; return m
}
