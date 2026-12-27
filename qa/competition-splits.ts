// bun qa/competition-splits.ts > segments.tsv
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
    note:'Monofin ascent, game uses bifins', source:'https://www.deeperblue.com/new-world-record-in-variable-weight-for-annelie-pompe/' }
]
if (import.meta.main) {
  const row = (...v:(string|number)[]) => console.log(v.map(x=>typeof x === 'number'? +x.toFixed(2):x).join('\t'))
  row('code','name','m','real_down_s','real_post_touch_s','real_total_s','pace','game_down_s','game_post_touch_s',
    'game_total_s','card','down_error_pct','post_touch_error_pct','total_error_pct','note','source')
  for (const r of samples) for (const pace of ['reference', 'hold', 'longer glide', 'stock belt']) {
    const settings = tuned[r.code]
    const d = play(r.code,r.metres,{ ...settings, tagDelay:r.tag, hold:pace === 'hold',
      tune:pace === 'stock belt' ? { ...settings.tune, saltKg:stock.saltKg } : settings.tune,
      bursts:pace === 'hold' ? undefined : pace !== 'longer glide' ? settings.bursts :
        [settings.bursts[0],settings.bursts[1]+.5] })
    const up = r.total-r.down, after = d.t-d.plateAt
    const error = (n:number,ref:number) => 100*(n/ref-1)
    const ok = d.card === 'white'
    row(r.code,r.name,r.metres,r.down,up,r.total,pace,d.plateAt,ok?after:'',ok?d.t:'',d.card,
      error(d.plateAt,r.down),ok?error(after,up):'',ok?error(d.t,r.total):'',r.note,r.source)
  }
}
