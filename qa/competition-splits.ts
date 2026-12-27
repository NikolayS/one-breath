// bun qa/competition-splits.ts > segments.tsv
// bun qa/competition-splits.ts --monofin > segments-mono.tsv
// Compare both legs. A quick descent can disguise a slow return.
// Mark approximate reports and equipment differences explicitly.
import { play, tuned } from './attempt.ts'
import { stock } from '../src/balance.ts'

type Split = {
  name:string, code:string, metres:number, down:number, total:number,
  tag?:number, note:string, source:string
}
const samples: Split[] = [
  { name:'William Trubridge', code:'FIM', metres:116, down:124, tag:5, total:249,
    note:'Reported tag delay included in both returns', source:'https://archive.verticalblue.net/assets/archive/news-archive-html/Vertical-Blue-News-2010-04-22-1109-Results-and-report-from-Day-5/' },
  { name:'Herbert Nitsch', code:'FIM', metres:118, down:137, total:278,
    note:'Motion only, disqualified at surface', source:'https://archive.verticalblue.net/assets/archive/news-archive-html/Vertical-Blue-News-2010-04-23-1316-Report-from-Day-6-of-Vertical-Blue-2010/' },
  { name:'William Trubridge', code:'CNF', metres:84, down:95, total:200,
    note:'Rounded by athlete', source:'https://archive.verticalblue.net/assets/archive/news-archive-html/Vertical-Blue-News-2008-04-04-1332-DAY-FOUR-First-World-Record/' },
  { name:'Alexey Molchanov', code:'CWT', metres:130, down:132, total:235,
    note:'Approximate, interpreted 3.55 as 3 min 55 s', source:'https://freedivinggoldcoast.com.au/alexey-molchanovs-world-record-dive-130m-analysis/' },
  { name:'Natalia Molchanova', code:'VWT', metres:125, down:89, total:218,
    note:'Historical equipment differs', source:'https://www.deeperblue.com/molchanova-breaks-world-record/' },
  { name:'Annelie Pompe', code:'VWT', metres:126, down:80, total:196,
    note:'Monofin ascent', source:'https://www.deeperblue.com/new-world-record-in-variable-weight-for-annelie-pompe/' },
  { name:'Ben Noble', code:'VWT', metres:100, down:60, total:148,
    note:'Additional historical comparison', source:'https://www.deeperblue.com/new-australian-record-in-variable-weight-for-ben-noble/' },
  // Same training week. Article IX reports two distinct dives.
  ...([[101,64,170,'vii'], [105,70,176,'viii'], [109,66,184,'viii'],
    [113,72,192,'ix'], [117,76,200,'ix']] as const).map(([metres,down,total,part]) => ({
      name:'Tanya Streeter', code:'VWT', metres, down, total,
      note:'Training, mixed fin and rope return. Same swimmer and week',
      source:'https://www.deeperblue.com/world-record-diary-part-' + part + '/'
    })),
  { name:'Renee Blundon', code:'FIM', metres:56.6, down:74, total:149,
    note:'Training, early turn', source:'https://www.freediving.life/blog/56m-free-immersion/' },
  { name:'Renee Blundon', code:'CWT', metres:55.9, down:59, total:113,
    note:'Training, early turn', source:'https://www.freediving.life/blog/day-4-ctw/' },
  { name:'Renee Blundon', code:'CWT', metres:58.6, down:60, total:111,
    note:'Training, monofin', source:'https://www.freediving.life/blog/day-4-ctw/' }
]
if (import.meta.main) {
  const row = (...v:(string|number)[]) => console.log(v.map(x=>typeof x === 'number'? +x.toFixed(2):x).join('\t'))
  row('code','name','m','real_down_s','real_post_touch_s','real_total_s','pace','game_down_s','game_post_touch_s',
    'game_total_s','card','down_error_pct','post_touch_error_pct','total_error_pct','elapsed_s','outcome','note','source')
  for (const r of samples) for (const pace of ['reference', 'hold', 'longer glide', 'stock belt', 'stock fitting', 'club']) {
    const settings = tuned[r.code]
    const stockFit = pace === 'stock fitting' || pace === 'club'
    const mono = r.code === 'VWT' && process.argv.includes('--monofin')
    const fit = stockFit ? stock :
      pace === 'stock belt' ? { ...settings.tune, saltKg:stock.saltKg } : settings.tune
    const d = play(r.code,r.metres,{ ...settings, tagDelay:r.tag, hold:pace === 'hold',
      equipment:pace === 'club' ? 'club' : 'upgraded',
      lungs:stockFit ? 6.2 : 7,
      tune:mono ? { ...fit, vwtMono:1 } : fit,
      bursts:pace === 'hold' ? undefined : pace !== 'longer glide' ? settings.bursts :
        [settings.bursts[0],settings.bursts[1]+.5] })
    const up = r.total-r.down, after = d.t-d.plateAt
    const error = (n:number,ref:number) => 100*(n/ref-1)
    const ok = d.card === 'white'
    const note = r.code === 'VWT' ? r.note + ', game uses ' + (mono ? 'monofin' : 'bifins') : r.note
    row(mono?'VWT-MF':r.code,r.name,r.metres,r.down,up,r.total,pace,d.plateAt??'',ok?after:'',ok?d.t:'',d.card,
      d.plateAt != null ? error(d.plateAt,r.down) : '',ok?error(after,up):'',ok?error(d.t,r.total):'',
      d.t,ok?'finished':d.reason,note,r.source)
  }
}
