import assert from 'node:assert/strict'
import { lineStation, coastalDepth } from '../docs/bathymetry.js'
assert.equal(lineStation(0, 30), null)
assert.equal(lineStation(30, 15).bottom, 18.75)
assert.equal(lineStation(70, 10).bottom, 13.5)
for (const id of [30, 31, 70]) {
  let shore = Infinity
  for (let target = 10; target <= (id === 31 ? 65 : id === 30 ? 15 : 10); target += 5) {
    const station = lineStation(id, target)
    if (id === 31) {
      assert(station.x < shore)
      shore = station.x
      assert(Math.abs(station.bottom - target - 3) < 0.001)
    }
    let min = 1e4
    for (let x = -24; x < 24; x += 0.5)
      for (let z = -24; z < 24; z += 0.5) {
        const bed = coastalDepth(id, target, x, z)
        assert(bed >= 0 && bed <= 160)
        if (Math.hypot(x, z) < 1.5) min = Math.min(min, bed)
      }
    assert(min > target + 1.8, 'Plate clearance ' + target)
  }
}
console.log('PASS · San Diego survey, 15 station settings and plate clearance')
