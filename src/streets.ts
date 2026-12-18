import * as T from 'three'
import { vehicle, human, paint, box, mat } from './models'
import { Pilot, angle } from './pilot'
import { grid, city, road, coast, hash, surface, clamp } from './atlas'
type Agent = {
  g: T.Group
  x: number
  z: number
  speed: number
  heading: number
  limbs: T.Group[]
  panic: number
}
export class Streets {
  people: Agent[] = []
  cars: Agent[] = []
  units: Agent[] = []
  lastSeen = new T.Vector3()
  search = 0
  held = 0
  siren: number | null = null
  parked: { g: T.Group; id: number }[] = []
  timer = 0
  private lastRide?: Pilot['ride']
  group = new T.Group()
  blockade = new T.Group()
  constructor(public player: Pilot) {
    player.view.scene.add(this.group)
    for (const [id, x, z] of [
      [11, 7, 42],
      [3, -7, 26],
      [7, -7, 53],
      [19, 25, 72],
      [22, 28, 78],
      [16, 4629, 174],
      [18, -65, 68],
      [5, -71, 122],
      [12, -76, 121],
    ]) {
      const model = vehicle(id, id === 7 ? paint[0] : paint[id % 8], false)
      model.g.position.set(x, id >= 19 ? 0 : 3.08, z)
      this.parked.push({ id, g: model.g })
      this.group.add(model.g)
    }
    for (let i = 0; i < 14; i++) {
      const car = i < 8
      const m = car
        ? vehicle(2 + (i % 7), i === 5 ? paint[0] : paint[(i + 2) % 7], false)
        : human(paint[i % 7], i % 2 ? 0xc88957 : 0x8a5736)
      this.group.add(m.g)
      ;(car ? this.cars : this.people).push({
        g: m.g,
        x: 9e4,
        z: 9e4,
        heading: 0,
        speed: 0,
        panic: 0,
        limbs: 'limbs' in m ? m.limbs : [],
      })
    }
    for (let i = 0; i < 7; i++) {
      const m = vehicle(i === 6 ? 18 : i > 2 ? 4 : 8, i > 2 ? 0x222a3a : 0xefeef5, false)
      this.group.add(m.g)
      this.units.push({ g: m.g, x: 0, z: 0, heading: 0, speed: 0, panic: 0, limbs: [] })
    }
    for (let i = 0; i < 5; i++)
      box(this.blockade, i % 2 ? 0xff6234 : 0xffffff, (i - 2) * 1.5, 0.55, 0, 1.5, 1.1, 0.67)
    this.group.add(this.blockade)
  }
  nearby() {
    const pos = this.player.pos
    return this.parked.find((a) => a.g.visible && a.g.position.distanceTo(pos) < 4)
  }
  enter() {
    const p = this.player,
      s = p.s
    const parked = this.nearby()
    if (!s.inside && parked && parked.g.position.distanceTo(p.pos) < p.park.distanceTo(p.pos)) {
      const { x, y, z } = parked.g.position
      p.move([x, z, y], parked.id)
      parked.g.visible = false
      return
    }
    if (!s.inside) {
      const n = this.cars.findIndex(
        (a) => a.g.visible && a.g.position.distanceTo(p.pos) < 3.2 && a.speed < 4,
      )
      if (n >= 0) {
        const a = this.cars[n]
        p.move([a.x, a.z], 2 + (n % 7))
        s.yaw = a.heading
        a.x = 9e4
        a.g.visible = false
        s.heat = Math.min(6, s.heat + 1)
        return
      }
    }
    p.interact()
  }
  arrest() {
    const s = this.player.s
    if (!s.heat) return
    const fine = Math.min(s.cash, Math.ceil(s.heat) * 100)
    s.cash -= fine
    s.heat = 0
    s.job = -1
    this.player.move([-192, -768], 0)
    this.player.say('Released at Police HQ  −$' + fine)
  }
  tick(dt: number) {
    const p = this.player,
      s = p.s
    this.timer += dt
    if (this.timer < 0.046) return
    dt = this.timer
    this.timer = 0
    const dist = (o: Agent) => Math.hypot(o.x - s.x, o.z - s.z)
    // Deployment can move the player onto an occupied lane. Recycle nearby traffic first.
    if (this.lastRide !== p.ride) {
      this.lastRide = p.ride
      for (const a of this.cars) if (dist(a) < 25) a.x = 9e4
    }
    for (const a of this.parked) {
      const d = a.g.position.distanceTo(p.pos)
      a.g.visible = d < 95 && (a.id !== s.id || (d > 30 && a.g.position.distanceTo(p.park) > 12))
      if (a.id >= 19) a.g.position.y = p.view.sky.uniforms.tide.value + 0.066 * Math.sin(s.t * 3)
    }
    const count = p.view.quality < 2 ? 4 : 8
    for (const [idx, list] of [this.cars, this.people].entries()) {
      const car = idx === 0
      list.forEach((a, n) => {
        if (n >= count || !city(s.x, s.z)) {
          a.g.visible = false
          return
        }
        const dir = n % 2 ? 1 : -1,
          axis = n % 4 >= 2
        if (dist(a) > 185 || !city(a.x, a.z) || (!car && coast(a.x, a.z) < 1)) {
          const lane = (axis ? s.z : s.x) - grid(axis ? s.z : s.x)
          const offset = dir * (car ? 3 : 10.29)
          const along = (axis ? s.x : s.z) + dir * (45 + hash(n, Math.floor(s.t)) * 94)
          a.x = axis ? along : lane + offset
          a.z = axis ? lane - offset : along
          if (n >= 4) {
            if (axis) a.z -= 96
            else a.x -= 96
          }
          a.heading = axis ? -Math.PI * 0.5 * dir : dir === 1 ? 0 : Math.PI
          a.speed = 0
        }
        if (car) {
          const lane = Math.round((axis ? a.z : a.x) / 96) * 96
          const passing = Math.hypot(a.x - s.x, a.z - s.z) < 47 && Math.abs(p.speed) > a.speed + 3
          const offset = (passing ? 6.6 : 2.95) * dir
          if (axis) a.z += (lane - offset - a.z) * clamp(dt * 2.9)
          else a.x += (lane + offset - a.x) * clamp(dt * 2.9)
        }
        const d = dist(a)
        a.g.visible = d < 180 && city(a.x, a.z)
        if (!a.g.visible) return
        a.panic = Math.max(0, a.panic - dt)
        const cross = grid(axis ? a.x : a.z) * dir
        const red = s.t % 14 < 7 === axis && cross > 10 && cross < 16
        let desired = car ? 9 + hash(n) * 7 : p.wet ? 2.35 : 1.36
        if (!car && (s.hour > 21 || s.hour < 5) && n > 1) desired = 0
        if (
          red ||
          (car &&
            list.some(
              (b) =>
                a !== b &&
                a.heading === b.heading &&
                Math.hypot(a.x - b.x, a.z - b.z) < 8 &&
                dir * (axis ? a.x - b.x : a.z - b.z) > 0,
            ))
        )
          desired = 0
        if (!car && d < 8 && Math.abs(p.speed) > 8) desired = 3.7
        if (a.panic) desired = 0
        a.speed += (desired - a.speed) * clamp(dt * 4)
        if (axis) a.x -= dt * dir * a.speed
        else a.z -= dt * dir * a.speed
        if (d < (car ? 3.46 : 1.47) && s.y < 5 && !a.panic) {
          a.panic = 3
          if (Math.abs(p.speed) > 3) {
            p.hit(Math.abs(p.speed) * 0.65)
            p.speed *= -0.22
            s.heat = Math.min(6, s.heat + (car ? 1 : 1.6))
            p.say('Incident reported • Leave the search area')
          }
        }
        a.g.position.set(a.x, 3.05, a.z)
        a.g.rotation.y = -a.heading
        a.limbs.forEach(
          (l, j) => (l.rotation.x = Math.sin(s.t * 8 + n) * 0.48 * clamp(a.speed) * [1, -1, -1, 1][j]),
        )
      })
    }
    if (s.inside && Math.abs(p.speed) > 44 && city(s.x, s.z)) s.heat = clamp(s.heat + 0.28 * dt, 0, 6)
    const level = Math.ceil(s.heat)
    this.blockade.visible = level >= 4 && city(s.x, s.z)
    if (this.blockade.visible) {
      if (this.blockade.position.y === 0 || Math.abs(this.blockade.position.z - s.z) > 150)
        this.blockade.position.set(s.x - grid(s.x), 3, s.z - 85)
      if (
        Math.abs(this.blockade.position.z - s.z) < 2 &&
        Math.abs(this.blockade.position.x - s.x) < 4 &&
        s.y < 6
      ) {
        p.hit(Math.abs(p.speed))
        p.speed *= -0.2
      }
    } else this.blockade.position.y = 0
    let nearest = 1e6
    this.siren = null
    if (!level || this.search === 0) this.lastSeen.copy(p.pos)
    this.units.forEach((a, n) => {
      const flying = n === 6
      if (flying ? level < 4 : n >= level) {
        a.g.visible = false
        return
      }
      if (!a.g.visible || dist(a) > 270) {
        a.g.visible = true
        a.x = s.x - grid(s.x) + (n % 2 ? 3 : -3)
        a.z = s.z + 54 + n * 13
      }
      const d = dist(a)
      if (!flying && d < nearest && s.y < 7) {
        nearest = d
        this.siren = (a.x - s.x) / 24
      }
      const tx = this.lastSeen.x - a.x,
        tz = this.lastSeen.z - a.z
      let yaw = Math.atan2(tx, -tz)
      if (!flying && city(a.x, a.z) && d > 15) {
        const inX = Math.abs(grid(a.x)) <= 5,
          inZ = Math.abs(grid(a.z)) <= 5
        if (inX && (!inZ || Math.abs(tz) > Math.abs(tx))) yaw = tz > 0 ? Math.PI : 0
        else if (inZ) yaw = tx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5
      }
      a.heading += angle(yaw - a.heading) * clamp(dt * 5)
      a.speed = Math.min(Math.hypot(tx, tz) * 1.4, flying ? 54 : level === 1 ? 9 : 18 + level * 4)
      const x = a.x + Math.sin(a.heading) * dt * a.speed,
        z = a.z - Math.cos(a.heading) * dt * a.speed
      if (flying || road(x, z) || !city(x, z)) {
        a.x = x
        a.z = z
      } else {
        a.x -= grid(a.x) * 0.1
        a.z -= grid(a.z) * 0.1
      }
      a.g.position.set(a.x, surface(a.x, a.z) + (flying ? 46 : 0.07), a.z)
      a.g.rotation.y = -a.heading
    })
    if (!level) {
      this.held = this.search = 0
      return
    }
    if (nearest < 44) {
      this.lastSeen.copy(p.pos)
      this.search = 0
    } else this.search += dt
    if (this.search > 6 || (level === 1 && this.search > 3)) s.heat = Math.max(0, s.heat - dt * 0.21)
    if (nearest < 5 && Math.abs(p.speed) < 2) {
      this.held += dt
      if (this.held > 3) this.arrest()
    } else this.held = 0
  }
}
