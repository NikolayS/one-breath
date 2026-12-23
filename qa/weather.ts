import { SurfaceSwim } from '../src/drift.ts'
import assert from 'node:assert/strict'
import { sites } from '../src/world.ts'
import {
  active,
  applyConditions,
  decode,
  endpoints,
  fetchReadings,
  outdoor,
  sceneSite,
  snapshot,
} from '../src/conditions.ts'
import { communityLinks, parseReport } from '../src/reports.ts'
import { pierViz, studies } from '../src/field-study.ts'
import { seaState, displacement } from '../src/swell.ts'
import { Dive } from '../src/engine.ts'
const stamp = Date.parse('2026-12-19T17:26:00Z')
const model = (current) => ({ utc_offset_seconds: 0, current: { time: stamp / 1000, ...current } })
const observation = (row) => ({ metadata: { id: '9410230' }, data: [{ t: '2026-12-19 17:26', ...row }] })
const site = sites[31],
  original = JSON.stringify(site)
const mapping = endpoints(site)
// One canonical underwater page across the guide and all three local
// conditions panels. Surface views and recent local reports stay separate.
assert.equal(pierViz, 'https://coollab.ucsd.edu/pierviz/')
assert(studies[31].some(([name,, url]) => /underwater/.test(name) && url === pierViz))
for (const id of [30, 31, 70]) {
  const links = communityLinks(sites[id])
  assert(links.some(([name, url]) => /surface/.test(name) && url === 'https://scripps.ucsd.edu/piercam'))
  assert(links.some(([, url]) => url === 'https://justgetwet.com/blogs/dive-reports-and-conditions'))
  assert(links.every(([, url]) => !url.includes('diveviz.com')))
}
assert(communityLinks(sites[25])[0][1].endsWith('/@Harbourvillagebonaire/streams'))
assert(communityLinks(sites[34])[0][1].endsWith('/webcams/key-largo'))
const packet = (...rows) => ({
  table: {
    columnNames: mapping.buoy.split('?')[1].split('&')[0].split(','),
    columnUnits: ['UTC', 'm', null, 's', null, 'degrees', null],
    rows,
  },
})
const goodBuoy = ['2026-12-19T17:00:00Z', 0.98, 1, 9.1, 1, 296.47, 1]
assert.equal(decode('buoy', packet(['2026-12-19T13:00:00Z', ...goodBuoy.slice(1)]), stamp), undefined)
const bodies = {
  air: model({
    temperature_2m: 17.8,
    wind_speed_10m: 3,
    wind_direction_10m: 120,
    cloud_cover: 68,
    is_day: 1,
    weather_code: 61,
  }),
  sea: model({ wave_height: 1.12, wave_period: 14.6, wave_direction: 270, sea_surface_temperature: 21.3 }),
  pier: observation({ v: '21.1', f: '0,0,0' }),
  breeze: observation({ s: '1.4', d: '5', f: '0,0' }),
  buoy: packet(
    ['2026-12-19T17:20:00Z', null, 2, null, 2, null, 2],
    goodBuoy,
    ['2026-12-19T16:30:00Z', 1.1, 1, 10.6, 1, 220, 1],
    ['2026-12-19T17:05:00Z', 1.3, 1, 10.8, 3, 10, 1],
  ),
}
for (const i of [2, 4, 6]) {
  const rejected = [...goodBuoy]
  rejected[i] = 3
  assert.equal(decode('buoy', packet(rejected), stamp), undefined)
}
const imperial = packet(goodBuoy)
imperial.table.columnUnits[1] = 'ft'
assert.equal(decode('buoy', imperial, stamp), undefined)
assert.equal(endpoints(sites[9]).buoy, undefined)
let requests = 0
const load = async (url, opts) => {
  assert.equal(opts.credentials, 'omit')
  assert.equal(opts.referrerPolicy, 'no-referrer')
  const key = Object.keys(mapping).find((k) => mapping[k] === url)
  assert.ok(key)
  requests++
  return { ok: true, json: async () => bodies[key] }
}
const data = await fetchReadings(site, load, stamp)
assert.equal(Object.keys(data).length, 5)
await fetchReadings(site, load, stamp + 14 * 60000)
assert.equal(requests, 5)
const sample = snapshot(site, data)
assert.equal(sample.wind, 1.4)
assert.equal(sample.bearing, 5)
assert.equal(sample.water, 21.1)
assert.equal(sample.vis, undefined)
const s = sceneSite(site, sample)
assert.equal(s.vis, site.vis)
assert.equal(new Dive({ code: 'CWT', target: 30, site: s }).temperature, 21.1)
assert.equal(seaState(s).cover, 0.68)
assert.ok(seaState(s).rain > 0)
assert.equal(sample.height, 0.98)
assert.equal(sample.from, 296.47)
const lagged = await fetchReadings(sites[70], async url => {
  if (url === endpoints(sites[70]).buoy) return { ok: false, status: 404 }
  if (url === endpoints(sites[70]).sea) return { ok: true, json: async () => bodies.sea }
  return { ok: false }
}, stamp)
assert.equal(snapshot(sites[70], lagged).height, 1.12)
assert.equal(snapshot(sites[70], lagged).observed, false)
assert.equal(snapshot(sites[70], lagged).vis, undefined)
assert.ok(Math.abs(seaState(s).trains[0][2] * 9.1 - 2 * Math.PI) < 1e-6)
assert.equal(snapshot(site, { ...data, report: { height: 0.4, stamp } }).height, 0.4)
applyConditions(site, data)
assert.equal(snapshot(site, active(site, stamp + 100 * 60000)).period, 14.6)
for (const source of Object.keys(bodies)) {
  assert.equal(decode(source, bodies[source], stamp + 7210000), undefined)
  assert.equal(decode(source, bodies[source], stamp - 4200000), undefined)
  for (const invalid of [
    null,
    {},
    'foo',
    model({ wave_height: null }),
    model({ water: 44, wind_speed_10m: -1 }),
    observation({ v: '', d: null }),
  ])
    assert.equal(decode(source, invalid, stamp), undefined)
}
assert.equal(decode('pier', observation({ v: '19.6', f: '1,0,0' }), stamp), undefined)
assert.equal(decode('pier', { ...bodies.pier, metadata: { id: 'wrong' } }, stamp), undefined)
const partial = await fetchReadings(
  sites[30],
  async (url) => {
    if (url.includes('marine')) throw new Error('Unavailable')
    return url.includes('noaa') ? { ok: false } : { ok: true, json: async () => bodies.air }
  },
  stamp,
)
assert.deepEqual(Object.keys(partial), ['air'])
assert.deepEqual(
  await fetchReadings(
    sites[30],
    async () => {
      throw Error('Offline')
    },
    stamp,
  ),
  {},
)
assert.deepEqual(parseReport('water 65°F, viz 10–15 ft. Swell 2 feet', site), {
  water: 18.3,
  vis: 3.8,
  height: 0.6,
})
assert.deepEqual(parseReport('10 m of visibility. Sea temperature 24 C. Waves: 1.5 m', site), {
  water: 24,
  vis: 10,
  height: 1.5,
})
assert.deepEqual(parseReport('air 68 F and 25 ft deep on Dec 17', site), {})
assert.deepEqual(parseReport('Vis: 5-10 ft Swell: 3-4 ft Surface Temp: 70°F High Tide: 5.2 ft', site),
  { vis: 2.3, height: 1.1, water: 21.1 })
