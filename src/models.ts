import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const materials = new Map<string, T.Material>()
export function mat(color: number, shine = false, lit = false) {
  const key = color + '_' + shine + lit
  if (!materials.has(key))
    materials.set(
      key,
      lit
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({
            color,
            roughness: shine ? 0.24 : 0.76,
            metalness: shine ? 0.32 : 0,
            side: T.DoubleSide,
          }),
    )
  return materials.get(key)!
}
const cube = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 16),
  ball = new T.SphereGeometry(0.5, 12, 9)
export function part(
  g: T.Object3D,
  geo: T.BufferGeometry,
  m: T.Material,
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  h = 1,
  d = 1,
) {
  const o = new T.Mesh(geo, m)
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  o.castShadow = true
  o.receiveShadow = true
  g.add(o)
  return o
}
export function box(
  g: T.Object3D,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  lit = false,
) {
  return part(g, cube, mat(color, false, lit), x, y, z, w, h, d)
}
function round(
  g: T.Object3D,
  col: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return part(g, ball, mat(col), x, y, z, w, h, d)
}
function tire(g: T.Object3D, col: number, x: number, y: number, z: number, r: number, w: number) {
  const m = part(g, cylinder, mat(col), x, y, z, r, w, r)
  m.rotation.z = Math.PI / 2
  return m
}
// Cross sections, rear and front caps, and chamfered shoulders
function shell(g: T.Object3D, m: T.Material, rows: number[][]) {
  const p: number[] = [],
    indices: number[] = []
  rows.forEach(([z, w, b, h, top = 0.86], k) => {
    const pts = [
      [-w * 0.88, b],
      [-w, b + (h - b) * 0.31],
      [-w * 0.975, h - (h - b) * 0.23],
      [-w * top, h],
      [w * top, h],
      [w * 0.975, h - (h - b) * 0.23],
      [w, b + (h - b) * 0.31],
      [w * 0.88, b],
    ]
    for (let j = 0; j < 8; j++) {
      p.push(...pts[j], z)
      let a = k * 8 + j,
        l = k * 8 + ((j + 1) % 8)
      if (k) indices.push(a - 8, a, l, l, l - 8, a - 8)
    }
  })
  const n = p.length / 3 - 8
  for (let i = 1; i < 7; i++) indices.push(0, i, i + 1, n, n + i + 1, n + i)
  const geo = new T.BufferGeometry()
    .setAttribute('position', new T.Float32BufferAttribute(p, 3))
    .setIndex(indices)
    .toNonIndexed()
  geo.computeVertexNormals()
  return part(g, geo, m)
}
function bake(g: T.Group) {
  const by = new Map<T.Material, T.BufferGeometry[]>()
  for (const o of [...g.children] as T.Mesh[]) {
    if (!o.isMesh) continue
    o.updateMatrix()
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    geo.deleteAttribute('uv')
    geo.applyMatrix4(o.matrix)
    const m = o.material as T.Material
    if (!by.has(m)) by.set(m, [])
    by.get(m)!.push(geo)
    g.remove(o)
  }
  for (const [m, geos] of by) part(g, mergeGeometries(geos), m)
}
export const names = [
  'Vortex GT',
  'Kestrel R',
  'Comet S',
  'Sedan',
  'SUV',
  'Pickup',
  'Volt EV',
  'Taxi',
  'Patrol',
  'Metro Bus',
  'Hauler',
  'Superbike',
  'Dirt Bike',
  'Scooter',
  'Cruiser',
  'Airliner',
  'Private Jet',
  'Prop Plane',
  'Helicopter',
  'Speedboat',
  'Yacht',
  'Fishing Boat',
  'Jet Ski',
]
export const kind = (id: number) =>
  id < 11 ? 'car' : id < 15 ? 'bike' : id < 18 ? 'plane' : id === 18 ? 'heli' : 'boat'
export const paint = [0xffad00, 0xff3d20, 0x28ccd9, 0xebedf2, 0x545469, 0x399870, 0xa660ef, 0xff6aaf]
const black = 0x10121a,
  glass = mat(0x142639, true),
  silver = 0xb8c6cf
