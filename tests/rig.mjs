import { createServer } from 'vite'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Vector3 } from 'three'
import assert from 'node:assert/strict'
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
try {
  const { Kira } = await server.ssrLoadModule('/src/kira.ts')
  const source = await readFile('public/Kira.glb')
  const asset = await new GLTFLoader().parseAsync(Uint8Array.from(source).buffer, '')
  const player = new Kira(asset)
  const bone = (name) => player.g.getObjectByName(name)
  let meshes = 0
  player.g.traverse((o) => {
    if (o.isSkinnedMesh) meshes++
  })
  assert.equal(meshes, 6)
  assert.ok(player.accents.length > 0)
  const show = (state = {}) => {
    for (let n = 0; n < 75; n++)
      player.animate(1 / 60, {
        speed: 0,
        grounded: true,
        crouch: false,
        swimming: false,
        bikeScale: 0,
        ...state,
      })
    player.g.updateMatrixWorld(true)
    player.g.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  }
  show()
  assert.ok(player.idle.weight > 0.99)
  show({ speed: 4.41 })
  assert.ok(player.walk.weight > 0.99)
  show({ speed: 9 })
  assert.ok(player.run.weight > 0.99)
  show({ grounded: false })
  assert.ok(bone('ShinR').rotation.x > 0.5)
  show({ crouch: true })
  assert.ok(bone('Hips').position.y < 0.7)
  show({ swimming: true, grounded: false })
  assert.ok(bone('Hips').rotation.x > 1)
  show({ bikeScale: 1 })
  const hand = bone('HandR').getWorldPosition(new Vector3())
  console.log('Superbike wrist', hand.toArray())
  assert.ok(hand.distanceTo(new Vector3(0.32, 1.1, -0.54)) < 0.2)
  show()
  assert.ok(Math.abs(bone('Hips').position.y - 0.89) < 0.03)
  assert.ok(Math.abs(bone('ShinR').rotation.x) < 0.01)
  console.log('Rig checks passed')
} finally {
  await server.close()
}
