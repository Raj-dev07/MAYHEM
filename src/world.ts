import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { tile, hash, coast, grid, city, runway, deck, places, Building, ground } from './atlas'
import { box, mat } from './models'
type Chunk = {
  i: number
  j: number
  positions: number[]
  indices: number[]
  colors: number[]
  roads: number[][]
  trees: number[][]
  buildings: Building[]
}
const cube = new T.BoxGeometry(),
  pyramid = new T.ConeGeometry(2.6, 8, 7)
const base = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
const pavement = new T.MeshStandardMaterial({ roughness: 0.73 })
pavement.onBeforeCompile = (s) => {
  s.vertexShader =
    'varying vec3 worldPos;\n' +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nworldPos=(instanceMatrix*vec4(position,1.)).xyz;',
    )
  s.fragmentShader =
    'varying vec3 worldPos;\n' +
    s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
diffuseColor.rgb*=.78+.38*fract(sin(dot(floor(worldPos.xz*72.),vec2(1.72,13.71)))*4721.1);`,
    )
}
const tower = new T.MeshStandardMaterial({ roughness: 0.24, metalness: 0.32 })
const night = { value: 0 },
  wind = { value: 0 }
tower.onBeforeCompile = (s) => {
  s.uniforms.night = night
  s.vertexShader =
    'varying vec3 wp;\n' +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nwp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;',
    )
  s.fragmentShader =
    'varying vec3 wp;uniform float night;\n' +
    s.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 f=vec2((wp.x+wp.z)/2.35,wp.y/3.5);
 float light=fract(sin(dot(floor(f),vec2(74.2,254.3)))*831.29);
 if(fract(f.x)>.08 && fract(f.y)>.21){
 diffuseColor.rgb*=vec3(.27,.48,.73)*(.78+light*.38);
 diffuseColor.rgb+=vec3(.02,.023,.036)*clamp(wp.y*.017,0.,1.);
 }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 if(fract(f.x)>.15&&fract(f.y)>.29&&light>.62)totalEmissiveRadiance+=vec3(1.,.69,.31)*night;`,
      )
}
const lights = new T.MeshBasicMaterial()
type Batch = [number, number, number, number, number, number, number, number?, number?][]
const dummy = new T.Object3D()
function batch(g: T.Group, geo: T.BufferGeometry, m: T.Material, items: Batch, shadow = false) {
  if (!items.length) return
  const mesh = new T.InstancedMesh(geo, m, items.length)
  items.forEach(([x, y, z, w, h, d, col, yaw = 0, roll = 0], i) => {
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, yaw, roll)
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, new T.Color(col))
  })
  mesh.castShadow = shadow
  mesh.receiveShadow = true
  g.add(mesh)
}
export class World {
  worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' })
  loaded = new Map<string, { g: T.Group; data: Chunk; colliders: R.Collider[] }>()
  pending = new Set<string>()
  queue: Chunk[] = []
  radius = 3
  tree!: T.Mesh
  grove!: T.Mesh
  signals: T.Mesh[] = []
  constructor(
    public scene: T.Scene,
    public physics: R.World,
  ) {
    this.worker.onmessage = (e) => this.queue.push(e.data)
  }
  async init() {
    this.grove = (await new GLTFLoader().loadAsync('/grove.glb')).scene.children[0] as T.Mesh
    this.tree = (await new GLTFLoader().loadAsync('/palm.glb')).scene.children[0] as T.Mesh
    const m = this.tree.material as T.MeshStandardMaterial
    m.onBeforeCompile = (s) => {
      s.uniforms.wind = wind
      s.vertexShader =
        'uniform float wind;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n transformed.x+=.012*position.y*sin(wind*1.6+position.z);',
        )
    }
    for (let i = -2; i <= 1; i++)
      for (let j = -3; j <= 1; j++) {
        const x = i * 96 + 9,
          z = j * 96 + 9
        if (!city(x, z) || coast(x, z) < 10) continue
        const pole = new T.Group()
        pole.position.set(x, 3, z)
        box(pole, 0x2d3441, 0, 2.25, 0, 0.145, 4.5, 0.145)
        box(pole, 0x121620, 0, 4.32, 0, 0.52, 1.14, 0.49)
        const signal = box(pole, 0x41ff77, 0, 4.32, 0, 0.363, 0.36, 0.54, true)
        this.signals.push(signal)
        this.scene.add(pole)
      }
    // Open service bays with solid side walls
    for (const [label, x, z] of places.slice(10, 16)) {
      const g = new T.Group()
      g.position.set(x + 28, 3, z + 26)
      const col = label.includes('Hospital') ? 0xd93249 : label.includes('Fuel') ? 0xffa213 : 0x13989e
      box(g, col, 0, 6, 0, 31, 0.87, 27)
      box(g, 0x212935, 0, 5.27, 0, 31, 0.9, 27)
      for (const dx of [-14, 14])
        for (const dz of [-11, 11]) box(g, 0xf4f4ec, dx, 2.54, dz, 0.78, 5.1, 0.78)
      const c = document.createElement('canvas')
      c.width = 512
      c.height = 64
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#122131'
      ctx.fillRect(0, 0, 512, 64)
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.font = 'bold 45px sans-serif'
      ctx.fillText(label.toUpperCase(), 256, 49)
      const sign = box(g, 0, 5, 5.95, -13.54, 18, 2.24, 0.08)
      sign.material = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) })
      this.scene.add(g)
    }
  }
  stream(x: number, z: number, t: number, light: number, wet: boolean) {
    const cx = Math.floor(x / tile),
      cz = Math.floor(z / tile),
      r = this.radius
    night.value = 1 - light
    wind.value = t
    pavement.roughness = wet ? 0.17 : 0.74
    lights.color.set(light < 0.6 ? 0xffdb83 : 0xfef8df)
    this.signals.forEach((s) => {
      s.material = mat(t % 14 < 7 ? 0x40ff69 : 0xff2424, false, true)
    })
    for (let ring = 0; ring <= r; ring++)
      for (let a = -ring; a <= ring; a++)
        for (let b = -ring; b <= ring; b++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== ring) continue
          const i = cx + a,
            j = cz + b,
            key = i + ',' + j
          if (!this.loaded.has(key) && !this.pending.has(key)) {
            this.pending.add(key)
            this.worker.postMessage([i, j])
          }
        }
    let budget = 4
    while (this.queue.length && budget--) {
      const data = this.queue.shift()!,
        { i, j } = data,
        key = i + ',' + j
      this.pending.delete(key)
      if (Math.max(Math.abs(i - cx), Math.abs(j - cz)) > r) continue
      const g = this.make(data)
      this.loaded.set(key, { g, data, colliders: [] })
      this.scene.add(g)
    }
    for (const [key, { g, data, colliders }] of this.loaded) {
      const dist = Math.max(Math.abs(data.i - cx), Math.abs(data.j - cz))
      const range = Math.hypot(data.i * tile + 96 - x, data.j * tile + 96 - z)
      for (const mesh of g.children)
        if (mesh instanceof T.InstancedMesh) {
          if (mesh.material === this.tree.material) {
            mesh.visible = range < 375
            mesh.geometry = range < 150 && this.radius > 2 ? this.tree.geometry : this.grove.geometry
            mesh.castShadow = range < 210
          } else mesh.visible = mesh.material === tower || range < (r === 2 ? 335 : 490)
        }
      if (dist > 1 && colliders.length) {
        for (const c of colliders) this.physics.removeCollider(c, false)
        colliders.length = 0
      }
      if (dist > r) {
        this.scene.remove(g)
        g.traverse((o) => {
          if (o instanceof T.InstancedMesh) o.dispose()
          else if (o instanceof T.Mesh) o.geometry.dispose()
        })
        this.loaded.delete(key)
      } else if (dist <= 1 && !colliders.length) {
        for (const { x, z, w, d, h } of data.buildings)
          colliders.push(
            this.physics.createCollider(
              R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, h / 2 + 3, z),
            ),
          )
      }
    }
  }
  make(data: Chunk) {
    const g = new T.Group(),
      geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(data.positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(data.colors, 3))
    geo.setIndex(data.indices)
    geo.computeVertexNormals()
    const terrain = new T.Mesh(geo, base)
    terrain.receiveShadow = true
    g.add(terrain)
    const slabs: Batch = [],
      solid: Batch = [],
      glass: Batch = [],
      glow: Batch = [],
      palms: Batch = [],
      fir: Batch = []
    for (const { x, z, w, h, d, t } of data.buildings) {
      const col = [0x9fbacd, 0xf7dece, 0x818fa6, 0xbad5dd, 0xf4b99f, 0x96a3b9][Math.floor(t * 114) % 6]
      glass.push([x, h / 2 + 3, z, w, h, d, col])
      solid.push(
        [x, h + 3, z, w + 0.6, 0.56, d + 0.6, 0xdad7c9],
        [x, h + 3.97, z, w * 0.44, 2, d * 0.56, 0x596372],
      )
      if (h > 30) {
        solid.push(
          [x, h + 6, z, w * 0.8, 6, d * 0.78, 0x93a1b0],
          [x, h + 12, z, 0.32, 13, 0.32, 0x515670],
        )
        glow.push([x, h + 18.5, z, 0.73, 1, 0.73, 0xff4939])
        for (const s of [-1, 1])
          solid.push([x + s * w * 0.48, h / 2 + 3, z, w * 0.038, h, d + 0.25, 0x9b9baa])
      }
    }
    for (const [x, z, axis] of data.roads) {
      const runwayHere = runway(x, z)
      if (runwayHere && axis && Math.abs(grid(z)) > 2) continue
      const wide = runwayHere && !axis ? 66 : 18,
        y = deck(x, z)
      const piece = (
        dx: number,
        dz: number,
        w: number,
        d: number,
        col: number,
        dy = 0,
        h = 0.024,
        group = slabs,
      ) =>
        group.push([
          x + (axis ? dz : dx),
          y + dy - h / 2,
          z + (axis ? dx : dz),
          axis ? d : w,
          h,
          axis ? w : d,
          col,
        ])
      piece(0, 0, wide, 16.01, 0x353846, axis ? 0.006 : 0, 0.36)
      const crossing = city(x, z) && Math.abs(grid(axis ? x : z)) < 10
      if (!crossing) {
        for (const s of [-1, 1]) {
          piece(s * 0.125, 0, 0.09, 16.01, 0xffbd32, 0.022)
          piece(s * (wide / 2 - 0.84), 0, 0.138, 16, 0xf2ead5, 0.024)
          piece(s * 4.35, 0, 0.135, 6, 0xeeeae9, 0.024)
          if (!runwayHere) piece(s * 10.32, 0, 2.64, 16, 0xb5aa9f, 0.14, 0.36)
        }
        if (Math.abs(grid(axis ? x : z)) === 24 && city(x, z)) {
          for (let k = -5; k <= 5; k++)
            piece(1.34 * k, -Math.sign(grid(axis ? x : z)) * 7, 0.81, 2.65, 0xe8e6df, 0.028)
        }
        if (!axis && !runwayHere) {
          for (let s of [-1, 1]) {
            const px = x + s * 10.3
            if (city(x, z) && hash(x + s, z) > 0.19) {
              const size = 0.82 + hash(z, x + s) * 0.43
              palms.push([px, y + 0.12, z, size, size, size, 0xffffff, hash(x, z) * 6.28])
            }
            if ((z - 8) % 48 === 0) {
              piece(s * 9.23, 0, 0.125, 0.125, 0x333442, 6.4, 6.4, solid)
              piece(s * 8.26, 0, 2.054, 0.124, 0x292937, 6.4, 0.142, solid)
              piece(s * 7.48, 0, 1.1, 0.28, 0xffefce, 6.31, 0.086, glow)
            }
          }
        }
      }
      if (coast(x, z) < 0 && !runwayHere) {
        piece(0, 0, 1, 1, 0x707584, -0.27, 16, solid)
        if (y > 2.9) for (const s of [-1, 1]) piece(s * 9, 0, 0.32, 16, 0xadb0ac, 0.7, 0.75, solid)
      }
      if (axis && Math.abs(z + 768) < 1 && Math.abs(x) > 1792 && Math.abs(x) < 2688) {
        for (let s of [-1, 1]) {
          const offset = ((Math.abs(x) + 8) % 192) - 8,
            H = (offset - 96) ** 2 * 0.0048 + 9
          if (offset === -8) {
            piece(s * 10, 8, 2.9, 4, 0xdc562e, 56, 60, solid)
            piece(0, 8, 23, 4, 0xd24d30, 49, 3, solid)
          }
          solid.push([
            x,
            y + H,
            z + s * 10,
            17,
            0.73,
            0.76,
            0xd64226,
            0,
            Math.sign(x) * (offset - 96) * 0.008,
          ])
          piece(s * 10, 0, 0.23, 0.25, 0xbc5c52, H, H, solid)
        }
      }
    }
    if (data.i === 0 && data.j === 0) palms.push([12.9, 3.15, 30.7, 1.35, 1.35, 1.35, 0xffffff, 1])
    for (const [x, y, z, t] of data.trees) {
      if (
        Math.abs(z + 768) < 24 ||
        Math.abs(x + 672) < 24 ||
        Math.abs(z - 4896) < 20 ||
        Math.abs(x) < 20
      )
        continue
      if (y < 6) palms.push([x, y, z, 1, 1, 1, 0xffffff, t * 6])
      else fir.push([x, y + 4, z, 1, 1 + t, 1, 0x246349])
    }
    batch(g, cube, pavement, slabs)
    batch(g, cube, mat(0xffffff), solid, true)
    batch(g, cube, tower, glass, true)
    batch(g, cube, lights, glow)
    batch(
      g,
      this.tree.geometry,
      this.tree.material as T.Material,
      palms.filter((a) => a[0] !== 12.9),
      true,
    )
    batch(
      g,
      this.tree.geometry,
      this.grove.material as T.Material,
      palms.filter((a) => a[0] === 12.9),
      true,
    )
    batch(g, pyramid, mat(0xffffff), fir, true)
    return g
  }
}