export function vehicle(id: number, color: number, full = true) {
  const g = new T.Group(),
    body = new T.Group(),
    wheels: T.Group[] = [],
    k = kind(id),
    coat = mat(color, true)
  g.add(body)
  const addWheel = (x: number, z: number, r: number) => {
    const w = new T.Group()
    w.position.set(x, r, z)
    g.add(w)
    wheels.push(w)
    tire(w, 0x121318, 0, 0, 0, r * 2, 0.32)
    tire(w, 0x41404a, 0, 0, 0, r * 1.53, 0.333)
    tire(w, 0x111320, 0, 0, 0, r * 1.32, 0.35)
    if (full) {
      for (let j = 0; j < 6; j++)
        box(w, 0x888a8f, 0, 0, 0, 0.366, r * 1.4, 0.035).rotation.x = (j * Math.PI) / 6
      tire(w, 0x232431, 0, 0, 0, r * 0.43, 0.38)
      tire(w, color, 0, 0, 0, r * 0.16, 0.39)
    }
    bake(w)
  }
  let rotor: T.Object3D | undefined, steer: T.Object3D | undefined
  if (k === 'car') {
    const tall = [4, 5, 9, 10].includes(id),
      truck = id >= 9,
      sport = id < 3,
      H = tall ? 1.23 : sport ? 0.92 : 1.06,
      R = tall ? 0.419 : 0.367
    shell(body, coat, [
      [-2.39, 0.87, 0.21, 0.56],
      [-2.04, 1.025, 0.17, H * 0.79],
      [-1.45, 1.04, 0.19, H * 0.94],
      [-0.67, 0.97, 0.16, H],
      [0.58, 0.99, 0.16, H],
      [1.39, 1.08, 0.19, H * 1.07],
      [2.09, 1.035, 0.22, H],
      [2.31, 0.96, 0.27, H * 0.93],
    ])
    const top = truck ? 2.45 : tall ? 1.87 : sport ? 1.32 : 1.51,
      end = id === 5 || id === 10 ? 0.35 : tall ? 2.14 : sport ? 1.61 : 1.45
    shell(body, glass, [
      [-1.26, 0.89, H * 0.82, H * 0.94],
      [-0.39, 0.87, H * 0.88, top - 0.045, 0.81],
      [0.06, 0.86, H * 0.89, top, 0.8],
      [end * 0.64, 0.87, H * 0.89, top - 0.018, 0.8],
      [end, 0.9, H * 0.84, tall ? top - 0.12 : H * 1.01],
    ])
    part(body, cube, coat, 0, top, 0.32, 1.38, 0.048, end * 0.64 + 0.72)
    for (let s of [-1, 1]) {
      addWheel(s * 0.938, -1.48, R)
      addWheel(s * 0.938, 1.47, R)
      box(body, black, s * 0.99, 0.195, 0, 0.1, 0.12, 2.46)
      box(body, black, s * 0.86, (top + H) * 0.5, 0.4, 0.052, top - H, 0.086).rotation.z = s * 0.14
      part(body, cube, coat, s * 1.043, H + 0.08, -0.67, 0.26, 0.109, 0.18)
      box(body, black, s * 0.996, H * 0.79, 0.48, 0.03, 0.045, 0.29)
      box(body, 0xe9faff, s * 0.663, 0.5, -2.385, 0.41, 0.068, 0.055, true)
      if (sport) {
        for (let i = 0; i < 4; i++)
          box(body, black, s * 0.949, 0.69, 1.08 + i * 0.15, 0.122, 0.036, 0.086)
        box(body, black, s * 0.58, H + 0.114, 1.98, 0.055, 0.32, 0.11).rotation.x = 0.34
      }
    }
    box(body, black, 0, 0.24, -2.29, 1.95, 0.135, 0.26)
    box(body, black, 0, H * 0.678, 2.302, 1.846, 0.298, 0.083)
    box(body, 0xff2336, 0, H * 0.775, 2.353, 1.828, 0.045, 0.023, true)
    for (let s of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        box(
          body,
          0xff1328,
          s * (0.57 + j * 0.125),
          H * 0.716,
          2.356,
          0.067,
          0.125,
          0.025,
          true,
        ).rotation.z = s * 0.35
      box(body, black, s * 0.7, 0.344, 2.303, 0.546, 0.232, 0.126)
      for (let j = 0; j < 2; j++) {
        part(
          body,
          cylinder,
          mat(silver, true),
          s * (0.62 + j * 0.173),
          0.34,
          2.39,
          0.155,
          0.17,
          0.155,
        ).rotation.x = Math.PI * 0.5
        part(
          body,
          cylinder,
          mat(black),
          s * (0.62 + j * 0.173),
          0.34,
          2.402,
          0.124,
          0.17,
          0.124,
        ).rotation.x = Math.PI * 0.5
      }
    }
    box(body, black, 0, 0.19, 2.22, 1.8, 0.104, 0.38)
    if (sport) {
      for (let i = 0; i < 6; i++)
        box(body, black, 0, H + 0.071 + i * 0.016, 1.65 - i * 0.075, 1.33, 0.016, 0.055)
      for (let s of [-1, 1]) {
        box(body, black, s * 1.019, 0.483, 0.777, 0.057, 0.315, 0.48).rotation.x = 0.42
      }
      box(body, black, 0, H + 0.259, 2.033, 2.18, 0.066, 0.29)
      for (const s of [-1, 1]) part(body, cube, coat, s * 1.078, H + 0.25, 2, 0.045, 0.16, 0.355)
    }
    if (full) {
      for (let i = -3; i <= 3; i++) box(body, black, i * 0.123, 0.206, 2.298, 0.032, 0.176, 0.33)
      const plate = box(g, 0xffffff, 0, 0.437, 2.35, 0.49, 0.16, 0.023)
      const canvas = document.createElement('canvas')
      canvas.width = 256
      canvas.height = 80
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#ede6cd'
      ctx.fillRect(0, 0, 256, 80)
      ctx.fillStyle = '#161625'
      ctx.font = 'bold 56px sans-serif'
      ctx.fillText('MAYHEM', 6, 62)
      plate.material = new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas) })
      steer = part(g, new T.TorusGeometry(0.17, 0.021, 6, 16), mat(black), -0.42, H, -0.66)
      box(g, black, 0, H - 0.112, -0.94, 1.61, 0.187, 0.51)
    }
    if (id === 8 || id === 7) {
      box(body, id === 8 ? 0x1973ff : 0xffcd11, 0.2, top + 0.09, 0, 0.41, 0.132, 0.2, true)
      box(body, id === 8 ? 0xff2433 : 0xffcd11, -0.2, top + 0.09, 0, 0.41, 0.132, 0.2, true)
    }
    if (id === 10) box(body, 0x9ba5af, 0, 1.6, 1.24, 2, 2, 0.18 + 1.49)
    if (truck) g.scale.set(1.24, 1.23, id === 9 ? 2.19 : 1.7)
  } else if (k === 'bike') {
    for (let s of [-1, 1]) addWheel(0, s * 0.887, 0.356)
    shell(body, coat, [
      [-0.96, 0.14, 0.53, 1.04],
      [-0.46, 0.3, 0.31, 1.12],
      [0.2, 0.2, 0.44, 0.76],
      [0.89, 0.16, 0.84, 0.98],
    ])
    box(body, black, 0, 0.84, 0.21, 0.37, 0.114, 0.64)
    box(body, silver, 0, 1.1, -0.54, 0.89, 0.047, 0.08)
    box(body, 0xffffff, 0, 0.99, -0.96, 0.21, 0.123, 0.05, true)
    box(body, 0xff2233, 0, 0.91, 0.891, 0.26, 0.061, 0.051, true)
    g.scale.setScalar([1, 1.08, 0.82, 1.13][id - 11])
  } else if (k === 'boat') {
    shell(body, coat, [
      [-3, 0.09, 0.58, 1.1],
      [-1.6, 1.14, -0.35, 1],
      [1.7, 1.23, -0.44, 0.96],
      [2.59, 1, -0.2, 0.88],
    ])
    shell(body, glass, [
      [-1, 0.77, 1, 1.07],
      [-0.4, 0.77, 1, 1.51],
      [0.65, 0.7, 1, 1.51],
      [1, 0.8, 1, 1],
    ])
    box(body, 0xfafafa, 0, 1.015, 0.2, 1.96, 0.075, 3.67)
    if (id === 20 || id === 21) {
      box(body, 0xffffff, 0, 1.73, 0.78, 1.75, 0.21, 2.31)
      box(body, silver, 0, 2.62, 1, 0.06, 1.8, 0.06)
    }
    g.scale.setScalar([1, 2.21, 1.31, 0.51][id - 19])
  } else {
    round(body, color, 0, 1.34, 0, 2.28, 1.96, 7.56)
    round(body, 0x1c3445, 0, 1.53, -1.83, 2.08, 1.65, 3.91)
    shell(body, coat, [
      [1, 0.81, 0.9, 1.8],
      [6, 0.14, 1.4, 1.7],
    ])
    box(body, color, 0, 2.26, 5, 0.151, 1.97, 1.4).rotation.x = 0.42
    box(body, color, 0, 1.62, 4.55, 3.89, 0.125, 0.81)
    if (k === 'plane') {
      for (const s of [-1, 1]) {
        box(body, color, 3.26 * s, 1.1, 0.54, 6.64, 0.196, 1.62).rotation.y = -s * 0.26
        addWheel(s * 0.94, 1.15, 0.3)
      }
      addWheel(0, -2.45, 0.3)
      g.scale.setScalar([2.43, 1.36, 0.87][id - 15])
    } else {
      rotor = box(g, black, 0, 2.69, 0, 10, 0.065, 0.24)
      for (const s of [-1, 1]) {
        box(body, black, s * 0.87, 0.09, 0, 0.129, 0.16, 4)
        box(body, black, s * 0.87, 0.5, 0, 0.126, 0.9, 0.12)
      }
    }
  }
  bake(body)
  return { g, wheels, body, rotor, steer }
}
export function human(color: number, skin = 0xb67554) {
  const g = new T.Group(),
    limbs: T.Group[] = []
  round(g, color, 0, 1.152, 0, 0.56, 0.67, 0.346)
  box(g, color, 0, 1.14, 0, 0.41, 0.556, 0.306)
  round(g, skin, 0, 1.626, 0, 0.318, 0.384, 0.338)
  round(g, 0x241a20, 0, 1.741, 0.018, 0.363, 0.219, 0.374)
  box(g, 0x211921, 0, 1.646, 0.126, 0.298, 0.183, 0.085)
  box(g, skin, 0, 1.445, 0, 0.173, 0.163, 0.18)
  for (const s of [-1, 1]) {
    const leg = new T.Group(),
      arm = new T.Group()
    leg.position.set(0.12 * s, 0.9, 0)
    arm.position.set(0.29 * s, 1.344, 0)
    g.add(leg, arm)
    limbs.push(leg, arm)
    round(leg, 0x1a2434, 0, -0.244, 0, 0.226, 0.64, 0.25)
    round(leg, 0x24304a, 0, -0.643, 0, 0.166, 0.55, 0.19)
    box(leg, 0xf4f1e9, 0, -0.818, -0.052, 0.182, 0.135, 0.316)
    round(arm, color, 0, -0.117, 0, 0.194, 0.413, 0.22)
    round(arm, skin, 0, -0.439, -0.04, 0.133, 0.433, 0.157).rotation.x = 0.22
    bake(leg)
    bake(arm)
  }
  box(g, 0x1a1c24, 0, 1.2, 0.169, 0.311, 0.427, 0.14)
  box(g, 0xffdb2d, 0, 1.185, 0.245, 0.213, 0.036, 0.014)
  bake(g)
  return { g, limbs }
}