assert.deepEqual(parseReport('December 20, 2026 · Report coming soon. No votes yet.', site), {})
assert.deepEqual(parseReport('vis 7m swell 2m', sites[2]), { vis: 7 })
assert.deepEqual(parseReport('300m vis, water temp 42.1C', site), {})
applyConditions(site, { ...data, report: { vis: 4.3, water: 16, stamp } })
const w = snapshot(site, active(site, stamp))
assert.equal(w.vis, 4.3)
assert.equal(w.water, 16)
assert.equal(sceneSite(site, w).vis, 4.3)
assert.deepEqual(active(site, stamp + 7210000), {})
assert.deepEqual(active(sites[30], stamp), {})
applyConditions(site, null)
assert.deepEqual(active(site, stamp), {})
assert.equal(JSON.stringify(site), original)
let total = 0,
  coasts = 0
for (const place of sites) {
  const urls = endpoints(place)
  if (place.pool || place.indoor) {
    assert.deepEqual(urls, {})
    assert.equal(sceneSite(place, w), place)
    continue
  }
  total++
  assert.ok(outdoor(place) && urls.air)
  assert.equal(!!urls.sea, !place.fresh)
  coasts += Number(!!urls.sea)
  for (const url of [...Object.values(urls), ...communityLinks(place).map((it) => it[1])])
    assert.equal(new URL(url).protocol, 'https:')
  for (const height of [0, 0.1, 1.8, 12]) {
    const surf = sceneSite(place, { ...w, height })
    for (let i = 0; i < 80; i++) {
      const y = displacement(surf, 0.16, -0.63, i * 0.19)
      assert.ok(Math.abs(y) < 0.12)
      if (place.fresh) assert.equal(y, 0)
    }
  }
}
console.log(
  'PASS · ' +
    total +
    ' regional weather sites, ' +
    coasts +
    ' marine models, NOAA, report conversions, offline fallback, expiry and wave bounds',
)

