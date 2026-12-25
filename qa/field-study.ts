import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { probePalm } from './buoy-contact.ts'
import { sites } from '../src/world.ts'
import { fieldNote } from '../src/archive.ts'
import { studies } from '../src/field-study.ts'
import { gear, fresh, loadout, buy } from '../src/equipment.ts'
import { Dive, events } from '../src/engine.ts'
import { deansSection } from '../src/sandfall.ts'
import { landmarks } from '../src/landmarks.ts'
import { chamber } from '../src/architecture.ts'
import { V, Sea } from '../src/ocean.ts'
import { coreShell, coreFittings } from '../src/buoy.ts'
import { coreFloat, floatCover } from '../src/float-fit.ts'
import { Mesh, CylinderGeometry, Group, MeshBasicMaterial } from 'three'
import { shoresView } from '../src/bathymetry.ts'
import { saddleDepth } from '../src/arch.ts'
import { waterColumn, thermalBand } from '../src/layers.ts'
import { surfaceIndex } from '../src/window-optics.ts'

const close = (actual, expected, eps = 1e-5) =>
  assert(Math.abs(actual - expected) < eps, actual + ' vs ' + expected)
const secure = url => assert.equal(new URL(url).protocol, 'https:')
const venues = sites.filter(s => s.id !== 4)
const criticalAngle = site => 180 / Math.PI * Math.asin(1 / surfaceIndex(site))
close(criticalAngle(sites[2]), 48.607, .01)
close(criticalAngle(sites.find(s => s.pool)), 48.607, .01)
close(criticalAngle(sites[1]), 48.268, .01)
for (const site of venues) {
  secure(site.source)
  secure(fieldNote(site)[2])
  if (!site.indoor || site.design?.style==='aquarium') assert(studies[site.id]?.length,site.name)
}
for (const id of [0, 1, 2, 9, 15, 20, 30, 31, 35, 36, 37, 38, 42, 70]) assert(studies[id]?.length >= 2)
for (const [id, entries] of Object.entries(studies)) {
  assert(venues.some(s => s.id === +id))
  for (const [title, text, url] of entries) {
    assert(title.trim() && text.trim())
    secure(url)
  }
}
for (const item of gear) {
  if (item.ref) secure(item.ref.source)
  else assert.equal(item.brand, 'One Breath', 'Missing reference for ' + item.name)
}
// Avoid sending a customer to another line from the same brand (a
// computer manual for fins, a mask for a buoy, or goggles for a tether).
for (const [id, name, urlPart] of [
  ['0-1', 'Motus', '#page=168'],
  ['0-2', 'UP Black', 'fins-umberto-pelizzari'],
  ['0-6', 'PRO Bifins 3 Carbon', 'pro-bifins-3-carbon'],
  ['0-13', 'Kaudal Complete Fins', 'kaudal-fins-complete'],
  ['0-18', 'Plastic Freediving Fins', 'neptonics-freediving-fins'],
  ['0-24', 'Ultimate Freediving Fins', 'wettie-ultimate-freedive'],
  ['1-1', 'Competitor', 'Competitor_TechSheet'],
  ['1-5', 'Hyper Carbon', 'hyper-carbon-monofin'],
  ['1-7', 'PRO Monofin 4X Carbon', 'pro-monofin-4x-carbon'],
  ['1-11', 'Hyper Dive', 'monofin-hyper-dive'],
  ['5-3', 'Competition 120 cm', 'competition-lanyard-120cm'],
  ['6-1', 'Freediving nose clip', 'equalizationacademy.com/shop'],
  ['10-1', 'FRD 500 Deep 20', 'frd-500-deep-20'],
] as const) {
  const item = gear.find(g => g.id === id)
  assert.equal(item.name, name)
  assert(item.ref.source.includes(urlPart), id)
}
const inventory = [
  ...venues.map(s => ['Site', s.id, s.name, studies[s.id] ? 'field notes' : 'site sources', s.source]),
  ...gear.map(g => ['Gear', g.id, g.brand + ' ' + g.name, g.ref ? 'product link' : 'fictional', g.ref?.source]),
]
if (process.argv.includes('--inventory')) {
  console.log('Type\tID\tName\tEvidence\tURL')
  for (const row of inventory) console.log(row.join('\t'))
}

