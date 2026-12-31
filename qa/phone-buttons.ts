// bun qa/phone-buttons.ts
// On a phone every button at the top of a dive and of a photo swim is 44 px
// wide and high, clear of the next one and of the name of the place. What is
// left out there is on the pause screen. A speaker that lost its device comes
// back to the top of the dive, because a tap on it brings the sound back. The first row at home has the pool,
// and Explore names buttons a finger can tap, not keys.
import assert from 'node:assert/strict'
import { root } from '../tools/bundle.ts'
import { broadcastButton, photoButton } from '../src/camera.ts'
import { icon } from '../src/icons.ts'
import { playStyle } from '../src/play-style.ts'
import { route, withGoal } from '../src/routes.ts'
import { trainingProfile } from '../src/training.ts'
import { targetNote } from '../src/training-view.ts'
import { sites } from '../src/world.ts'
import { browser, tab } from './picture.ts'

const read = (name: string) => Bun.file(root + '/src/' + name).text(), app = await read('app.ts'), survey = await read('survey.ts')
const js = (code: string) => new Bun.Transpiler({ loader: 'ts' }).transformSync('(' + code + ')').replace(/;\s*$/, '')
const place = { ...sites[39], place: 'Santa Catalina Island, California' }
const btn = (go: string, text: string, style = '', more = '') => `<button data-do="${go}" class="${style}" ${more}>${text}</button>`
const make = (id: string, text: string, style = 'chip', label = '') => `<button type="button" id="${id}" class="${style}" title="${label}">${text}</button>`
const names = { btn, make, icon, photoButton, broadcastButton, asset: (p: string) => '/' + p, site: place, view: { dive: { site: place } }, state: { mode: 'Training', system: 'AIDA', target: 10 }, code: 'CWTB', simRate: 1, pretty: () => '10 m' }
const head = (source: string, from: string) => {
  const text = source.slice(source.indexOf(from)), piece = text.slice(0, text.indexOf("'</div></div>'") + 14)
  return new Function(...Object.keys(names), 'return ' + js(piece))(...Object.values(names)) as string
}
// The speaker as soundUI() draws it while the browser holds back the sound.
const waiting = (html: string) => {
  const lost = html.replace(/(<button data-do="audioGame" class="icon)("[^>]*>)/, '$1 audioWaiting$2' + icon('resumeSound') + '<span>Resume sound</span>')
  assert(lost !== html, 'No speaker at the top of a dive')
  return lost.replace('aria-label="Sound"', 'aria-label="Tap to resume sound"')
}
// The goal button in the editor used to lose its touch size to #planGoal.
const goal = { className: '', innerHTML: '', querySelector: () => null }
targetNote(goal, trainingProfile({ xp: 1100, best: { CWT: 150 } }), 'CWTB', 90, sites[0], () => {})
const pages: Record<string, string> = {
  goal: `<dialog open id="sheet" class="surfacePlan"><div id="planGoal" class="${goal.className}">${goal.innerHTML}</div></dialog>`,
  dive: '<section id="game"><div id="hud">' + head(app, `'<div class="diveHead"><div class="row"><img`) + '</div></section>',
  silenced: '<section id="game"><div id="hud">' + waiting(head(app, `'<div class="diveHead"><div class="row"><img`)) + '</div></section>',
  onAir: '<section id="game"><div id="hud" class="ready airing">' + waiting(head(app, `'<div class="diveHead"><div class="row"><img`)) + '</div></section>',
  swim: '<section id="game"><div id="hud" class="survey">' + head(survey, `'<div class="diveHead"><div><div class="label">Free swim`) + '</div></section>',
  home: '<main id="menu"><div id="bottom"><div id="destinations">' + ['Bahamas', 'Egypt', 'Mexico', 'Honduras', 'Pool'].map(n => `<button class="thumb"><span>${n}</span></button>`).join('') +
    '<button class="thumb poolJump"><span>Deep pools</span></button><button class="allSites"><span>All sites</span></button></div></div></main>',
}
const faults: string[] = []
const bin = await browser()
if (!bin) console.log('NOT RENDERED · Phone buttons · no Chromium, see CHROME_BIN')
else {
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(request) {
    const { pathname } = new URL(request.url), body = pages[pathname.slice(1)], file = Bun.file(root + '/docs' + pathname)
    return body != null ? new Response('<!doctype html><meta name=viewport content="width=device-width"><link rel=stylesheet href=/style.css><style>' + playStyle + '</style><body>' + body, { headers: { 'Content-Type': 'text/html' } })
      : await file.exists() ? new Response(file) : new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } })
  } })
  try {
    await tab(bin, server.url.href, [390, 844], async (run, send) => {
      const open = async (page: string, [width, height]: number[]) => {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true })
        await send('Page.navigate', { url: server.url.href + page })
        await Bun.sleep(150)
        for (let i = 0; i < 100 && !await run('document.readyState==="complete"&&location.pathname==="/' + page + '"').catch(() => false); i++) await Bun.sleep(60)
      }
      for (const page of ['dive', 'silenced', 'onAir', 'swim']) for (const size of [[390, 844], [360, 740], [320, 690]]) {
        await open(page, size)
        const { boxes, title } = await run(`(()=>{const box=e=>{const{left,top,right,bottom,width,height}=e.getBoundingClientRect();return{left,top,right,bottom,width,height,name:e.getAttribute('aria-label')||e.title||e.textContent}};
          return{boxes:[...document.querySelectorAll('.diveHead button')].filter(e=>e.getClientRects().length).map(box),title:box(document.querySelector('.diveHead > :first-child'))}})()`)
        const at = `${page} on ${size[0]} px`
        boxes.forEach((b: any, i: number) => {
          if (b.width < 44 || b.height < 44) faults.push(`${at}: ${b.name} is ${b.width.toFixed(0)}x${b.height.toFixed(0)}`)
          if (b.right > size[0] - 4 || (i && b.left < boxes[i - 1].right + 2)) faults.push(`${at}: ${b.name} runs into its neighbour or the edge`)
        })
        if (title.right > boxes[0].left || title.width < 88) faults.push(`${at}: the name has ${title.width.toFixed(0)} px`)
        if (['silenced', 'onAir'].includes(page) && !boxes.some((b: any) => b.name === 'Tap to resume sound')) faults.push(at + ': no way to resume the sound')
        if (page !== 'swim' && !boxes.some((b: any) => b.name === 'Change camera')) faults.push(at + ': no way to cycle cameras')
        if (!boxes.some((b: any) => /pause/i.test(b.name))) faults.push(at + ': no Pause')
      }
      for (const size of [[390, 844], [320, 690]]) {
        await open('home', size)
        const row: string[] = await run(`[...document.querySelectorAll('#destinations button')].filter(e=>e.getClientRects().length).map(e=>e.textContent)`)
        if (!row.includes('Pool') || !row.includes('All sites') || row.length !== 5) faults.push(`home on ${size[0]} px: ` + row.join(', '))
        await open('goal', size)
        const fits = await run(`(() => {
          const note = document.querySelector('#planGoal.danger'), button = note.querySelector('button')
          return button.offsetHeight >= 44 && button.offsetWidth >= 44 && note.scrollWidth <= note.clientWidth
        })()`)
        if (!fits) faults.push(`The goal warning or its button does not fit at ${size[0]} px`)
      }
    })
  } finally { server.stop(true) }
}
// Whatever the phone leaves out has to be on its pause screen.
const pause = app.match(/^function pause\([\s\S]*?\n\}\n/m)![0]
if (!/audioControls\(\)/.test(pause) || !/airNow/.test(pause)) faults.push('The pause screen lacks sound or the broadcast camera')
// Words for fingers where there are no keys.
const guide = app.slice(app.indexOf('surveyGuide panel'), app.indexOf("pageOf(id, html,section)"))
if (!/touchHints\.matches/.test(guide)) faults.push('Explore names keys on a phone')
const paused = survey.slice(survey.indexOf('id="sPause"'), survey.indexOf("make('resumeSwim'"))
if (!/touch/i.test(paused)) faults.push('The pause of a photo swim names keys on a phone')
// A link without a target opens the buoy with the next goal of the player.
const link = route(withGoal('#surface-4?code=STA', sites, () => 90), '', sites) as any
if (link?.page !== 'surface' || link.option?.code !== 'STA' || link.option.site !== 4) faults.push('#surface-4?code=STA opens ' + JSON.stringify(link))
assert(!faults.length, faults.join('\n'))
console.log('PASS · Phone buttons · 44 px at the top of a dive and a photo swim, Pool at home, words for fingers')
