import * as T from 'three'
import { Atmosphere } from './sky'
import { World } from './world'
import R from '@dimforge/rapier3d-compat'
import { clamp } from './atlas'
import { Landmarks } from './landmarks'
export const presets = ['Potato', 'Low', 'Medium', 'High', 'Ultra', 'Cinematic']
export class View {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(60, 1, 0.07, 7400)
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector('#world')!,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  })
  sky = new Atmosphere(this.scene)
  world: World
  sites: Landmarks
  scale = 1
  quality = 3
  fps = 0
  last = performance.now()
  frames = 0
  adaptive = true
  birds = new T.Group()
  constructor(physics: R.World) {
    this.world = new World(this.scene, physics)
    this.sites = new Landmarks(this.scene, physics)
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 256
    const c = canvas.getContext('2d')!,
      grad = c.createLinearGradient(0, 0, 0, 256)
    for (const [p, col] of [
      [0, '#7ea1e4'],
      [0.37, '#c3d4ff'],
      [0.48, '#ffdcc4'],
      [0.5, '#f3a064'],
      [0.51, '#352f40'],
      [1, '#5b5066'],
    ] as const)
      grad.addColorStop(p, col)
    c.fillStyle = grad
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#ffe9dc'
    c.fillRect(140, 72, 140, 45)
    const env = new T.CanvasTexture(canvas)
    env.mapping = T.EquirectangularReflectionMapping
    env.colorSpace = T.SRGBColorSpace
    this.scene.environment = env
    this.scene.environmentIntensity = 0.6
    this.renderer.toneMapping = T.ACESFilmicToneMapping
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    for (let i = 0; i < 13; i++) {
      const b = new T.BufferGeometry().setFromPoints([
        new T.Vector3(-1, 0.24, 0),
        new T.Vector3(-0.5, 0.26, 0),
        new T.Vector3(0, 0, 0),
        new T.Vector3(0.45, 0.28, 0),
        new T.Vector3(1, 0.29, 0),
      ])
      const bird = new T.Line(b, new T.LineBasicMaterial({ color: 0x262238 }))
      bird.position.set(i * 4, Math.sin(i * 2) * 4 + i * 0.6, Math.cos(i) * 8)
      this.birds.add(bird)
    }
    this.scene.add(this.birds)
    window.addEventListener('resize', () => this.resize())
    const gl = this.renderer.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info')
    const software = info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    this.preset(software ? 1 : matchMedia('(pointer:coarse)').matches ? 1 : 3)
    if (software) {
      this.scale = 0.64
      this.resize()
    }
  }
  preset(n: number) {
    this.quality = n
    this.scale = [0.55, 0.72, 0.88, 1, 1.2, 1.5][n]
    this.world.radius = [2, 2, 3, 3, 4, 5][n]
    this.shadow(n > 1)
    this.resize()
  }
  shadow(on: boolean) {
    this.sky.sun.castShadow = this.renderer.shadowMap.enabled = on
    const shadow = this.sky.sun.shadow
    shadow.mapSize.setScalar(this.quality < 3 ? 512 : this.quality === 3 ? 1024 : 2048)
    shadow.map?.dispose()
    shadow.map = null
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.material.needsUpdate = true
    })
  }
  resize() {
    const ratio = Math.min(
      devicePixelRatio * 1.5,
      this.scale,
      Math.sqrt(3100000 / (innerWidth * innerHeight)),
    )
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
  }
  frame(t: number, h: number, w: number, menu = false) {
    const cam = this.camera
    this.sky.update(cam, t, h, w)
    this.sites.update(cam.position.x, cam.position.y, cam.position.z, t)
    this.world.stream(cam.position.x, cam.position.z, t, this.sky.uniforms.day.value, w === 2 || w === 4)
    this.scene.environmentIntensity = 0.15 + 0.53 * this.sky.uniforms.day.value
    this.renderer.toneMappingExposure = 1.08 + (1 - this.sky.uniforms.day.value) * 0.54
    this.birds.position.copy(cam.position).add(new T.Vector3(56 + Math.sin(t * 0.1) * 25, 31, -128))
    this.renderer.render(this.scene, cam)
    this.frames++
    const now = performance.now(),
      ms = now - this.last
    if (ms > 1200) {
      this.fps = Math.round((this.frames * 1000) / ms)
      this.frames = 0
      this.last = now
      if (this.adaptive && !menu) {
        let next = clamp(
          this.scale + (this.fps < 26 ? -0.09 : this.fps > 44 ? 0.04 : 0),
          0.46,
          [0.6, 0.82, 1, 1.1, 1.36, 1.65][this.quality],
        )
        if (next !== this.scale) {
          this.scale = next
          this.resize()
        }
      }
    }
  }
  intro(t: number) {
    const cam = this.camera,
      a = cam.aspect
    cam.fov = a < 1 ? 60 : 42
    cam.updateProjectionMatrix()
    const distance = a < 1 ? 8.3 : Math.max(7.5, 13.75 / a)
    cam.position.set(3 - distance * 0.61, 4.59 + 0.055 * Math.sin(t * 0.37), 35 + distance * 0.79)
    cam.rotation.order = 'YXZ'
    cam.rotation.y = -0.658 + (a < 1 ? 0.03 : 0.132 * Math.min(2.1, a))
    cam.rotation.x = a < 1 ? 0.11 : -0.011
    cam.rotation.z = 0
    this.frame(t, 17.13, 0, true)
  }
}
export function shade(w: number, d: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!,
    grad = ctx.createRadialGradient(64, 64, 25, 64, 64, 64)
  grad.addColorStop(0, 'rgba(0,0,8,.93)')
  grad.addColorStop(0.6, 'rgba(0,0,8,.55)')
  grad.addColorStop(1, 'rgba(0,0,8,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.049
  return mesh
}
