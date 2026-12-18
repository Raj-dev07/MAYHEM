import * as T from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { clamp } from './atlas'
import { paint } from './models'

type Pose = {
  speed: number
  grounded: boolean
  crouch: boolean
  swimming: boolean
  bikeScale: number
}

/** One rig for the lifetime of the player, independent of vehicle respawns. */
export class Kira {
  readonly g = new T.Group()
  private readonly mixer: T.AnimationMixer
  private readonly idle: T.AnimationAction
  private readonly walk: T.AnimationAction
  private readonly run: T.AnimationAction
  private readonly joints: Record<string, T.Bone> = {}
  private readonly offsets: { bone: T.Bone; q: T.Quaternion; pos: T.Vector3 }[] = []
  private modified = false
  private skin!: T.MeshStandardMaterial
  private colors!: T.BufferAttribute
  private readonly accents: number[] = []
  private readonly original = new T.Color()
  private low = 0
  private water = 0
  private jump = 0

  static async load() {
    return new Kira(await new GLTFLoader().loadAsync('/Kira.glb'))
  }

  private constructor({ scene, animations }: GLTF) {
    // The asset looks along +Z, while forward in the game is -Z.
    scene.rotation.y = Math.PI
    this.g.add(scene)
    this.g.visible = false
    const color = new T.Color()
    scene.traverse((o) => {
      if (o instanceof T.Bone) {
        this.joints[o.name] = o
        this.offsets.push({ bone: o, q: o.quaternion.clone(), pos: o.position.clone() })
      }
      if (!(o instanceof T.SkinnedMesh)) return
      o.castShadow = o.receiveShadow = true
      // The player is always beside the camera. Avoid per-frame skinned bounds.
      o.frustumCulled = false
      if (o.material.name === 'Skin') this.skin = o.material
      if (o.material.name === 'Fabric') {
        this.colors = o.geometry.attributes.color
        for (let i = 0; i < this.colors.count; i++) {
          color.fromBufferAttribute(this.colors, i)
          if (color.getHex() === 0x00aec2) {
            this.accents.push(i)
            this.original.copy(color)
          }
        }
      }
    })
    this.mixer = new T.AnimationMixer(scene)
    const play = (name: string, weight: number) => {
      const clip = T.AnimationClip.findByName(animations, name)
      if (!clip) throw new Error('Kira.glb is missing ' + name)
      return this.mixer.clipAction(clip).setEffectiveWeight(weight).play()
    }
    this.idle = play('Idle', 1)
    this.walk = play('Walk', 0)
    this.run = play('Run', 0)
  }

  customize(accent: number, skin: number) {
    // Preserve all of the authored vertex shading and the original default palette.
    const c = accent === 2 ? this.original : new T.Color(paint[accent])
    for (const i of this.accents) this.colors.setXYZ(i, c.r, c.g, c.b)
    this.colors.needsUpdate = true
    this.skin.color.set([0xffffff, 0xffcfb2, 0x9c6c5b][skin])
  }

  animate(dt: number, { speed, grounded, crouch, swimming, bikeScale }: Pose) {
    const bike = bikeScale > 0
    const movement = bike || swimming || !grounded ? 0 : speed
    const moving = clamp(movement / 1.4)
    const fast = clamp((movement - 4.5) / 2)
    const blend = 1 - Math.exp(-dt * 16)
    const smooth = (previous: number, goal: number) => previous + (goal - previous) * blend
    const walk = smooth(this.walk.weight, moving * (1 - fast))
    const run = smooth(this.run.weight, moving * fast)
    this.idle.setEffectiveWeight(1 - walk - run)
    this.walk.setEffectiveWeight(walk).setEffectiveTimeScale(clamp(movement / 2.7, 0.65, 1.55))
    this.run.setEffectiveWeight(run).setEffectiveTimeScale(clamp(movement / 6.7, 0.75, 1.5))
    if (this.modified) {
      for (const { bone, q, pos } of this.offsets) {
        bone.quaternion.copy(q)
        bone.position.copy(pos)
      }
      this.modified = false
    }
    this.mixer.update(dt)
    this.low = smooth(this.low, Number(crouch && !bike && !swimming))
    this.water = smooth(this.water, Number(swimming && !bike))
    this.jump = smooth(this.jump, Number(!grounded && !swimming && !bike))

    if (!bike && this.low + this.water + this.jump < 0.001) return
    // Preserve the clip sample so procedural offsets never accumulate.
    for (const { bone, q, pos } of this.offsets) {
      q.copy(bone.quaternion)
      pos.copy(bone.position)
    }
    this.modified = true
    const adjust = (name: string, x: number, z = 0) => {
      const bone = this.joints[name]
      bone.rotateX(x)
      if (z) bone.rotateZ(z)
    }
    const hip = this.joints.Hips
    if (bike) {
      hip.position.set(0, 0.93 * bikeScale, -0.18 * bikeScale)
      adjust('Spine', 0.7)
      adjust('Neck', -0.49)
    } else {
      hip.position.y -= this.low * 0.32
      adjust('Hips', this.water * 1.19)
      adjust('Spine', this.low * 0.53 + this.jump * 0.16)
      adjust('Neck', -this.low * 0.35 - this.water * 0.64)
    }
    for (const side of ['L', 'R']) {
      const sign = side === 'L' ? 1 : -1
      if (bike) {
        adjust('Thigh' + side, -1.22, sign * 0.43)
        adjust('Shin' + side, 1.49)
        adjust('Foot' + side, -0.23)
        adjust('UpperArm' + side, -1.69, sign * 0.18)
        adjust('Forearm' + side, -0.52)
      } else {
        const kick = Math.sin(this.mixer.time * 7) * this.water * sign
        adjust('Thigh' + side, -0.77 * this.low - 0.47 * this.jump + kick * 0.32)
        adjust('Shin' + side, 1.8 * this.low + 0.84 * this.jump + 0.22 * this.water)
        adjust('Foot' + side, -1.03 * this.low - 0.14 * this.jump)
        adjust(
          'UpperArm' + side,
          -0.66 * this.low - 1.85 * this.water + kick * 0.84,
          sign * (0.45 * this.jump + 0.39 * this.water),
        )
        adjust('Forearm' + side, -0.36 * this.low - 0.4 * this.water)
      }
    }
  }
}
