import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
import { Race } from '../src/race.ts'
import { lanePlan, raceCard, raceLengths } from '../src/speed-apnea.ts'
import { sites } from '../src/world.ts'

// Re-swim a generated film through the controls with the same kit.
// Watch the touches as well as the final time. A strong start can mask a
// very long last length as the swimmer waits out the cost at the wall.
function swim(n: number, pro: boolean, hold: boolean, hz = 90) {
  const code = n + '×50', target = n * 50
  const options = { code, target, system: 'CMAS', mode: 'Competition', site: sites[4] }
  const race = new Race(new Dive(options), pro ? 'Pro pace' : 'Club pace')
  const training = pro ? eliteProfile(code) : trainingProfile()
  const d = new Dive({ ...options, training, perks: race.ghost.gear })
  const plan = lanePlan(n, pro)
  let wall = 0
  d.start()
  for (let i = 0; i < hz * 1100 && !d.finished; ++i) {
    if (d.recover) {
      wall += 1 / hz
      if (wall > .98 && d.energy > (hold ? pro ? 65 : 80 : plan.recoverTo(d))) d.turn()
    } else wall = 0
    if (d.phase === 'protocol') d.signal(d.protocol)
    d.tick(1 / hz, hold || plan.sprint(d))
  }
  assert.equal(d.card, 'white')
  const touches = d.raceEffort.touches
  const log = { code, target, time: d.t, result: d.d, card: d.card, touches, splits: d.splits }
  const rows = raceLengths(log)
  assert.equal(rows.length, n)
  const rest = rows.reduce((t, r) => t + r.wait, 0)
  const first = touches[1] ?? d.t, last = d.t - (touches[n - 3] ?? 0)
  if (!hold && hz === 90) {
    assert(Math.abs(d.t - race.time) < .001)
    assert.equal(race.ratio, 1)
    const contacts = race.frames.filter((row, i, a) => row[6] === 4 && a[i - 1]?.[6] !== 4)
    assert.equal(contacts.length, n - 1)
    for (const [i, frame] of contacts.entries()) {
      assert(Math.abs(frame[0] / 1000 - touches[i]) <= .006)
      assert.equal(frame[1], (i + 1) * 5000)
      assert(d.splits[i] > touches[i])
    }
    const html = raceCard(log)
    assert.equal(html.includes('Last 100 m'), n > 2)
    if (n > 2) {
      for (const time of [first, last]) assert(html.includes(time.toFixed(2) + ' s'))
    }
    assert.equal(raceCard({ ...log, card: 'red' }), '')
    assert.equal(raceCard({ ...log, touches: undefined }), '')
    assert.equal(new Race(d, 'My fastest replay', [{ ...log, film: race.frames }]).frames, race.frames)
  }
  if (hz === 90) console.log(pro ? 'Pro' : 'Club', code, hold ? 'held' : 'paced',
    'time / first 100 / last 100 / walls', ...[d.t, first, last, rest].map(x => x.toFixed(2)))
  return { d, rest, first, last, race }
}

for (const n of [2, 4, 8, 16]) for (const pro of [true, false]) {
  const held = swim(n, pro, true)
  const paced = swim(n, pro, false)
  if (n === 2) {
    assert.deepEqual(paced.d.splits, held.d.splits)
    assert.equal(paced.d.t, held.d.t)
    assert.equal(paced.d.energy, held.d.energy)
    continue
  }
  assert(paced.first > held.first && paced.last < held.last)
  assert(paced.rest < held.rest && paced.d.t < held.d.t)
  if (n === 16) {
    for (const hz of [30, 60, 120]) {
      const repeat = swim(n, pro, false, hz)
      assert(Math.abs(paced.d.t - repeat.d.t) < 1)
    }
    if (pro) {
      // Approximate start and finish windows from #64, not pad times.
      assert(paced.first >= 55 && paced.first <= 65)
      assert(paced.last >= 55 && paced.last <= 70)
      assert(Math.abs(paced.d.t / 574.39 - 1) < .05)
    }
  }
}
