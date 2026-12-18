import * as T from 'three'
import { Pilot } from './pilot'
import { target, Point, State, caches } from './story'
import { coast, ground, places, road, city, grid, clamp, surface } from './atlas'
export const metric = (d: number) => (d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(2) + ' km')
const map = document.createElement('canvas')
export function initChart() {
  map.width = map.height = 1024
  const c = map.getContext('2d')!
  c.fillStyle = '#13394c'
  c.fillRect(0, 0, 1024, 1024)
  c.save()
  c.scale(0.064, 0.064)
  c.translate(8000, 8000)
  for (let x = -8000; x < 8000; x += 24)
    for (let z = -8000; z < 8000; z += 24) {
      const d = coast(x, z)
      if (d < -180) continue
      c.fillStyle =
        d < 0
          ? '#195169'
          : d < 40
            ? '#b9b395'
            : city(x, z)
              ? '#415166'
              : ground(x, z) > 110
                ? '#254742'
                : '#36635a'
      c.fillRect(x, z, 25, 25)
    }
  c.fillStyle = '#82909d'
  for (let x = -1800; x < 1900; x += 12)
    for (let z = -2100; z < 1650; z += 12) if (road(x, z)) c.fillRect(x, z, 14, 14)
  c.fillStyle = '#d7d9de'
  for (const a of [
    [-5800, -768, 11600, 28],
    [-672, -6000, 30, 6000],
    [0, 0, 32, 4896],
    [-3456, 4896, 5356, 32],
    [4580, -1958, 64, 2380],
  ])
    c.fillRect(a[0], a[1], a[2], a[3])
  c.restore()
}
export function drawMap(canvas: HTMLCanvasElement, s: State, full = false, angle = s.yaw) {
  const c = canvas.getContext('2d')!,
    w = canvas.width,
    r = w / 2,
    scale = full ? w / 16000 : w / 352
  const x = full ? 0 : s.x,
    z = full ? 0 : s.z
  c.save()
  c.fillStyle = '#12364a'
  c.fillRect(0, 0, w, w)
  c.translate(r, r)
  c.rotate(full ? 0 : -angle)
  c.scale(scale, scale)
  c.translate(-x, -z)
  c.drawImage(map, -8000, -8000, 16000, 16000)
  if (!full) {
    for (let j = Math.round(x / 96) - 3; j <= Math.round(x / 96) + 3; j++)
      for (let k = Math.round(z / 96) - 3; k <= Math.round(z / 96) + 3; k++) {
        const u = 96 * j,
          v = 96 * k
        c.fillStyle = '#364553'
        if (city(u + 48, v + 48)) c.fillRect(u + 8, v + 8, 80, 80)
        c.fillStyle = '#9facb4'
        if (road(u + 48, v)) c.fillRect(u, v - 8, 96, 16)
        if (road(u, v + 48)) c.fillRect(u - 8, v, 16, 96)
      }
  }
  const dot = (x: number, y: number, color: string, size: number) => {
    c.beginPath()
    c.arc(x, y, size / scale, 0, 7)
    c.fillStyle = color
    c.fill()
  }
  if (full)
    places.slice(0, 9).forEach(([name, x, z], i) => {
      dot(x, z, 'white', 6)
      c.fillStyle = '#fff'
      c.font = '600 275px sans-serif'
      c.fillText(name, x + 143, z + (i === 1 ? -444 : 290))
    })
  const p = target(s)
  if (p) {
    c.beginPath()
    c.moveTo(s.x, s.z)
    if (city(s.x, s.z) && city(p[0], p[1]) && !p[2]) c.lineTo(s.x - grid(s.x), p[1])
    c.lineTo(p[0], p[1])
    c.lineWidth = 5 / scale
    c.strokeStyle = '#ffde2a'
    c.stroke()
    dot(p[0], p[1], '#ffdf29', 10)
  }
  c.translate(s.x, s.z)
  c.rotate(s.yaw)
  c.scale(1 / scale, 1 / scale)
  c.fillStyle = '#fff'
  c.strokeStyle = '#101921'
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(0, -15)
  c.lineTo(11, 11)
  c.lineTo(0, 6)
  c.lineTo(-11, 11)
  c.closePath()
  c.stroke()
  c.fill()
  c.restore()
}
export class Marker {
  cores = caches.map(
    () => new T.Mesh(new T.OctahedronGeometry(0.72), new T.MeshBasicMaterial({ color: 0x1cfff3 })),
  )
  ring = new T.Mesh(
    new T.TorusGeometry(1, 0.048, 8, 60),
    new T.MeshBasicMaterial({ color: 0xffdd24, fog: false }),
  )
  beam = new T.Mesh(
    new T.CylinderGeometry(6.9, 6.9, 4, 40, 1, true),
    new T.MeshBasicMaterial({
      color: 0xffde21,
      transparent: true,
      opacity: 0.28,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  points = new T.BufferGeometry()
  pool = new Float32Array(120 * 3)
  index = 0
  constructor(public pilot: Pilot) {
    this.pool.fill(-100)
    this.points.setAttribute('position', new T.BufferAttribute(this.pool, 3))
    const smoke = new T.Points(
      this.points,
      new T.PointsMaterial({
        size: 0.39,
        color: 0xf2eef1,
        opacity: 0.53,
        transparent: true,
        depthWrite: false,
      }),
    )
    smoke.frustumCulled = false
    pilot.view.scene.add(this.ring, this.beam, smoke, ...this.cores)
    this.cores.forEach((o) => (o.visible = false))
  }
  update(dt: number) {
    const pl = this.pilot,
      s = pl.s,
      p = target(s)
    this.cores.forEach((o, i) => {
      const [x, z, y] = caches[i]
      o.visible = !s.found.includes(i) && Math.hypot(x - s.x, z - s.z) < 100
      o.rotation.y = s.t * 1.9
      o.position.set(x, (y ?? 3) + 1.32 + Math.sin(s.t * 2) * 0.23, z)
    })
    this.beam.visible = !!p && !p[2]
    this.ring.visible = !!p
    if (p) {
      const y = p[2] ?? Math.max(0, surface(p[0], p[1])) + 0.31
      this.ring.position.set(p[0], y, p[1])
      this.ring.rotation.x = p[2] ? 0 : -Math.PI / 2
      this.ring.scale.setScalar(p[2] ? (p[2] > 10 ? 24 : 4) : 6.99)
      this.beam.position.set(p[0], y + 1.8, p[1])
    }
    for (let i = 1; i < this.pool.length; i += 3) this.pool[i] -= dt * 1.2
    if (pl.drift || (pl.type === 'boat' && Math.abs(pl.speed) > 3)) {
      for (const k of [-1, 1]) {
        const i = (this.index++ % 120) * 3
        this.pool[i] = s.x - Math.sin(s.yaw) * 2 + Math.cos(s.yaw) * k
        this.pool[i + 1] = s.y + 0.24 + Math.random() * 0.68
        this.pool[i + 2] = s.z + Math.cos(s.yaw) * 2 + Math.sin(s.yaw) * k
      }
    }
    this.points.attributes.position.needsUpdate = true
  }
}
