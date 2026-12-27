// bun qa/bifin-trials.ts > bifins.tsv
// One input sequence per preset at every meet. No per-athlete tuning.
import assert from 'node:assert/strict'
import { sites } from '../src/world.ts'
import { stock, submergedKg } from '../src/balance.ts'
import { bifinSwims, type BifinSwim } from './bifin-field.ts'
import { play, tuned, type Attempt } from './attempt.ts'

export const profiles: Record<string, Attempt> = {
  club: { equipment:'club', lungs:6.2, tune:stock },
  shop: { lungs:6.2, tune:stock },
  ballast: { lungs:6.2, tune:{ ...stock, saltKg:4 } },
  reference: tuned.CWTB,
  current: { siteId:0, lungs:6.2, tune:stock },
  glide: { lungs:6.2, tune:stock, bursts:[1.3,1.1] },
  // Exploratory combination, chosen on the first set. Hold it fixed on later swims.
  combined: { lungs:6.2, tune:{ ...stock, saltKg:3.25 }, bursts:[1.3,1.1] },
}
function depthAt(trace: number[][], sec: number) {
  const i = trace.findIndex(p => p[0] >= sec)
  if (i <= 0) return
  const [t0,z0] = trace[i-1], [t1,z1] = trace[i]
  return z0+(sec-t0)*(z1-z0)/(t1-t0)
}
export function trial(r:BifinSwim, setup:Attempt) {
  const siteId = setup.siteId ?? r.site
  assert((r.announced ?? r.m) <= sites[siteId].limit)
  const d = play('CWTB',r.announced ?? r.m,{
    best:130, siteId, bursts:tuned.CWTB.bursts, ...setup,
    earlyAt:r.outcome === 'short' ? r.m : undefined,
  })
  assert(d.code === 'CWTB' && d.site.id === siteId && d.gear.suitMm === setup.tune.suitMm)
  assert(d.gear.beltKg === setup.tune.saltKg)
  if (setup.equipment === 'club') assert(!d.gear.speed && !d.gear.eff)
  const finish = d.card === 'white' || d.card === 'yellow'
  const down = r.outcome === 'short' ? (d.turnAt < 0 ? undefined : d.turnAt) : d.plateAt
  if (finish) {
    assert(!!d.tag === (r.outcome !== 'short'))
    assert(down > 0 && down < d.t)
    assert(Math.abs(d.peakDepth-r.m)<.5)
  }
  const [lo,hi] = r.down
  const mid = (lo+hi)/2
  const err = (v:number,f:number) => v == null ? '' : (v/f-1)*100
  const back = finish ? d.t-down : undefined
  const diff = (t:number,z:number) => {
    const sim = depthAt(d.trace,t)
    return sim == null ? '' : sim-z
  }
  return { d, down, back, line:[
    r.meet,r.athlete,r.outcome,r.announced ?? r.m,r.m,lo,hi,r.total-hi,r.total-lo,r.total,
    siteId,sites[siteId].current,d.gear.suitMm,d.gear.beltKg,d.card,d.peakDepth,down,back,finish?d.t:'',d.t,
    err(down,mid),err(back,r.total-mid),finish?err(d.t,r.total):'',
    ...(r.points ? [diff(r.points[0],r.points[1]),diff(r.points[2],r.points[3])] : ['','']),
    d.energy,finish ? '' : d.reason,r.source,
  ] }
}
const columns = ['profile','meet','athlete','observed_turn','announced_m','observed_m','down_min_s','down_max_s',
  'return_min_s','return_max_s','observed_s','game_site','game_current','suit_mm','belt_kg','card','game_m',
  'down_s','return_s','finished_s','elapsed_s','down_mid_error_pct','return_mid_error_pct','total_error_pct',
  'descent_checkpoint_delta_m','return_checkpoint_delta_m','left_pct','failure','source']
export function runTrials(samples:BifinSwim[],tests=profiles) {
  console.log(columns.join('\t'))
  for(const r of samples) {
    const shop = trial(r,tests.shop)
    for(const [name,setup] of Object.entries(tests)) {
      const run = name === 'shop' ? shop : trial(r,setup)
      if (name === 'ballast') {
        // Change one kg, keep the rest of the swimmer and weather fixed.
        assert(Math.abs(shop.d.buoyancyAt(40)-run.d.buoyancyAt(40)-9.81*submergedKg)<1e-6)
      }
      if (name === 'glide') assert.equal(run.down,shop.down)
      const row=[name,...run.line]
      assert.equal(row.length, columns.length)
      console.log(row.map(x=>typeof x === 'number' ? +x.toFixed(2) : x).join('\t'))
    }
  }
}
if (import.meta.main) runTrials(bifinSwims)
