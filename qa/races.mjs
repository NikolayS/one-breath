import assert from 'node:assert/strict'
import { events, range, Dive, raceClock } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { Race } from '../docs/race.js'
import { demo, inspect } from '../docs/film.js'
assert.equal(raceClock(59.998), '01:00.00')
let trials = 0,
  samples = 0
for (const [code, e] of Object.entries(events))
  if (e.pool && code !== 'STA') {
    const [min, max, , normal] = range(code)
    for (const target of new Set([min, normal, max])) {
      const d = new Dive({ code, target, site: sites[4] })
      const rival = new Race(d, 'Pro pace')
      const club = new Race(d, 'Club pace')
      const pb = { ...demo(code, 4, target, { eff: 0.27, glide: 0.1, speed: 0.12 }), card: 'white' }
      const personal = new Race(d, 'My fastest replay', [{ ...pb, time: 2, card: 'red' }, pb])
      assert.equal(personal.time, pb.time)
      assert.equal(new Race(d, 'My fastest replay', []).name, 'Club')
      assert(club.time > rival.time)
      for (const race of [rival, club, personal]) {
        trials++
        let last = 0
        for (let i = 0; i < race.time; i += 1 / 45) {
          const g = race.at(i)
          assert(g.d >= last - 0.00001 && g.d <= target, code + ' lost distance on turn')
          assert(g.d <= g.laps * 50 + 50.1 && g.d >= g.laps * 50)
          samples++
          last = g.d
        }
        assert.equal(race.at(race.time).d, target)
        assert.equal(race.at(race.time).phase, 'protocol')
        for (const card of ['white', 'red', 'yellow']) {
          for (const diff of [-2, 0, 1]) {
            const result = race.score({ card, t: race.time - diff })
            assert.equal(result.diff, diff)
            assert.equal(result.bonus > 0, card === 'white' && diff > 0)
          }
        }
      }
    }
  }
const sled = demo('VWT', 0, 25, {})
const s = new Dive({ code: 'VWT', site: sites[0], target: 25 })
inspect(s, sled.film, sled.time * 0.82)
assert(s.up && s.best === 25)
console.log('PASS · ' + trials + ' races, ' + samples + ' opponent positions and sled replay')
