// bun qa/night-card.ts
// Explore shows the casino after dark, not a daytime photo in blue. In the
// real card, on a phone and on a desktop, the arcade of the ballroom is lit
// and warm, the sky above is dark and the sea is darker than the arcade.
import assert from 'node:assert/strict'
import { root } from '../tools/bundle.ts'
import { nightCard } from '../src/night-dives.ts'
import { playStyle } from '../src/play-style.ts'
import { browser, tab } from './picture.ts'

const app = await Bun.file(root + '/src/app.ts').text()
const handed = app.match(/nightCard\(state\.logs, btn, icon, (.+)\)\n/)![1]
const asset = (path: string) => '/' + path, bg = () => 'background:url(/assets/casino-point.webp) 50% 49% / cover no-repeat'
const picture = Function('asset', 'bg', 'sites', 'return ' + handed)(asset, bg, [])
const card = nightCard([], (_, text) => '<button>' + text + '</button>', () => '', picture)
const html = '<!doctype html><meta name=viewport content="width=device-width"><link rel=stylesheet href=/style.css><style>' + playStyle + '</style><body><main style="padding:0 20px">' + card + '</main>'
const bin = await browser()
if (!bin) console.log('NOT RENDERED · Night card · no Chromium, see CHROME_BIN')
else {
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(request) {
    const { pathname } = new URL(request.url), file = Bun.file(root + '/docs' + pathname)
    return pathname === '/' ? new Response(html, { headers: { 'Content-Type': 'text/html' } }) : await file.exists() ? new Response(file) : new Response('', { status: 404 })
  } })
  try {
    const report: string[] = []
    for (const [name, w, h] of [['phone', 390, 844], ['desktop', 1280, 800]] as const) await tab(bin, server.url.href, [w, h], async (run, send) => {
      for (let i = 0; i < 100 && !await run('document.readyState==="complete"'); i++) await Bun.sleep(100)
      await Bun.sleep(400)
      const box = await run('(({x,y,width,height})=>({x,y,width,height}))(document.querySelector(".nightCard .surveyPhoto").getBoundingClientRect())')
      const { result } = await send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 2 } })
      if (process.argv[2]) await Bun.write(process.argv[2] + '-' + name + '.png', Buffer.from(result.data, 'base64'))
      // The middle column holds the building in every layout. The arcade is
      // the warmest band in it.
      const rows: number[][] = await run(`new Promise(done=>{const im=new Image;im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
        const out=[];const x=Math.round(im.width*.36),w=Math.round(im.width*.28);for(let y=0;y<im.height;y++){const d=g.getImageData(x,y,w,1).data,s=[0,0,0];for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)s[k]+=d[i+k]*4/d.length;out.push(s)}done(out)};im.src='data:image/png;base64,${result.data}'})`)
      const luma = ([r, g, b]: number[]) => .2126 * r + .7152 * g + .0722 * b, n = rows.length
      const arcade = rows.slice(n >> 3, n * .7 | 0).reduce((a, b) => b[0] - b[2] > a[0] - a[2] ? b : a), sky = rows[2], sea = rows[n - 3]
      report.push(`${name} arcade ${arcade.map(v => v.toFixed(0))} · sky ${sky.map(v => v.toFixed(0))} · sea ${sea.map(v => v.toFixed(0))}`)
      assert(arcade[0] > 1.7 * arcade[2] && luma(arcade) > 90, 'No light in the arcade, ' + report.at(-1))
      assert(luma(sky) < 40 && sky[2] >= sky[0], 'The sky is not dark, ' + report.at(-1))
      assert(luma(sea) < .6 * luma(arcade), 'The sea is as bright as the lamps, ' + report.at(-1))
    })
    console.log('PASS · Night card · ' + report.join(' · '))
  } finally { server.stop(true) }
}
