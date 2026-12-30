// Shared by the 3D models: moving an object from the homepage picture's place to its place on the project page
import * as T from 'three'
const RAD = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t
export const GLIDE = 1, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

// True on Windows, where browsers draw WebGL through Direct3D. Reading a pixel back there stalls every frame, so the models only check for missing parts while they load.
export const direct3d = gl => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return /Direct3D|D3D/.test(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) }

// How big a point cloud looks (x/y middle and the longer side, in mm at the object's center) from `far` mm away
export function outline(points, far) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9
  for (const p of points) { const k = far / (far - p.z), x = p.x * k, y = p.y * k; a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y) }
  return { x: (a + c) / 2, y: (b + d) / 2, span: Math.max(c - a, d - b) }
}
export function measure(model, { tilt, spin, far }) {
  const pts = [], m = new T.Matrix4().makeRotationX(tilt * RAD).multiply(new T.Matrix4().makeRotationZ(spin * RAD)), back = new T.Matrix4()
  model.updateWorldMatrix(true, true); back.copy(model.parent.matrixWorld).invert()
  model.traverse(o => { if (o.isMesh) { const p = o.geometry.attributes.position, w = m.clone().multiply(back).multiply(o.matrixWorld); for (let i = 0; i < p.count; i += 2) pts.push(new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(w)) } })
  return outline(pts, far)
}
// Aims the camera. e: 0 on the picture, 1 on the page. start: what measure() found, seen from start.far. page: { far, scale (px per mm), x, y } in canvas pixels.
// The view from the picture always uses the same distance, so the object matches its picture at every window size.
export function blend(camera, W, H, e, start, entry, page, share = 1) {
  let { far, scale, x, y } = page
  if (e < 1) { const s = entry(), k = s.size * share / start.span; far = mix(start.far, far, e); scale = mix(k, scale, e); x = mix(s.x - start.x * k, x, e); y = mix(s.y + start.y * k, y, e) }
  camera.position.z = far; camera.zoom = scale * 2 * Math.tan(camera.fov / 2 * RAD) * far / H
  camera.setViewOffset(W, H, W / 2 - x, H / 2 - y, W, H); camera.updateProjectionMatrix()
}
