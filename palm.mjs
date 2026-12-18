import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { writeFileSync } from 'node:fs'
globalThis.FileReader = class {
  async readAsArrayBuffer(b) {
    this.result = await b.arrayBuffer()
    this.onloadend()
  }
}
const p = [],
  c = []
function tri(a, b, d, t) {
  p.push(...a, ...b, ...d)
  for (let j = 0; j < 3; j++) c.push(...t)
}
for (let k = 0; k < 30; k++) {
  const point = (n, i, r) => [
    Math.sin(i * 0.7854) * r + 0.72 * (n / 30) ** 2,
    n * 0.29,
    Math.cos(i * 0.7854) * r,
  ]
  for (let i = 0; i < 8; i++) {
    const a = point(k, i, 0.21),
      b = point(k, i + 1, 0.21),
      d = point(k + 1, i + 1, 0.167),
      e = point(k + 1, i, 0.167)
    tri(a, b, d, [0.24, 0.135, 0.085])
    tri(d, e, a, [0.29, 0.17, 0.092])
  }
}
for (let k = 0; k < 18; k++) {
  const theta = k * 2.4,
    s = Math.sin(theta),
    co = Math.cos(theta),
    r = 3.95 - k * 0.092
  const pt = (u, w, y) => [
    0.72 + s * u * r + co * w,
    8.7 + u * (-2.9 + k * 0.36) + Math.sin(u * 3.14) * 1.32 + y,
    co * u * r - s * w,
  ]
  const col = [0.027 + k * 0.006, 0.115 + k * 0.013, 0.046]
  for (let i = 0; i < 20; i++) {
    let u = i / 20,
      v = u + 0.055
    for (let sign of [-1, 1]) {
      const width = (0.15 + Math.sin(u * 3.14) * 0.39) * sign
      const a = pt(u, 0, 0),
        b = pt(v, 0, 0),
        d = pt(u + 0.135, width, -0.26),
        e = pt(v + 0.122, width, -0.25)
      tri(a, b, e, col)
      tri(a, e, d, col)
    }
  }
}
let tree = new T.Mesh(
  new T.BufferGeometry()
    .setAttribute('position', new T.Float32BufferAttribute(p, 3))
    .setAttribute('color', new T.Float32BufferAttribute(c, 3)),
  new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
)
tree.geometry.computeVertexNormals()
writeFileSync(
  'public/palm.glb',
  new Uint8Array(await new GLTFExporter().parseAsync(tree, { binary: true })),
)
// A small silhouette mesh for distant groves and lower GPU presets.
p.length = c.length = 0
for (let k = 0; k < 4; k++) {
  const pt = (a, y) => [Math.sin(a * 1.571) * 0.18 + y * 0.055, y, Math.cos(a * 1.571) * 0.18]
  tri(pt(k, 0), pt(k + 1, 0), pt(k, 8.7), [0.24, 0.135, 0.08])
  tri(pt(k + 1, 0), pt(k + 1, 8.7), pt(k, 8.7), [0.32, 0.18, 0.1])
}
for (let i = 0; i < 11; i++) {
  const s = Math.sin(i * 2.4),
    co = Math.cos(i * 2.4),
    f = (u, w) => [
      0.5 + s * 3.58 * u - w * co,
      8.7 + u * (i * 0.47 - 2.6) + Math.sin(u * 3.14) * 1.04,
      co * 3.58 * u + w * s,
    ],
    t = [0.055, 0.13 + i * 0.017, 0.05]
  const a = f(0.53, -0.58),
    b = f(0.53, 0.58)
  tri(f(0, 0), a, b, t)
  tri(a, b, f(1, 0), t)
}
tree.geometry = new T.BufferGeometry()
  .setAttribute('position', new T.Float32BufferAttribute(p, 3))
  .setAttribute('color', new T.Float32BufferAttribute(c, 3))
tree.geometry.computeVertexNormals()
writeFileSync(
  'public/grove.glb',
  new Uint8Array(await new GLTFExporter().parseAsync(tree, { binary: true })),
)
