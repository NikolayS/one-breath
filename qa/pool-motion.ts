// Exercise the live physics and skinned pose on both ends of a long-course lane.
// No renderer, audio device, local storage or network access is needed.
import assert from 'node:assert/strict'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster } from 'three'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { ascentDemo, demo, timeline } from '../src/film.ts'
import { platformGeometry } from '../src/pool-deck.ts'
import { V } from '../src/ocean.ts'
import { finExtent } from '../src/pool-motion.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const site = sites[4]
const codes = ['DYN', 'DYNB', 'DNF', '2×50']
let frames = 0, turns = 0, maxSpeed = 0
for (const code of codes) {
  for (const hz of [30, 60, 90, 120]) {
    const d = new Dive({ code, site, target: 100 })
    d.start()
    d.tick(d.count, false)
    assert.equal(d.phase, 'swim')
    for (const wall of [0, 50]) {
      if (wall) {
        d.d = 49.999
        d.v = 1
        d.tick(1 / hz, false)
        assert.equal(d.phase, 'wall')
        for (let i = 0; i < hz; i++) d.tick(1 / hz, true)
        assert.equal(d.d, wall)
        d.turn()
      }
      const cycle = d.cycle
      const wait = -d.pushTime
      assert.equal(d.v, 0)
      assert.equal(wait.toFixed(2), wall && !d.sprint ? code === 'DNF' ? '1.50' : '1.75' : '0.86')
      while (d.pushTime < .56) {
        const before = d.d
        d.tick(1 / hz, true)
        assert(d.d >= before)
        if (d.pushTime < 0) {
          assert.equal(d.d, wall)
          assert.equal(d.v, 0)
        }
        if (d.pushTime <= .57) assert.equal(d.cycle, cycle)
      }
      assert(d.d > wall + .66 && d.d < wall + 1.09)
      assert(d.v > 1.76 && d.v < 2.7)
      for (let i = 0; i < hz; i++) d.tick(1 / hz, true)
      assert(d.cycle > cycle)
    }
  }
}
for (const code of [...codes, 'STA']) {
  const target = code === 'STA' ? 30 : code === '2×50' ? 100 : 150
  const w = cameraScene(0)
  const body = w.player, root = body.root
  const d = w.dive = new Dive({ code, site, target })
  const log = demo(code, site.id, target, {})
  const movie = timeline(log)
  const point = V()
  const sample = t => {
    movie.sample(d, t)
    w.time = t - movie.start
    w.render(0)
    frames++
  }
  const world = p => root.localToWorld(p.clone())
  const gap = p => 25 - Math.abs(p.z)
  const tip = i => world(body.arms[i].fingers[2][2].to)
  const handAngle = i => {
    const { b, c, fingers } = body.arms[i]
    return c.clone().sub(b).angleTo(fingers[2][2].to.clone().sub(c)) * 180 / Math.PI
  }
  sample(-1)
  assert(gap(root.position) < .4 && gap(tip(1)) < 0 && tip(1).y > .087, code + ' missing ledge')
  assert(handAngle(1) < 45, code + ' bent wrist at start')
  // Sample the visible fingertips, not just the skeletal endpoints. A hand
  // can still look detached with its wrist at the right height and angle.
  const { suit } = body
  const { joints } = suit.mesh.geometry.attributes
  const pads = ['Right', 'Left'].map(side => ['Index', 'Middle', 'Ring', 'Pinky'].map(name => {
    const prefix = side + 'Hand' + name
    return Array.from({ length: joints.count }, (_, i) => i)
      .filter(i => suit.list[joints.getX(i)].name.startsWith(prefix))
  }))
  // Races finish at the submerged pad. The grip on the rim follows.
  const surfaced = movie.finish + (d.sprint ? .4 : 0)
  for (const t of [-2.8, -1, -.1, surfaced, surfaced + .35]) {
    sample(t)
    root.updateMatrixWorld(true)
    const side = Number(root.position.z < 0)
    const { a, b, c, hi, mid, hinge } = body.arms[side]
    const axis = b.clone().sub(a).cross(c.clone().sub(b)).normalize()
    assert(axis.angleTo(hinge.clone().applyQuaternion(hi.q)) < .02, code + ' reversed elbow at ' + t)
    assert(hi.q.angleTo(mid.q) < 1.78, code + ' twisted support arm at ' + t)
    for (const idx of pads[side]) {
      const mesh = skin(suit, idx)
      let y = Infinity
      for (let i = 0; i < mesh.length; i += 3) {
        point.fromArray(mesh, i).applyMatrix4(root.matrixWorld)
        if (gap(point) <= 0) y = Math.min(y, point.y)
      }
      assert(y > .0885 && y < .0905, code + ' finger to rim gap in mm ' + (y - .089) * 1000)
    }
  }
  const aspect = w.camera.aspect
  for (const ratio of [.43, .48]) {
    w.camera.aspect = ratio
    w.w = w.host.clientWidth = ratio * w.h
    for (const t of [-1, surfaced + .32]) {
      sample(t)
      w.camera.updateMatrixWorld()
      const arm = body.arms[Number(root.position.z < 0)]
      for (const finger of arm.fingers) {
        const x = world(finger[2].to).project(w.camera).x
        assert(Math.abs(x) < .94, code + ' fingertips cropped in portrait ' + x)
      }
      const face = body.head.localToWorld(V(0, .03, .15)).project(w.camera)
      assert(Math.abs(face.x) < .45, code + ' face displaced in portrait')
    }
  }
  w.camera.aspect = aspect
  w.w = w.host.clientWidth = aspect * w.h
  if (d.sta) {
    sample(4)
    assert(d.d === 0 && d.v === 0 && gap(root.position) < 1.3)
    continue
  }
  const starts = [0]
  for (let lap = 1; lap < target / 50; lap++) {
    const wall = log.film.find(row => row[7] === lap - 1 && row[6] === 4)
    const turn = log.film.find(row => row[7] === lap)
    assert(wall && turn && wall[0] < turn[0])
    sample(wall[0] / 1000 + (d.sprint ? .4 : .1))
    assert.equal(d.d, 50 * lap)
    if (d.sprint) assert(tip(0).y > .087 && gap(tip(0)) < 0)
    else assert(tip(0).y < -.65 && Math.abs(gap(tip(0))) < .015, code + ' missed touch')
    starts.push(turn[0] / 1000)
    turns++
  }

  const indices = []
  for (let i = 0; i < body.suit.mesh.geometry.attributes.position.count; i += 7) indices.push(i)
  for (const [lap, t] of starts.entries()) {
    let last, previousCam, prior
    for (let i = -15; i <= 120; i++) {
      sample(t + i / 60)
      const label = [code, lap, i].join('/')
      const velocity = last ? root.position.distanceTo(last) * 60 : 0
      maxSpeed = Math.max(maxSpeed, velocity)
      assert(velocity < 5.9, label + ' hips jumped ' + velocity)
      if (previousCam && d.sprint) {
        assert(previousCam.angleTo(w.camera.quaternion) < .15, label + ' lens snap')
        assert(prior.distanceTo(w.camera.position) < .35, label + ' camera jump')
      }
      last = root.position.clone()
      previousCam = w.camera.quaternion.clone()
      prior = w.camera.position.clone()
      assert(gap(world(body.suit.bones.Head.pos)) > .18, label + ' head')
      if (i % 3) continue
      const vertices = skin(body.suit, indices)
      for (let j = 0; j < vertices.length; j += 3) {
        point.fromArray(vertices, j).applyMatrix4(root.matrixWorld)
        assert(Math.max(gap(point), point.y - .089) > -.012, label + ' flesh through tile')
      }
      for (const blade of [body.monoRoot.visible && body.mono.object,
        ...body.legs.map(leg => leg.blade.object.visible && leg.blade.object)].filter(Boolean)) {
        blade.updateWorldMatrix(true, false)
        const a = blade.geometry.attributes.position
        for (let k = 0; k < a.count; k++) {
          point.fromBufferAttribute(a, k).applyMatrix4(blade.matrixWorld)
          assert(gap(point) >= -.001 && point.y > -2.5 && Math.abs(point.x) < 1.25, label + ' blade')
        }
      }
    }
    // Seek backwards into the plant from the subsequent glide.
    sample(t + (!lap || d.sprint ? .86 : code === 'DNF' ? 1.5 : 1.75))
    const foot = gap(root.position) - finExtent(body, Math.sign(root.position.z))
    assert(foot >= 0 && foot < .02, code + ' missed plant ' + foot)
    for (const leg of body.legs)
      assert(gap(world(leg.toes.to)) < .115, code + ' pushing with a blade tip')
    if (code === 'DYN') {
      w.followFin = true
      for (const aspect of [16 / 9, .46]) {
        w.camera.aspect = aspect
        w.w = w.host.clientWidth = w.h * aspect
        for (let i = -5; i < 60; i++) {
          sample(t + i / 30)
          assert(gap(w.camera.position) > .15, 'fin lens beyond the tiles')
        }
      }
      w.followFin = false
    }
  }
  let touched = false
  const endHand = target === 100 ? 1 : 0
  for (let i = -100; i <= 0; i++) {
    sample(movie.finish + i / 60)
    const hand = tip(endHand)
    if (hand.y < 0 && Math.abs(gap(hand)) < .025) touched = true
    if (body.head.localToWorld(V(0, .029, .146)).y > .02) assert(touched, code + ' early breath')
  }
  if (d.sprint) {
    assert(tip(endHand).y < 0 && Math.abs(gap(tip(endHand))) < .01)
    sample(surfaced)
  }
  assert(touched && gap(tip(endHand)) < 0 && tip(endHand).y > .085)
  assert(handAngle(endHand) < 48, code + ' bent wrist on finish')
  for (let i = -18; i <= 105; i++) {
    sample(movie.finish + i / 30)
    const { b, c, end } = body.arms[endHand]
    const fore = c.clone().sub(b).normalize().applyQuaternion(end.quaternion.clone().invert())
    assert(Math.abs(fore.x) < .46, code + ' wrist folded sideways on recovery ' + i)
  }
}
console.log(frames, 'pool frames,', turns, 'wall changes, peak hip speed', maxSpeed.toFixed(2), 'm/s')

