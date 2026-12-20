import assert from 'node:assert/strict'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster } from '../docs/assets/three.module.min.js'
import { SurfacePlan } from '../docs/at-buoy.js'
import { strokePose } from '../docs/diver.js'
import { Dive, events } from '../docs/engine.js'
import { fresh, extendKit, gear, buy, loadout } from '../docs/equipment.js'
import { MASK, FLUID, MEMBRANE, SWIM, clubGoggles, facePreview } from '../docs/eyewear.js'
import { demo, timeline } from '../docs/film.js'
import { V } from '../docs/ocean.js'
import { address } from '../docs/routes.js'
import { sites } from '../docs/world.js'
import { cameraScene } from './camera-scene.mjs'

const state = fresh()
const initial = structuredClone(state)
state.owned = [...state.equipped]
extendKit(extendKit(state))
assert.deepEqual(state, initial)
assert.equal(address('shop', 2), '#shop/masks')
assert.equal(new Dive({ code: 'DYN', target: 50, perks: {} }).gear.optic, SWIM)
for (const clip of gear.filter(g => g.s === 6)) {
  const saved = { clip: clip.price ? clip.color : null }
  const old = new Dive({ code: 'DYN', target: 100, perks: saved })
  assert.equal(old.gear.clipModel, clip.model)
  assert.equal(old.gear.clip, clip.color)
  assert(!('optic' in saved))
}
assert.equal(loadout(state, events.CWT).perks.clip, null)
assert.equal(loadout(state, events.DYN).perks.clipModel, 0)
const line = new Dive({ site: sites[2], target: 20, code: 'CWT', perks: loadout(state, events.CWT).perks })
const plan = new SurfacePlan(line, state)
for (const id of ['0-0', '6-1', '2-7', '2-6', '6-2']) plan.face(id)
assert.equal(plan.build(), null)
plan.face(clubGoggles)
const { next, changes } = plan.build()
assert.equal(changes.equipped[2], clubGoggles)
assert.equal(next.gear.optic, FLUID)
assert.equal(next.gear.clipModel, 0)
assert.equal(next.eqWindow, line.eqWindow)
assert.deepEqual(state, initial, 'Draft leaked into equipment')
plan.face('2-0')
assert.equal(plan.build(), null)

let pairs = 0, frames = 0
state.credits = 100000
const seen = new Set()
for (const mask of gear.filter(g => g.s === 2)) {
  assert(buy(state, mask.id))
  const style = ['2-7', '2-10'].includes(mask.id) ? MEMBRANE : ['2-6', clubGoggles].includes(mask.id) ? FLUID : MASK
  for (const clip of gear.filter(g => g.s === 6)) {
    assert(buy(state, clip.id))
    for (const code of ['CWT', 'DYN']) {
      const e = events[code]
      const { perks } = loadout(state, e)
      const optic = style || (e.pool ? SWIM : MASK)
      assert.equal(perks.optic, optic)
      assert.equal(perks.clip, optic ? clip.color : null)
      assert.equal(perks.clipModel, optic ? clip.model : null)
      assert.equal(perks.eff, e.pool ? clip.val / 100 : 0)
      assert.equal(perks.eq || 0, e.pool ? 0 : mask.val / 100)
      if (style) assert.equal(facePreview(mask).optic, style)
      if (!e.pool) {
        const d = new Dive({ code, site: sites[1], target: 90, perks })
        Object.assign(d, { phase: 'down', t: 9, d: 8, ears: .8 })
        assert(d.equalize())
        assert.equal(d.ears, 0)
        d.t += .75
        assert.equal(strokePose(d, 0, d.t).eq, optic ? 0 : 1)
        d.d = 52
        assert(d.eqLocked && !d.equalize(), 'Clip bypassed mouthfill')
      }
      pairs++
      for (const target of e.pool ? [50, 100] : [15]) {
        const key = [code, target, optic, perks.clipModel].join('/')
        if (seen.has(key)) continue
        seen.add(key)
        const site = e.pool ? 4 : 2
        const world = cameraScene(0, perks)
        const d = world.dive = new Dive({ code, site: sites[site], target, perks, system: 'AIDA' })
        const movie = timeline(demo(code, site, target, perks, 'AIDA'))
        const { facegear, heldMask, suit } = world.player
        const { noseClip: jaw, clipMount, arms } = world.player
        assert(!facegear.getObjectByName('Nose clip'))
        assert.equal(!!jaw, !!optic)
        assert(!heldMask.getObjectByName('Nose clip'))
        if (jaw) {
          // Shoot from each rubber cushion towards the nose in bind space.
          // A loose clip would miss the skin entirely on one or both sides.
          const skin = new Mesh(suit.mesh.geometry, new MeshBasicMaterial({ side: DoubleSide }))
          for (const side of [-1, 1]) {
            const pad = jaw.children.find(p => p.position.x * side > 0)
            const hit = new Raycaster(pad.position, V(-side, 0, 0)).intersectObject(skin)[0]
            assert(hit && hit.distance < pad.scale.x && hit.distance > 0, 'No nose contact')
          }
        }
        let sawAction = false
        for (const elapsed of [...Array.from({ length: 187 }, (_, i) => .5 + i / 60), .3]) {
          const t = movie.finish + elapsed
          const label = movie.sample(d, t)
          sawAction ||= label === (optic ? 'Face clear' : 'Mask off')
          world.time = t - movie.start
          world.render(0)
          assert.notEqual(facegear.visible, heldMask.visible)
          if (elapsed > (optic ? 3.21 : 2.15)) assert(heldMask.visible)
          if (jaw) {
            const nose = suit.bones.Head.point(V(0, .703, .195))
            const gap = nose.distanceTo(clipMount.position)
            if (elapsed < 1.3) assert(gap < .0001, 'Clip detached from nose at rest')
            if (elapsed > 1.64) assert(gap > .12, 'Clip should clear the nose')
            if (elapsed < 2.54) assert(facegear.visible && facegear.position.length() < .0001)
            if (elapsed >= 1.30 && elapsed <= 1.73) {
              const [thumb, index] = arms[target === 100 ? 0 : 1].fingers
              const middle = thumb.at(-1).to.clone().lerp(index.at(-1).to, .5)
              assert(middle.distanceTo(clipMount.position) < .009, 'Clip missed fingertips')
            }
          }
          if (elapsed < 1) assert(facegear.visible, 'Backward seek left face bare')
          frames++
        }
        assert(sawAction)
      }
    }
  }
}
console.log('PASS ·', pairs, 'mask/clip/event combinations ·', seen.size, 'rigs ·', frames, 'protocol frames')