import { AudioSea, waterSound, strokeSound } from '../src/sound.ts'
const sound = new Dive({ code: 'CWT', target: 55, site: s })
const above = waterSound(sound, 1)
assert.ok(above.air && above.rain > 0)
assert.ok(above.gain > waterSound({ ...sound, site: sites[2] }, 1).gain)
sound.drift = Object.assign(new SurfaceSwim(sound), { speed: 1 })
assert.ok(waterSound(sound, 1).gain > above.gain)
sound.phase = 'down'
sound.d = 33
assert.ok(waterSound(sound, 1).cutoff < 140 && waterSound(sound, 1).rain === 0)
sound.drive = 1
sound.cycle = 0.25
const pressure = strokeSound(sound)
sound.cycle = 0.75
assert.ok(pressure.gain > strokeSound(sound).gain && pressure.pan === 0)
for (const code of ['CWTB', 'FIM']) {
  const fin = new Dive({ site: s, code, target: 30 })
  fin.cycle = 0.25
  const first = strokeSound(fin)
  fin.cycle = 0.75
  assert.ok(first.pan * strokeSound(fin).pan < 0)
}
console.log('PASS · CDIP 201 sample flags, stereo water, immersion, rain and propulsion')

// Muting across the entry and two depth alarms must not queue those sounds.
const cues = []
const param = { setTargetAtTime() {}, cancelScheduledValues() {} }
const mixer = Object.assign(Object.create(AudioSea.prototype), {
  c: { state: 'running', currentTime: 1 },
  filter: { frequency: param },
  body: { gain: param },
  master: { gain: param },
  tone(hz) { cues.push(hz) },
  wash(volume, hz) { cues.push(hz) },
  pulse: Infinity,
})
const muted = new Dive({ code: 'CWT', target: 55, site: sites[2] })
mixer.wake()
mixer.update(muted, 10)
mixer.mute()
Object.assign(muted, { phase: 'down', t: 27, d: 25, drive: 1, cycle: 13 })
mixer.wake()
cues.length = 0
mixer.update(muted, 10)
assert.deepEqual(cues, [])
muted.d = 31
mixer.update(muted, 10)
assert.deepEqual(cues, [714])
console.log('PASS · Quiet unmute underwater followed by the next live depth alarm')
// Check the actual computer channel without opening an audio device.
{
  const tones = []
  const clock = Object.assign(Object.create(mixer), {
    tone(hz, to, len, gain, delay, channel) {
      if (channel === 'alarm') tones.push([hz, delay])
    },
  })
  const diver = new Dive({ code: 'CWT', target: 55, site: sites[2] })
  Object.assign(diver, { phase: 'down', t: 49 })
  function listen(depth: number, interval = 10, seek = false) {
    diver.d = depth
    clock.update(diver, interval, 1, seek)
    return tones.splice(0)
  }
  const warning = [[1120, 0], [1120, .145], [1120, .29]]
  assert.deepEqual(listen(49.9), [])
  assert.deepEqual(listen(50), warning)
  assert.deepEqual(listen(49.99), [])
  assert.deepEqual(listen(50.1), [])
  diver.phase = 'up'
  assert.deepEqual(listen(49.9), [[970, 0], [1180, .15]])
  diver.phase = 'down'
  assert.deepEqual(listen(52, 10, true), [])
  assert.deepEqual(listen(49, 20, true), [])
  assert.deepEqual(listen(50.3, 20), warning)
  assert.deepEqual(listen(49, 0, true), [])
  assert.deepEqual(listen(51, 0), [])
  assert.deepEqual(listen(51, 5), [])
  diver.target = 10
  assert.deepEqual(listen(4, 5, true), [])
  assert.deepEqual(listen(5, 5), [[714, 0]])
}
console.log('PASS · Plate warning, coincident interval, repeat crossings, ascent, seek and Off')
// The hand loads and releases the water bed without a new noise source.
// Test the mixer as well as the envelope to catch a stray fin sound.
{
  const d = new Dive({ code: 'FIM', target: 40, site: sites[2], perks: { clip: 0x34afff } })
  Object.assign(d, { phase: 'down', d: 11, v: .7, drive: 1, t: 12 })
  let pan = 0, volume = 0, cutoff = 0
  mixer.waterPan = { pan: { setTargetAtTime(v) { pan = v } } }
  mixer.body = { gain: { setTargetAtTime(v) { volume = v } } }
  mixer.filter = { frequency: { setTargetAtTime(v) { cutoff = v } } }
  cues.length = 0
  const at = (cycle: number, seek = false) => {
    mixer.c.currentTime += .1
    d.cycle = cycle
    mixer.update(d, 0, d.t, seek)
    return { pan: pan || 0, volume, cutoff }
  }
  const idle = at(0, true)
  for (let i = 0; i < 4; i++) {
    const draw = at(i / 2 + .15)
    assert(draw.volume > idle.volume && draw.volume <= idle.volume + .085)
    assert(draw.cutoff > idle.cutoff && draw.cutoff <= idle.cutoff + 36)
    assert(i % 2 ? draw.pan > 0 : draw.pan < 0)
    assert.deepEqual(at(i / 2 + .33), idle)
  }
  d.freefall = 1
  assert.deepEqual(at(.15, true), idle)
  // Replayed early turns re-index the arms without a live turnCycle.
  Object.assign(d, { phase: 'up', freefall: 0, turnAt: d.t - .75 })
  assert.deepEqual(at(.15, true), idle)
  d.t += 1.5
  assert(at(.15).volume > idle.volume)
  assert.deepEqual(cues, [], 'FIM played a one-shot during a pull or seek')
}
for (const [text, expected] of [
  ['3 ft swell 15 ft viz, water 62F', { height: 0.9, vis: 4.6, water: 16.7 }],
  ['10-15 ft vis 5 ft swell 61F water', { vis: 3.8, height: 1.5, water: 16.1 }],
  ['swell 3 ft viz 15 ft water 62F', { height: 0.9, vis: 4.6, water: 16.7 }],
  ['5m viz surf 2m sst 23C', { vis: 5, height: 2, water: 23 }],
  ['vis 8m swell', { vis: 8 }],
  ['surf 4 ft vis: 15 ft water: 64°F', { vis: 4.6, height: 1.2, water: 17.8 }],
  ['3-5 ft swell 20-25 ft vis 66-67 F water', { height: 1.2, vis: 6.9, water: 19.2 }],
] as const)
  assert.deepEqual(parseReport(text, site), expected, text)
assert.deepEqual(parseReport('3m swell 12 m visibility', sites[2]), { vis: 12 })