// Compare actual geometry at both levels of detail to the published envelope.
for (const low of [true, false]) {
  const scene = new Group()
  const sea = Object.assign(Object.create(Sea.prototype), {mats: new Map(), u: {}})
  sea.reefMaterial = () => sea.mat(0x212121)
  const world = {scene, sea, low, dive: {site: sites[15]}, chamber: undefined as {radius: number, upper: number} | undefined}
  chamber(world)
  const pane = scene.getObjectByName('Y-40 tunnel')
  assert(pane instanceof Mesh)
  pane.geometry.computeBoundingBox()
  const dims = pane.geometry.boundingBox.getSize(V())
  close(dims.x, 13)
  close(dims.z, 1.6)
  close(pane.position.y - dims.y/2, -5)
  close(pane.position.y + dims.y/2, -2.5)
  close(world.chamber.upper, 10)
  close(world.chamber.radius, 3)
  assert.equal(sites[9].name, 'Lighthouse Bay')
  assert.equal(sites[9].limit, 40)
  for (const target of [15, 30, 40, 50]) {
    scene.clear()
    const dive = new Dive({site: sites[9], target, code: 'CWT'})
    const bay = { scene, sea, low, dive, bed: undefined as Mesh | undefined,
      shoreFloor: undefined as ((x: number, z: number) => number) | undefined }
    landmarks(bay)
    const bed = bay.shoreFloor
    const depth = bed(0, -.49)
    close(depth, Math.max(40, target) + 3.15)
    assert(bed(0, -8) < depth - 2 && bed(0, 8) > depth + 2)
    assert(dive.rig.bottom + 1.57 <= depth + 1e-5)
    const p = bay.bed.geometry.attributes.position
    for (let i = 0; i < p.count; ++i) close(-p.getY(i), bed(p.getX(i), p.getZ(i)))
  }
  scene.clear()
  world.dive.site = sites[42]
  landmarks(world)
  const wall = scene.children.find((o): o is Mesh<CylinderGeometry> => o instanceof Mesh && o.geometry instanceof CylinderGeometry)
  const rim = wall.geometry.attributes.position
  const xs = Array.from({length: wall.geometry.parameters.radialSegments}, (_, i) => rim.getX(i))
  close(Math.max(...xs) - Math.min(...xs), 300, 2)
  close(Math.min(...xs), -14, 1.2)
}
for (const [d, x, z] of [[.31, 45, 55], [12, 25, 35], [31, 103, 103]] as const) {
  const span = a => deansSection(a, d) + deansSection(a + Math.PI, d)
  close(span(Math.PI/2), x, 2.5)
  close(span(0), z, 2.5)
}
const shallow = shoresView(10), deep = shoresView(65)
close(shallow.shore, 306, 2)
close(deep.shore, 549, 2)
assert(deep.base - deep.end < shallow.base - shallow.end)
let last = shallow
for (let depth = 10; depth <= 65; depth++) {
  const next = shoresView(depth)
  assert(next.range >= last.range && next.shore >= last.shore)
  assert(next.end < next.base && next.base < 0)
  last = next
}
const shoulders = [[], []]
for (let x = 14; x <= 40; x += .5) {
  close(saddleDepth(0, x), 6.1, .55)
  assert(saddleDepth(-10, x) < 1.5 && saddleDepth(10, x) < 1.5)
  shoulders[0].push(saddleDepth(-10, x))
  shoulders[1].push(saddleDepth(10, x))
}
for (const depths of shoulders) {
  assert(Math.min(...depths) > .1)
  assert(Math.max(...depths) - Math.min(...depths) > .65, 'Flat reef crest')
}
for (const [id, top, bottom, peak] of [[2, 29.5, 33.5, 30.4], [37, 36.7, 47, 35.9]] as const) {
  const { salt, half, cloud, width } = waterColumn(id)
  close(salt - half, top)
  close(salt + half, bottom)
  close(cloud + width / 2, peak)
}
assert(thermalBand(sites[37]).bottom < waterColumn(37).cloud)
// A dive center gives El Pit's halocline and the sulfide in round numbers.
close(waterColumn(35).salt - waterColumn(35).half, 14)
close(waterColumn(35).salt + waterColumn(35).half, 16)
close(waterColumn(35).cloud + waterColumn(35).width / 2, 30, 1.5)
// Zapote's one temperature step, 24.42 to 24.55 °C between 30 and 32 m.
close(thermalBand(sites[37]).change, .13)
close((thermalBand(sites[37]).top + thermalBand(sites[37]).bottom) / 2, 31)
// The guide to Kin Ha lists no halocline. A lake that mixes once a year has one
// temperature below its warm layer, down to the end of the line.
assert.equal(thermalBand(sites[38]), null)
for (const [id, cold] of [[12, 27], [19, 9], [20, 11]] as const) {
  const lake = new Dive({ site: sites[id], code: 'CWT', target: sites[id].limit })
  for (const depth of [17, 56, sites[id].limit]) {
    lake.d = depth
    close(lake.temperature, cold)
  }
}

