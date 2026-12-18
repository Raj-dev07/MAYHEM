import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { State, Point } from './story'
import { surface, road, clamp, limit, ground, grid } from './atlas'
import { tide, wave } from './sky'
import { View, shade } from './render'
import { Input } from './input'
import { kind, vehicle, paint, box, mat } from './models'
import { Kira } from './kira'
import { AudioBus } from './sound'
export const step = 1 / 60
export const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))
export class Pilot {
  body!: R.RigidBody
  ride!: ReturnType<typeof vehicle>
  speed = 0
  steer = 0
  rpm = 0
  gear = 1
  mode = 0
  orbit = 0
  tilt = 0.18
  pitch = 0
  bank = 0
  wet = false
  grounded = true
  swimming = false
  crouch = false
  park = new T.Vector3()
  facing = 0
  idle = 0
  lastHit = -2
  air = 0
  drift = false
  transition = 0
  head!: T.SpotLight
  cabin = new T.Group()
  wheel = new T.Group()
  bounce = 0
  spring = 0
  ramp = new T.Group()
  constructor(
    public view: View,
    public physics: R.World,
    public input: Input,
    public audio: AudioBus,
    public s: State,
    public say: (m: string) => void,
    public readonly person: Kira,
  ) {
    physics.timestep = step
    this.person.g.add(shade(1.15, 1.15))
    view.scene.add(this.person.g)
    this.reset()
    const plank = box(this.ramp, 0xe6a51a, 3, 4.22, -80, 6, 0.23, 10.4)
    plank.rotation.x = 0.26
    for (let i = 0; i < 4; i++)
      box(this.ramp, 0x121212, 3, 3.51 + i * 0.54, -77 - i * 2, 5.96, 0.12, 0.68).rotation.x = 0.26
    view.scene.add(this.ramp, view.camera)
    view.camera.add(this.cabin)
    box(this.cabin, 0x141826, 0, -0.59, -0.67, 2, 0.37, 0.3)
    box(this.cabin, 0x262d39, 0, -0.536, -0.58, 1.6, 0.29, 0.29)
    for (const side of [-1, 1])
      box(this.cabin, 0x172033, side * 0.76, 0.02, -0.63, 0.096, 1.5, 0.11).rotation.z = 0.28 * side
    box(this.cabin, 0x111219, 0, 0.523, -0.64, 1.52, 0.106, 0.16)
    this.cabin.add(this.wheel)
    this.wheel.position.set(-0.071, -0.368, -0.405)
    this.wheel.add(new T.Mesh(new T.TorusGeometry(0.167, 0.016, 8, 36), mat(0x151622)))
    box(this.wheel, 0x272833, 0, 0, 0, 0.336, 0.045, 0.039)
    box(this.wheel, 0xffb82d, 0, 0.169, 0, 0.032, 0.028, 0.034)
    for (let i = 0; i < 16; i++)
      box(
        this.cabin,
        i < 12 ? 0x8dded8 : 0xff5a19,
        -0.25 + i * 0.019,
        -0.345,
        -0.564,
        0.015,
        0.021,
        0.01,
        true,
      )
  }
  get type() {
    return this.s.inside ? kind(this.s.id) : 'foot'
  }
  get airship() {
    return this.type === 'plane' || this.type === 'heli'
  }
  get floor() {
    return surface(this.s.x, this.s.z)
  }
  get pos() {
    const { x, y, z } = this.s
    return new T.Vector3(x, y, z)
  }
  disposeModel(m: T.Group) {
    this.view.scene.remove(m)
    m.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        if (o.material.map) {
          o.material.map.dispose()
          o.material.dispose()
        }
      }
    })
  }
  reset() {
    const s = this.s
    if (this.ride) {
      this.disposeModel(this.ride.g)
    }
    this.ride = vehicle(s.id, paint[s.paint])
    this.ride.g.add(shade(3.9, 7.3))
    this.head = new T.SpotLight(0xffefdc, 120, 50, 0.55, 0.63, 1.3)
    this.head.position.set(0, 0.74, -2.27)
    this.head.target.position.set(0, 0.14, -16)
    this.ride.g.add(this.head, this.head.target)
    this.person.customize(s.shirt, s.skin)
    this.view.scene.add(this.ride.g)
    this.park.set(s.x, s.y, s.z)
    this.ride.g.position.copy(this.park)
    this.ride.g.rotation.y = -s.yaw
    this.bind()
  }
  bind() {
    if (this.body) this.physics.removeRigidBody(this.body)
    const s = this.s,
      k = this.type
    this.body = this.physics.createRigidBody(
      R.RigidBodyDesc.dynamic().lockRotations().setCcdEnabled(true).setTranslation(s.x, s.y, s.z),
    )
    const [w, h, d] =
      k === 'foot'
        ? [0.31, 0.85, 0.31]
        : k === 'bike'
          ? [0.39, 0.57, 1.15]
          : this.airship
            ? [1.6, 1.28, 3.4]
            : s.id === 9
              ? [1.27, 1.5, 5]
              : [1, 0.62, 2.26]
    this.physics.createCollider(
      R.ColliderDesc.cuboid(w, h, d)
        .setTranslation(0, h, 0)
        .setMass(k === 'foot' ? 72 : k === 'bike' ? 203 : 1400)
        .setFriction(0.24)
        .setRestitution(0.08),
      this.body,
    )
    this.speed = this.pitch = this.bank = this.steer = this.orbit = this.spring = this.bounce = 0
    this.tilt = 0.18
    this.gear = 1
    this.facing = s.yaw
    this.idle = 3
  }
  move(p: Point, id = this.s.id) {
    const s = this.s
    s.id = id
    s.inside = true
    s.x = p[0]
    s.z = p[1]
    s.y = p[2] ?? Math.max(surface(s.x, s.z), tide(s.t))
    s.yaw = 0
    s.damage = 0
    s.health = 100
    this.reset()
    this.camera(1)
  }
  interact() {
    const s = this.s
    if (s.inside) {
      if (Math.abs(this.speed) > 6 || (s.y > this.floor + 5 && this.airship)) {
        this.say('Slow down and land to exit')
        return
      }
      this.park.copy(this.pos)
      this.ride.g.position.copy(this.park)
      s.inside = false
      s.x -= Math.cos(s.yaw) * 2.32
      s.z -= Math.sin(s.yaw) * 2.32
      s.y = Math.max(s.y, this.floor)
    } else if (this.park.distanceTo(this.pos) < 6) {
      s.inside = true
      s.x = this.park.x
      s.z = this.park.z
      s.y = this.park.y
      s.yaw = -this.ride.g.rotation.y
    } else {
      this.say('Get closer to your vehicle • G opens garage')
      return
    }
    this.transition = 0.38
    this.bind()
  }
  hit(v: number) {
    const s = this.s
    if (s.t - this.lastHit < 0.8 || v < 3) return
    this.lastHit = s.t
    this.audio.tone(108, 0.37, 0.2, 27, 0, 'sawtooth')
    if (!s.sandbox) {
      s.damage = clamp(s.damage + v * 0.84, 0, 100)
      s.health -= Math.max(0, v - 8) * 0.44
    }
    if (v > 9) s.heat = Math.min(6, s.heat + 0.86)
  }
  step() {
    const s = this.s,
      k = this.type,
      i = this.input,
      f = i.forward,
      r = i.right,
      brake = i.on('Space'),
      dt = step,
      vel = this.body.linvel()
    const floor = this.floor,
      sea = wave(s.x, s.z, s.t),
      deep = floor < sea - 0.61,
      v = Math.abs(this.speed)
    this.wet = s.weather === 2 || s.weather === 4
    this.swimming = deep && k === 'foot'
    this.ramp.visible = s.job === 7
    this.grounded = s.y <= floor + 0.13 && vel.y <= 1
    let vx = vel.x,
      vz = vel.z,
      vy = vel.y
    if (k === 'foot') {
      this.crouch = i.on('KeyC')
      const sprint = i.on('ShiftLeft') && s.stamina > 1 && f !== 0
      const pace = this.swimming ? 4.2 : this.crouch ? 1.81 : sprint ? 9 : 4.41
      s.stamina = clamp(s.stamina + dt * (sprint ? -14 : 9), 0, 100)
      const m = Math.max(1, Math.hypot(f, r))
      vx = ((Math.sin(s.yaw) * f + Math.cos(s.yaw) * r) * pace) / m
      vz = ((-Math.cos(s.yaw) * f + Math.sin(s.yaw) * r) * pace) / m
      this.speed = Math.hypot(vx, vz)
      if (this.speed > 0.1) this.facing += angle(Math.atan2(vx, -vz) - this.facing) * 0.21
      if (this.swimming) vy = this.crouch ? -3 : brake ? 4 : clamp((sea - 0.93 - s.y) * 3, -3, 3)
      else if (this.grounded && brake) vy = 6.7
    } else {
      this.steer += (r - this.steer) * 0.097
      const aircraft = this.airship,
        boat = k === 'boat',
        bike = k === 'bike',
        heli = k === 'heli',
        hand = brake && !aircraft
      const grip = (this.wet ? 0.73 : 1) * (road(s.x, s.z) ? 1 : 0.65)
      const max =
        (boat
          ? 34
          : heli
            ? 54
            : aircraft
              ? 114
              : bike
                ? 55
                : [82, 76, 64, 48, 46, 43, 61, 47, 56, 28, 37][s.id]) *
        (1 - s.damage * 0.005)
      if (!i.options.manual || aircraft || boat)
        this.gear = Math.min(6, 1 + Math.floor((v / max) * 5.72))
      const rev = v / ((max * this.gear) / 6)
      this.rpm = clamp(900 + rev * 5930, 900, 8000)
      const braking = f * this.speed < 0
      let acc =
        (braking
          ? 19 * grip
          : f > 0
            ? (aircraft ? 12 : boat ? 9 : 13) * (1 - 0.4 * (rev - 0.52) ** 2)
            : 7) * f
      if (rev > 1.13 && !braking && f > 0) acc = 0
      if (!f) acc = -Math.sign(this.speed) * Math.min(v / dt, aircraft ? 1.6 : 2.9)
      if (hand) acc -= Math.sign(this.speed) * Math.min(v / dt, 14)
      this.speed = clamp(this.speed + dt * (acc - (this.speed * v * 5) / max ** 2), -11, max)
      if ((boat && !deep) || (deep && !boat && !aircraft)) this.speed *= 0.935
      if (deep && !boat && !aircraft) {
        if (s.t - this.lastHit > 2) {
          this.say('Deep water • Exit or use the garage')
          this.lastHit = s.t
        }
      }
      const yawrate = aircraft
        ? heli
          ? 1.5
          : 0.62
        : boat
          ? 1.09
          : Math.min(1.95, 16 / (v + 6) + 0.57) * (hand ? 1.57 : 1)
      s.yaw += dt * this.steer * yawrate * (heli ? 1 : clamp(this.speed / 6, -1, 1))
      this.drift = !aircraft && !boat && (hand || (Math.abs(this.steer) > 0.86 && v > 27)) && v > 7
      if (this.drift && (s.t * 4) % 1 < 0.07) this.audio.tone(460, 0.16, 0.037, 322, 0, 'sawtooth')
      const blend = aircraft || boat ? 0.079 : hand ? 0.029 : 0.215 * grip
      vx += (Math.sin(s.yaw) * this.speed - vx) * blend
      vz += (-Math.cos(s.yaw) * this.speed - vz) * blend
      const rise = Number(i.on('KeyQ') || brake) - Number(i.on('KeyZ') || i.on('KeyC'))
      if (aircraft) {
        this.bank += (-this.steer * (heli ? 0.28 : 0.68) - this.bank) * 0.06
        const lift = heli ? 1 : clamp((v - 18) / 14)
        this.pitch += ((heli ? -0.13 * f : rise * 0.57) * lift - this.pitch) * 0.046
        const vertical = heli
          ? rise * 17
          : lift * (Math.sin(this.pitch) * v + clamp((v - 28) * 0.42, 0, 4.7)) - (1 - lift) * 12
        vy += (vertical - vy) * 0.075
      } else if (boat) {
        vy = clamp((sea - s.y) * 5, -3, 3)
        this.bank += (Math.sin(s.t * 1.8) * 0.066 - this.steer * 0.16 - this.bank) * 0.046
        this.pitch = Math.sin(s.t * 2.1) * 0.035 + v * 0.002
      } else {
        this.bank += ((bike ? -1 : 0.14) * this.steer * clamp(v / 17) * 0.69 - this.bank) * 0.083
        this.pitch += ((this.speed > 0 ? acc : 0) * 0.0028 - this.pitch) * 0.095
        if (this.grounded) {
          const rough = road(s.x, s.z) ? 0.003 : 0.035
          this.spring += (Math.sin(s.t * 24) * rough * clamp(v / 12) - this.bounce) * dt * 120
        }
        this.spring -= this.spring * dt * 9
        this.bounce = clamp(this.bounce + this.spring * dt, -0.106, 0.096)
        if (deep) vy = (sea - 0.5 - s.y) * 3
        if (
          s.job === 7 &&
          Math.abs(s.x - 3) < 3.5 &&
          s.z < -75 &&
          s.z > -85 &&
          this.speed > 3 &&
          s.y < 6
        )
          vy = this.speed * 0.278
      }
    }
    this.body.setRotation({ x: 0, y: -Math.sin(s.yaw / 2), z: 0, w: Math.cos(s.yaw / 2) }, true)
    this.body.setLinvel({ x: vx, y: vy, z: vz }, true)
    this.physics.step()
    const p = this.body.translation(),
      after = this.body.linvel(),
      impact = Math.hypot(after.x - vx, after.z - vz)
    if (impact > 2) {
      this.hit(impact)
      this.speed *= 0.26
    }
    s.x = clamp(p.x, -limit, limit)
    s.z = clamp(p.z, -limit, limit)
    s.y = clamp(p.y, this.floor, 780)
    if (p.y < this.floor) {
      if (vy < -12) this.hit(-vy)
      if (vy < -2) this.spring = vy * 0.17
      this.body.setLinvel({ ...after, y: 0 }, true)
    }
    this.body.setTranslation({ x: s.x, y: s.y, z: s.z }, true)
    if (s.health <= 0) {
      s.cash = Math.max(0, s.cash - 150)
      this.move([-384, -384], 0)
      this.say('Recovered at Central Hospital • $150')
    }
  }
  sync(dt: number) {
    const s = this.s,
      k = this.type,
      ride = this.ride,
      h = this.person
    if (s.inside) {
      ride.g.position.copy(this.pos)
      ride.body.position.y = this.bounce
      ride.body.scale.z = 1 - s.damage * 0.0008
      ride.g.rotation.set(this.pitch, -s.yaw, this.bank, 'YXZ')
      for (const wheel of ride.wheels) {
        wheel.rotation.x -= (this.speed * dt) / 0.375
        if (wheel.position.z < 0 && !this.airship) wheel.rotation.y = -this.steer * 0.41
      }
      if (ride.rotor) ride.rotor.rotation.y = s.t * 24
      if (ride.steer) ride.steer.rotation.z = -this.steer * 1.9
    }
    this.head.visible = s.inside && (s.hour < 6.5 || s.hour > 17.7 || this.wet)
    this.transition = Math.max(0, this.transition - dt)
    h.g.visible = (!s.inside || k === 'bike') && this.mode !== 1
    if (h.g.visible) {
      const bike = k === 'bike'
      h.g.position.copy(this.pos)
      h.g.rotation.set(0, bike ? -s.yaw : -this.facing, bike ? this.bank : 0, 'YXZ')
      h.animate(dt, {
        speed: this.speed,
        grounded: this.grounded,
        crouch: this.crouch,
        swimming: this.swimming,
        bikeScale: bike ? ride.g.scale.y : 0,
      })
    }
    this.camera(dt)
  }
  camera(dt: number) {
    const s = this.s,
      cam = this.view.camera,
      i = this.input
    if (i.dx || i.dy) this.idle = 0
    else this.idle += dt
    if (!s.inside) s.yaw += i.dx
    else if (this.mode !== 1) this.orbit += i.dx
    this.tilt = clamp(this.tilt + i.dy, -0.65, 1.14)
    i.dx = i.dy = 0
    if (this.idle > 1 && s.inside && Math.abs(this.speed) > 2)
      this.orbit = angle(this.orbit) * Math.exp(-dt * 3)
    const a = s.yaw + (this.mode === 3 ? s.t * 0.28 : this.orbit),
      dir = new T.Vector3(Math.sin(a), 0, -Math.cos(a))
    const target = this.pos
    target.y += s.inside ? 1.19 : this.crouch ? 0.89 : 1.17
    const dist = (this.airship ? 16 : s.inside ? 7 : 3.32) * (this.mode >= 2 ? 1.75 : 1)
    const goal = target.clone().addScaledVector(dir, -dist * Math.cos(this.tilt))
    goal.y += dist * Math.sin(this.tilt) + 0.72
    this.cabin.visible = this.mode === 1 && this.type === 'car'
    this.wheel.rotation.z = -this.steer * 1.7
    if (this.mode === 1) {
      goal.copy(target)
      if (s.inside) goal.y += 0.17
      if (s.inside)
        goal.addScaledVector(
          dir,
          this.airship ? 4.7 : this.type === 'boat' ? 3.2 : 2.48 * this.ride.g.scale.z,
        )
      if (!s.inside) goal.y = s.y + (this.swimming ? 1.12 : this.crouch ? 1 : 1.62)
      target.copy(goal).addScaledVector(dir, 10)
      target.y -= 10 * Math.sin(this.tilt - 0.18)
    } else {
      const delta = goal.clone().sub(target),
        length = delta.length()
      delta.normalize()
      const hit = this.physics.castRay(
        new R.Ray(target, delta),
        length,
        true,
        undefined,
        undefined,
        undefined,
        this.body,
      )
      if (hit) goal.copy(target).addScaledVector(delta, Math.max(0.45, hit.timeOfImpact - 0.35))
      target.addScaledVector(dir, 1.68)
    }
    goal.y = Math.max(ground(goal.x, goal.z) + 0.31, goal.y)
    cam.position.lerp(goal, this.mode === 1 ? 1 : 1 - Math.exp(-dt * (this.transition ? 5 : 15)))
    cam.lookAt(target)
    cam.fov = this.mode === 1 ? 76 : 61 + clamp(Math.abs(this.speed) * 0.195, 0, 14)
    cam.updateProjectionMatrix()
  }
}