// Looking straight through the OK sign used to put the lane number in
// its centre. Check the sightline against both banks of starting blocks.
const blocks: Mesh[] = []
const platform = platformGeometry()
const face = new MeshBasicMaterial({ side: DoubleSide })
for (const z of [-25, 25]) for (let lane = -3; lane <= 4; lane++) {
  const block = new Mesh(platform, face)
  block.position.set(2.5 * lane, 0, z)
  if (z > 0) block.rotation.y = Math.PI
  block.updateMatrixWorld()
  blocks.push(block)
}
const ray = new Raycaster()
for (const [code, target] of [['DYN', 50], ['DYN', 100], ['DNF', 50], ['DYNB', 100]] as const) {
  const log = ascentDemo({ site: 4, code, target, system: 'AIDA' })
  const movie = timeline(log)
  for (const view of [0, 2]) {
    const w = cameraScene(view, log.kit)
    const { camera, player } = w
    const d = w.dive = new Dive({ site, code, target, perks: log.kit })
    for (const [width, height] of [[390, 764], [812, 390], [320, 690], [1024, 768]]) {
      w.w = w.host.clientWidth = width
      w.h = w.host.clientHeight = height
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      // In first person the last few frames follow the face past the
      // lowering hand. Check the whole half-second from the deck.
      for (let i = 0; i <= (view === 2 ? 10 : 15); i++) {
        const t = movie.finish + 3.9 + i / 30
        movie.sample(d, t)
        w.time = t - movie.start
        w.render(0)
        camera.updateMatrixWorld()
        const fingers = player.arms[1].fingers
        const label = [code, target, view, width, i].join(' ')
        const world = p => player.root.localToWorld(p.clone())
        const index = world(fingers[1][1].pos)
        const aperture = index.lerp(world(fingers[0][1].pos), .5)
        let last = null
        for (const [k, point] of [aperture, ...fingers.slice(1).map(f => world(f[2].to))].entries()) {
          if (!view) {
            ray.set(camera.position, point.clone().sub(camera.position).normalize())
            assert.equal(ray.intersectObjects(blocks, false).length, 0, 'block behind signal ' + label)
          }
          point.project(camera)
          assert(Math.max(Math.abs(point.x), Math.abs(point.y)) < .9, 'signal out of frame ' + label)
          // The three extended fingers must read individually on a narrow phone.
          if (k >= 3) assert(Math.abs(last - point.x) * width / 2 > (view === 2 ? 24 : 8), 'merged fingers ' + label)
          last = point.x
        }
      }
    }
  }
}
