// Independent observations evaluated after freezing the control profiles at af72a45.
// Panglao uses approximate fractions of the plotted depth, Limassol uses the live clock.
import type { BifinSwim } from './bifin-field.ts'
import { bifinSwims } from './bifin-field.ts'
import { pairedReturns } from './paired-returns.ts'
import { profiles, runTrials, trial } from './bifin-trials.ts'
import assert from 'node:assert/strict'

export const validation: (BifinSwim & { samples: [number,number][] })[] = [
  { athlete:'Kaiyue Zheng', m:50, site:8, meet:'Panglao 2026', outcome:'plate', down:[52,60], total:104,
    source:'https://www.youtube.com/watch?v=pGvcno844A8&t=18880s', samples:[[12,12.5],[24,25],[36,37.5],[69,37.5],[81,25],[92,12.5]] },
  { athlete:'Xihang Yang', m:55, site:8, meet:'Panglao 2026', outcome:'plate', down:[71,79], total:142,
    source:'https://www.youtube.com/watch?v=pGvcno844A8&t=18550s', samples:[[16,13.75],[28,27.5],[51,41.25],[89,41.25],[107,27.5],[125,13.75]] },
  { athlete:'Susan Melinda Gosal', m:66, site:8, meet:'Panglao 2026', outcome:'plate', down:[65,73], total:130,
    source:'https://www.youtube.com/watch?v=pGvcno844A8&t=15310s', samples:[[17,16.5],[32,33],[50,49.5],[85,49.5],[101,33],[115,16.5]] },
  { athlete:'Yifang Cheng', m:68, site:8, meet:'Panglao 2026', outcome:'plate', down:[60,68], total:131,
    source:'https://www.youtube.com/watch?v=pGvcno844A8&t=13470s', samples:[[19,17],[32,34],[46,51],[79,51],[96,34],[113,17]] },
  { athlete:'Lee Hyeryeonra', m:70, site:8, meet:'Panglao 2026', outcome:'plate', down:[68,76], total:135,
    source:'https://www.youtube.com/watch?v=pGvcno844A8&t=13830s', samples:[[19,17.5],[34,35],[52,52.5],[90,52.5],[106,35],[121,17.5]] },
  { athlete:'Yan Yuzhu', m:77, site:8, meet:'Panglao 2026', outcome:'plate', down:[84,92], total:180,
    source:'https://www.youtube.com/watch?v=pGvcno844A8&t=8870s', samples:[[22,19.25],[39,38.5],[64,57.75],[110,57.75],[133,38.5],[156,19.25]] },
  { athlete:'Wenpei Hsu', m:78, site:8, meet:'Panglao 2026', outcome:'plate', down:[79,87], total:158,
    source:'https://www.youtube.com/watch?v=pGvcno844A8&t=8460s', samples:[[20,19.5],[38,39],[59,58.5],[102,58.5],[119,39],[139,19.5]] },
  { athlete:'Zhen Li', m:80, site:8, meet:'Panglao 2026', outcome:'plate', down:[71,79], total:140,
    source:'https://www.youtube.com/watch?v=pGvcno844A8&t=8010s', samples:[[20,20],[35,40],[53,60],[90,60],[105,40],[122,20]] },
  { athlete:'Tongtong Xu', m:95, site:8, meet:'Panglao 2026', outcome:'plate', down:[102,110], total:192,
    source:'https://www.youtube.com/watch?v=pGvcno844A8&t=5010s', samples:[[25,23.75],[52,47.5],[79,71.25],[126,71.25],[147,47.5],[170,23.75]] },
  { athlete:'Omar Al Ghailani', m:108, site:23, meet:'Limassol 2026', outcome:'plate', down:[110,116], total:220,
    source:'https://www.youtube.com/watch?v=sxI73ZDULGE&t=4970s', samples:[[73,70],[83,79],[103,98],[123,98],[143,76],[173,48],[193,28]] },
  { athlete:'Sven Narbonne', m:104, site:23, meet:'Limassol 2026', outcome:'plate', down:[98,104], total:191,
    source:'https://www.youtube.com/watch?v=sxI73ZDULGE&t=5380s', samples:[[21,19],[51,49],[71,71],[91,93],[111,94],[121,81],[151,45],[171,23]] },
  { athlete:'Peter Balck', m:100, site:23, meet:'Limassol 2026', outcome:'plate', down:[102,108], total:199,
    source:'https://www.youtube.com/watch?v=sxI73ZDULGE&t=6100s', samples:[[25,21],[55,51],[75,69],[95,89],[115,92],[125,79],[135,68],[155,45],[185,15]] },
  { athlete:'Brad Stephens', m:101, site:23, meet:'Limassol 2026', outcome:'plate', down:[94,100], total:194,
    source:'https://www.youtube.com/watch?v=sxI73ZDULGE&t=6400s', samples:[[27,26],[47,49],[77,80],[87,91],[107,91],[127,67],[147,45],[177,14]] },
  { athlete:'Fynn Neb', m:101, site:23, meet:'Limassol 2026', outcome:'plate', down:[98,108], total:194,
    source:'https://www.youtube.com/watch?v=sxI73ZDULGE&t=5670s', samples:[[28,24],[48,44],[78,75],[98,96],[108,97],[128,74],[148,52],[178,20]] },
  { athlete:'Jan Knutzen', m:95, site:23, meet:'Limassol 2026', outcome:'plate', down:[84,94], total:175,
    source:'https://www.youtube.com/watch?v=sxI73ZDULGE&t=8120s', samples:[[24,22],[44,43],[64,64],[84,87],[94,92],[104,78],[114,64],[134,41],[164,11]] },
]
for (const r of validation) {
  assert(!bifinSwims.some(d=>d.athlete===r.athlete))
  assert(r.samples.every(([t,z],i)=>z>0 && z<r.m && t<r.total && t>(r.samples[i-1]?.[0]||0)))
}

