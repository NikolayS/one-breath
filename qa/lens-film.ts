// Use the game's batched hardware and skinned hand. The centre of a finger
// joint alone doesn't tell us if the pad has passed through a lens.
import assert from 'node:assert/strict'
import { DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, Raycaster } from 'three'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'
import { Athlete, strokePose } from '../src/diver.ts'
import { Dive } from '../src/engine.ts'
import { MASK, SWIM, FLUID, MEMBRANE } from '../src/eyewear.ts'
import { demo, timeline } from '../src/film.ts'
import { lensFilm } from '../src/lens-film.ts'
import { Sea, V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'

for (const target of [25, 50, 100]) for (const optic of [MASK, SWIM, FLUID, MEMBRANE]) {
  const pool = target !== 25
  if (pool && optic === MASK) continue
  const kit = optic ? { optic, clip: 0x48e0e0 } : {}
  const world = cameraScene(2,kit)
  const code = pool ? 'DYN' : 'CWT', site = sites[pool ? 4 : 0]
  const dive = world.dive = new Dive({site, code, target, perks:kit, system:'AIDA'})
  const movie = timeline(demo(code,site.id,target,kit,'AIDA'))
  const sea = Object.assign(Object.create(Sea.prototype), {mats:new Map(), u:{}})
  const actor = world.player = new Athlete(new Group(),sea,kit)
  const { suit, heldMask } = actor
  let shell: Mesh
  heldMask.traverse(o => {
    if (o instanceof Mesh && o.material.userData.optical) shell = o
  })
  assert(shell)
  const original = shell.geometry
  const glass = lensFilm(heldMask, {value:null})
  assert(glass)
  const lens = new Mesh(glass.film.geometry,new MeshBasicMaterial({side:DoubleSide}))
  const { joints } = suit.mesh.geometry.attributes
  const hand = Array.from({length:joints.count},(_,i)=>i)
    .filter(i=>suit.list[joints.getX(i)].name.startsWith('RightHand'))
  const pos = V(), inward = V(0,0,-1), ray = new Raycaster()
  const intoMask = new Matrix4()
  let frames = 0, lifts = 0, min = Infinity, max = -Infinity
  for (let i = 0; i < 94; i++) {
    const t = movie.finish + (optic ? 2.6 : 1.47) + i/60
    movie.sample(dive,t)
    world.time = t - movie.start
    world.render(0)
    world.camera.updateMatrixWorld()
    actor.root.updateMatrixWorld(true)
    const pose = strokePose(dive,0,world.time)
    glass.prepare(world.camera)
    if (pose.remove > .55 && pose.remove < .77) {
      assert(glass.film.visible, 'Opaque inner lens')
      assert.equal(shell.geometry.index.count + lens.geometry.index.count, original.index.count)
      assert.equal(shell.geometry.attributes.position, original.attributes.position)
      lifts++
    }
    glass.restore()
    assert.equal(shell.geometry,original)
    if (pose.remove < .5) continue
    assert(heldMask.visible)
    intoMask.copy(shell.matrixWorld).invert().multiply(actor.root.matrixWorld)
    const points = skin(suit,hand)
    let closest = Infinity
    for (let k=0; k<points.length; k+=3) {
      pos.fromArray(points,k).applyMatrix4(intoMask)
      if (Math.abs(pos.x)>.071 || pos.y<.71 || pos.y>.767) continue
      const z = pos.z
      ray.set(pos.setZ(.3),inward)
      const hit = ray.intersectObject(lens,false)[0]
      if (hit) closest = Math.min(closest,z-hit.point.z)
    }
    min = Math.min(min,closest)
    max = Math.max(max,closest)
    frames++
  }
  assert(lifts>8 && frames>80)
  console.log(code,target,'· optic',optic,'· skin to glass', (1000*min).toFixed(2),'to',(1000*max).toFixed(2),'mm')
  assert(min>0 && max<.009, 'Finger pierced or lost the lens')
  // A frontal camera must still see mirrored glass. Seeking before
  // removal should leave neither holes in the frame nor a second mask.
  world.camera.position.copy(shell.localToWorld(V(0,.74,1)))
  glass.prepare(world.camera)
  assert(!glass.film.visible && shell.geometry===original)
  movie.sample(dive,movie.finish+.1)
  world.render(0)
  glass.prepare(world.camera)
  assert(!heldMask.visible && !glass.film.visible)
  glass.dispose()
}
