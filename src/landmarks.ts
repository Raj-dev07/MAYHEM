import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { box, mat, part } from './models'
import { ground, hash, places } from './atlas'
import { tide } from './sky'
type Site = { g: T.Group; solids: R.ColliderDesc[]; active: R.Collider[] }
/** Small authored sites are activated independently of the generated city blocks. */
export class Landmarks {
  sites: Site[] = []
  fish = new T.Group()
  crates: { mesh: T.Mesh; body: R.RigidBody }[] = []
  constructor(
    public scene: T.Scene,
    public physics: R.World,
  ) {
    const site = (x: number, z: number) => {
      const g = new T.Group(),
        solids: R.ColliderDesc[] = []
      g.position.set(x, 3, z)
      scene.add(g)
      this.sites.push({ g, solids, active: [] })
      function wall(
        color: number,
        u: number,
        y: number,
        v: number,
        w: number,
        h: number,
        d: number,
        solid = true,
      ) {
        const mesh = box(g, color, u, y, v, w, h, d)
        if (solid)
          solids.push(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x + u, 3 + y, z + v))
        return mesh
      }
      return { g, wall, solids }
    }
    // Covered section cut into the western ridge
    {
      const { g, wall } = site(-3870, -768)
      for (const sign of [-1, 1]) wall(0x5c6171, 0, 5, sign * 12, 330, 10, 2)
      wall(0x36414b, 0, 11, 0, 334, 4, 28)
      wall(0x36634c, 0, 14, 0, 330, 3, 36, false)
      for (let k = -150; k <= 150; k += 20) box(g, 0xffebaf, k, 8.8, 0, 3, 0.21, 2, true)
    }
    for (const [x, z] of [
      [4608, -768],
      [-672, -5280],
    ]) {
      const { g, wall } = site(x, z)
      wall(0xd3cdc4, 51, 18, 60, 9, 36, 9)
      wall(0x2a4d65, 51, 37, 60, 18, 6, 18)
      wall(0xe6eaf0, 51, 41, 60, 21, 2, 21)
      box(g, 0xff4e2b, 51, 44, 60, 0.85, 4, 0.85, true)
      for (let n = -4; n < 5; n++) {
        const v = n * 75 + 32
        for (const sign of [-1, 1]) wall(0xa4acbc, -64, 7, v + 24 * sign, 44, 14, 1)
        wall(0x718397, -64, 14, v, 46, 1, 51)
        wall(0x596879, -85, 7, v, 2, 14, 48)
      }
      for (let k = -550; k < 550; k += 40)
        for (const sign of [-1, 1]) box(g, 0x59edff, sign * 28, 0.3, k, 0.54, 0.56, 0.54, true)
    }
    for (const [x, z] of [
      [-3270, 4896],
      [1560, 4896],
      [-4760, -768],
    ]) {
      const { wall } = site(x, z)
      for (let n = -6; n <= 6; n++)
        for (const sign of [-1, 1]) {
          const u = n * 24,
            v = sign * 33,
            h = 4 + hash(u, x) * 3
          wall(0xffdeab, u, h / 2, v, 13, h, 12)
          wall(0xa34232, u, h, v, 15, 1.4, 14, false)
          wall(0x194059, u, 1.62, v - sign * 6, 3, 3.24, 0.27, false)
          for (const side of [-1, 1])
            wall(0x2c5062, u + side * 4.7, 2.4, v - sign * 6, 2, 2, 0.27, false)
        }
    }
    const port = site(1710, 384)
    for (let n = 0; n < 30; n++) {
      const u = (n % 5) * 13,
        v = Math.floor(n / 5) * 8 + 15,
        h = 2.6 * (1 + (n % 3))
      port.wall([0xca4222, 0x295b76, 0xeb9b1c, 0x267f70][n % 4], u, h / 2, v, 11, h, 3)
    }
    for (let i = 0; i < 3; i++) {
      const x = i * 23
      port.wall(0xef7733, x, 16, -19, 2, 32, 3)
      port.wall(0xffac27, x, 30, -19, 2, 2, 54)
    }
    for (const [, x, z] of places.slice(10, 16)) {
      const { wall, solids } = site(x + 28, z + 26)
      for (const u of [-14, 14])
        for (const v of [-11, 11])
          solids.push(
            R.ColliderDesc.cuboid(0.42, 2.55, 0.42).setTranslation(x + 28 + u, 5.55, z + 26 + v),
          )
      solids.push(R.ColliderDesc.cuboid(15.5, 0.76, 13.5).setTranslation(x + 28, 8.57, z + 26))
      wall(0x495772, 0, 2.38, 12, 28, 4.76, 0.56)
      wall(0x94a4b6, 14, 2.38, 0, 0.48, 4.76, 24)
      for (let i = -1; i <= 1; i++) wall(0x263847, i * 8, 1.05, 8, 5, 2.1, 2.3)
    }
    // Movable cargo outside the garage
    const { solids } = site(-73, 99)
    solids.push(R.ColliderDesc.cuboid(13, 0.2, 10).setTranslation(-73, 2.83, 99))
    for (let i = 0; i < 6; i++) {
      const body = physics.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(-79 + (i % 3) * 1.41, 3.7 + Math.floor(i / 3) * 1.33, 100)
          .setCcdEnabled(true),
      )
      physics.createCollider(R.ColliderDesc.cuboid(0.64, 0.64, 0.64).setMass(18), body)
      const mesh = box(scene, 0xc27731, 0, 0, 0, 1.28, 1.28, 1.28)
      box(mesh, 0x453426, 0, 0, 0, 0.12, 1.01, 1.01)
      this.crates.push({ body, mesh })
    }
    const geo = new T.SphereGeometry(0.5, 7, 5)
    for (let n = 0; n < 18; n++) part(this.fish, geo, mat(n % 3 === 1 ? 0xff9f24 : 0x83d4ca))
    scene.add(this.fish)
  }
  update(x: number, y: number, z: number, t: number) {
    for (const { g, solids, active } of this.sites) {
      const close = Math.hypot(x - g.position.x, z - g.position.z) < 650
      g.visible = close
      if (close && !active.length)
        for (const desc of solids) active.push(this.physics.createCollider(desc))
      if (!close && active.length) {
        for (const c of active) this.physics.removeCollider(c, true)
        active.length = 0
      }
    }
    for (const [i, { mesh, body }] of this.crates.entries()) {
      const on = Math.hypot(x + 73, z - 99) < 230
      if (body.isEnabled() !== on) body.setEnabled(on)
      mesh.visible = on
      if (!on) continue
      const v = body.translation()
      if (v.y < -10) {
        body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        body.setTranslation({ x: -79 + i * 1.41, y: 4, z: 100 }, true)
      }
      mesh.position.copy(v)
      mesh.quaternion.copy(body.rotation())
    }
    this.fish.visible = y < tide(t)
    if (this.fish.visible)
      this.fish.children.forEach((o, i) => {
        const a = i * 1.5 + t * 0.54
        o.position.set(x + Math.sin(a) * 6, y - 1 + Math.cos(t + i) * 1.6, z + 7 * Math.cos(a))
        o.rotation.y = a
        o.scale.set(0.6, 0.15, 0.14)
        o.visible = ground(o.position.x, o.position.z) < o.position.y
      })
  }
}