// Check the vertices and fittings delivered to both renderers.
const shell = coreShell()
const pos = shell.attributes.position
const radii = Array.from({length: pos.count}, (_, i) => Math.hypot(pos.getX(i), pos.getY(i)))
shell.computeBoundingBox()
close(Math.max(...radii) * 2, .7)
close(Math.min(...radii) * 2, .5)
close(shell.boundingBox.max.z - shell.boundingBox.min.z, .2)
const group = new Group(), mat = new MeshBasicMaterial()
coreFittings(new Group(), group, mat, mat, {studioNet: mat})
assert.equal(group.children.filter(c => c instanceof Mesh && c.geometry.type === 'TubeGeometry' && c.position.y === 0 &&
  c.geometry.attributes.position.getY(0) > .09).length, 8)
assert.equal(coreFloat.drains, 8)
for (const [id, diameter, handles] of [['10-3', .80, 6], ['10-4', .73, 8]] as const) {
  const owned = fresh()
  assert(buy(owned, id))
  const { perks } = loadout(owned, events.CWT)
  const cover = floatCover(perks)
  const skin = coreShell(cover)
  skin.computeBoundingBox()
  close(skin.boundingBox.max.x - skin.boundingBox.min.x, diameter)
  const fittings = new Group()
  coreFittings(new Group(), fittings, mat, mat, { studioNet: mat }, cover)
  assert.equal(fittings.children.filter(c => c instanceof Mesh && c.geometry.type === 'TubeGeometry' &&
    c.geometry.attributes.position.getY(0) > .09).length, handles, id)
}
for (const model of [2, 3, 4]) {
  const state = fresh()
  state.credits = 3000
  assert(buy(state, '10-' + model))
  const { perks } = loadout(state, events.CWT)
  assert.equal(perks.buoyModel, model)
  const w = cameraScene(0, perks)
  const d = w.dive = new Dive({ code: 'CWT', site: sites[31], target: 20, perks })
  const probe = probePalm(w)
  for (let frame = -45; frame <= 45; frame++) {
    d.phase = frame < 0 ? 'ready' : 'down'
    d.t = Math.max(0, frame / 90)
    w.time = 14 + (frame < 0 ? frame * .31 : d.t)
    w.render(0)
    const min = probe()
    assert(min >= 0 && (frame > 0 || min < .002), 'Palm clearance on 10-' + model + ' at frame ' + frame + ' was ' + min)
  }
}
console.error('Verified pier, saddle, cenote layers, CORE geometry and hand fit. ' +
  Object.keys(studies).length + ' site studies, ' + venues.length + ' sourced venues, ' +
  gear.filter(g => g.ref).length + '/' + gear.length + ' gear references.')