export function sampleDepth(d: ReturnType<typeof trial>['d'], time: number) {
  const b=d.trace.findIndex(p=>p[0]>=time)
  if (b>0) {
    const [t0,z0]=d.trace[b-1], [t1,z1]=d.trace[b]
    return z0+(z1-z0)*(time-t0)/(t1-t0)
  }
  if (d.card==='white' && time>=d.t) return 0
}
function checkpoints(rows: typeof validation) {
  console.log('meet\tathlete\tm\tleg\ttime_s\tdepth_m\tprofile\tsim_m\terror_m\tcard')
  for(const r of rows) for(const [label,profile] of Object.entries(profiles)) {
    const {d}=trial(r,profile)
    for(const [time,z] of r.samples) {
      const value=sampleDepth(d,time)
      const phase=time<=r.down[0] ? 'down' : time>=r.down[1] ? 'up' : 'turn'
      console.log([r.meet,r.athlete,r.m,phase,time,z,label,value?.toFixed(2),
        value==null?'':(value-z).toFixed(2),d.card].join('\t'))
    }
  }
}
if (import.meta.main) {
  const file = process.argv.find(s=>s.startsWith('--field='))?.slice(8)
  const rows: typeof validation = file ? JSON.parse(await Bun.file(file).text()) : validation
  if (file) {
    const substitute = Number(process.argv.find(s=>s.startsWith('--proxy='))?.slice(8))
    const seen = new Set([...bifinSwims,...validation].map(s=>s.athlete))
    for (const r of rows) {
      if (r.site == null) {
        assert(Number.isInteger(substitute), 'Specify --proxy=<site> for a meet without a game location')
        r.site = substitute
      }
      assert(r.athlete && !seen.has(r.athlete),r.athlete)
      seen.add(r.athlete)
      assert(r.outcome==='plate' && r.m>0 && r.down[0]>0 && r.down[0]<=r.down[1] && r.down[1]<r.total)
      assert(r.samples.length && r.samples.every(([t,z],i)=>z>=0 && z<=r.m && t<r.total && t>(r.samples[i-1]?.[0]||0)))
    }
  }
  if(process.argv.includes('--points')) checkpoints(rows)
  else if(process.argv.includes('--preview')) pairedReturns(rows)
  else runTrials(rows)
}
