// Fresh browser profiles only. Serve the built files in memory and never send
// audio, saves or simulated driver failures to the user's regular browser.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
import { key } from '../src/profile.ts'

const engine = process.argv[2] || 'chromium'
assert(engine === 'chromium' || engine === 'webkit')
const output = process.env.OB_SHOTS
const root = resolve(import.meta.dir, '../docs')
const live = process.argv.includes('--live')
const origin = live ? 'https://freediver.dev' : 'http://127.0.0.1:5091'
const mobile = engine === 'webkit'
const browsers = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const browser = await browsers[engine].launch(mobile ? {
  headless: true, executablePath: process.env.WEBKIT_BIN,
} : {
  headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output', '--disable-audio-input',
    '--disable-background-networking','--enable-unsafe-swiftshader'],
})
const failures: string[] = []
async function profile(failure = '') {
  const context = await browser.newContext({
    viewport: mobile ? {width:390,height:844} : {width:1366,height:768},
    deviceScaleFactor: mobile ? 2 : 1, isMobile:mobile, hasTouch:mobile, serviceWorkers:'block',
  })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (live) return route.continue()
    const file = resolve(root, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname))
    if (!file.startsWith(root + sep)) return route.abort()
    return route.fulfill({ path: file })
  })
  await context.addInitScript(fail => {
    const block = () => { throw Error('Audio disabled in tests') }
    for (const name of ['AudioContext','webkitAudioContext','Audio'])
      Object.defineProperty(window, name, { value:class { constructor() { block() } } })
    HTMLMediaElement.prototype.play = block
    if (window.speechSynthesis) window.speechSynthesis.speak = block
    const log = (window as any).graphics = { fail, calls: [] as string[] }
    const old = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind, options) {
      if (kind === 'webgl2' && options) {
        log.calls.push([options.antialias,options.powerPreference].join('/'))
        if (log.fail === 'all' || log.fail === 'high' && options.antialias) return null
      }
      return old.call(this, kind, options)
    } as typeof old
  },failure)
  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  page.on('pageerror', e => failures.push(e.message))
  const shot = async name => {
    if (output) await page.screenshot({path:output+'/'+engine+'-'+name+'.jpg',quality:83,scale:'css',timeout:8000})
  }
  const press = async (selector: string) => {
    const b = page.locator(selector)
    return mobile ? b.tap() : b.click()
  }
  const ready = async () => {
    await page.locator('#hud.guided.ready #thrust').waitFor()
    await page.locator('#game .loading').waitFor({state:'detached'})
    await page.locator('#game.awaitScenery').waitFor({state:'detached'})
  }
  const calls = () => page.evaluate(() => (window as any).graphics.calls)
  return {page, context, shot, press, ready, calls}
}
try {
  {
    const {page,context,shot,press,ready,calls} = await profile()
    await page.goto(origin)
    await page.locator('#welcome:visible').waitFor()
    assert.equal(await page.locator('button:visible').count(),2)
    await page.evaluate(()=>document.fonts.ready)
    await shot('first')
    for (const [width,height] of [[320,568],[568,320],[1024,768],[768,1024]]) {
      await page.setViewportSize({width,height})
      const fits = await page.locator('#welcome').evaluate(e => {
        const rect = e.querySelector('.primary').getBoundingClientRect()
        return e.scrollWidth <= e.clientWidth && rect.bottom <= innerHeight && rect.left >= 0
      })
      assert(fits,'Intro not reachable at '+width+' × '+height)
      if (!mobile) await shot('first-'+width)
    }
    await press('[data-do=simulator]')
    await page.locator('#hero [data-do=start]').waitFor()
    await page.goto(origin+'/?again=1')
    await page.locator('#hero [data-do=start]').waitFor()
    await page.locator('#quickLinks [data-do=fullView]').waitFor()
    assert(!await page.locator('#destinations').isVisible())
    assert(await page.locator('#kitLine').isVisible())
    await press('#quickLinks [data-do=fullView]')
    await page.reload()
    await page.locator('#destinations:visible').waitFor()
    await press('.simpleSwitch')
    await page.reload()
    await page.locator('#quickRings:visible').waitFor()
    assert.match(await page.locator('#quickRings').getAttribute('href'), /^#rings-\d+$/)
    await press('#quickLinks a[href="#first-dive"]')
    await page.locator('#welcome:visible').waitFor()
    await page.goto(origin+'/#records')
    await page.locator('#page:visible').waitFor()
    assert(!await page.locator('#welcome').isVisible())
    await page.goto(origin+'/#first-dive')
    await page.locator('#welcome:visible').waitFor()
    await page.goto(origin+'/#first-dive/2d')
    await ready()
    assert.deepEqual(await calls(),[])
    assert.equal(await page.locator('#game canvas').count(),0)
    await context.close()
    console.log('PASS · first visit, full simulator, returning save, records and invitation')
  }
  {
    const {page,context,shot,press,ready,calls} = await profile('all')
    await page.goto(origin+'/#first-dive')
    await press('#welcome [data-do=guided]')
    await page.locator('dialog[open]').waitFor()
    const error = await page.locator('dialog').innerText()
    assert.match(error, /WebGL 2/)
    assert.doesNotMatch(error, /connection|memory/i)
    assert.deepEqual(await calls(),['true/high-performance','false/default'])
    await shot('error')
    await page.evaluate(() => { (window as any).graphics.fail='' })
    await press('dialog [data-do=guided]')
    await ready()
    assert((await calls()).slice(1).every(x=>x==='false/default'))
    const size = await page.locator('#game canvas').first().evaluate(c=>c.width*c.height)
    assert(size <= 820000 && size > 0)
    await context.close()
    console.log('PASS · unavailable WebGL, retry in reduced mode, pixel budget')
  }
  for (const instruments of [true, false]) {
    const {page,context,shot:capture,press,ready,calls} = await profile(instruments ? 'all' : mobile ? 'high' : '')
    const shot = name => capture((instruments ? 'plot-' : '') + name)
    const checkRates = async (breathing: boolean) => {
      const rates = await page.evaluate(() => {
        const pulse = document.querySelector('#bpm')!.getBoundingClientRect()
        const breath = document.querySelector('#breaths')!.getBoundingClientRect()
        const panel = document.querySelector('#vitals')!.getBoundingClientRect()
        const tools = document.querySelector('.diveHead .tools')!.getBoundingClientRect()
        return {
          pulse: pulse.width > 0 && Number(document.querySelector('#bpm')!.textContent) > 0,
          breath: breath.width > 0 && Number(document.querySelector('#breaths')!.textContent) > 0,
          compact: panel.width < 120 && panel.top >= tools.bottom && panel.right <= innerWidth,
        }
      })
      assert.deepEqual(rates, { pulse: true, breath: breathing, compact: true })
    }
    await page.goto(origin)
    await press('#welcome [data-do=guided]')
    if (instruments) {
      await press('dialog [data-do=instruments]')
      assert.equal(new URL(page.url()).hash,'#first-dive/2d')
    }
    await ready()
    if (mobile) assert.deepEqual((await calls()).slice(0,2), ['true/high-performance','false/default'])
    assert.equal(await page.locator('#hud .command button:visible').count(),1)
    assert.match(await page.locator('#trainer').innerText(), mobile ? /Tap Equalize/ : /Press E/)
    await page.waitForTimeout(1250)
    await shot('surface')
    await checkRates(true)
    if (instruments) {
      assert.equal(await page.locator('#game canvas').count(),0)
      await press('#game [data-do=pause]')
      await press('dialog [data-do=restart]')
      await ready()
      await page.locator('.depthPin').waitFor()
    } else if (!mobile) {
      await page.locator('#game canvas').first().evaluate(c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
      await page.locator('dialog[open]').waitFor()
      await shot('interrupted')
      await press('dialog [data-do=guided]')
      await ready()
      assert.equal((await calls()).at(-1),'false/default')
    }
    console.log('Playing at',page.url(),(await calls()).join(' '))
    await press('#thrust')
    await page.locator('#hud:not(.count,.ready) #thrust').waitFor()
    await checkRates(false)
    // The ordinary tap helper doesn't hold a finger or allow a second one.
    // Use the same WebKit touch protocol as two-thumbs.ts.
    const touch = async (type, id, selector) => {
      const box = await page.locator(selector).boundingBox()
      const touchPoints = [{id,x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)}]
      const wire = page['_connection'].toImpl(page).delegate._pageProxySession
      await wire.send('Input.dispatchTouchEvent',{type,touchPoints})
    }
    if (mobile) await touch('touchStart',1,'#thrust')
    else await page.keyboard.down('Space')
    // Hold the kick throughout. An ignored prompt must actually stop the descent.
    const eq = page.locator('#eq.alert')
    let equalizations = 0
    await page.locator('#secondaryGauge:visible').waitFor()
    assert.equal(await page.locator('#eqLabel').innerText(), 'Equalize')
    for (;;) {
      await page.locator('#eq.alert, #turn.alert').first().waitFor({timeout:12000})
      if (!await eq.isVisible()) break
      if (!equalizations) {
        assert.match(await page.locator('#trainer').innerText(), mobile ? /Tap Equalize/ : /Press E/)
        await shot('down')
        if (instruments) {
          await page.locator('#trainer').filter({hasText:'Descent paused'}).waitFor({timeout:4000})
          await shot('stopped')
        }
      }
      if (mobile) {
        await touch('touchStart',2,'#eq')
        await touch('touchEnd',2,'#eq')
      } else await page.keyboard.press('KeyE')
      await eq.waitFor({state:'hidden',timeout:2000})
      equalizations++
    }
    assert(equalizations >= 2, 'Reached the plate without repeated manual equalization')
    if (mobile) {
      await touch('touchStart',2,'#turn')
      await touch('touchEnd',2,'#turn')
    } else await page.keyboard.press('KeyT')
    await page.locator('#trainer').filter({hasText:/Let go/}).waitFor()
    if (mobile) await touch('touchEnd',1,'#thrust')
    else await page.keyboard.up('Space')
    await shot('glide')
    for (let i=0;i<3;i++) {
      const selector = '#hud.protocol [data-do="signal.'+i+'"].alert'
      await page.locator(selector).waitFor()
      if (i === 0) await checkRates(true)
      assert.equal(await page.locator('.signalButtons button:visible').count(),1)
      await page.waitForTimeout(700)
      if (i===0) await shot('finish')
      if (mobile) await press(selector)
      else await page.keyboard.press('Digit'+(i+1))
    }
    await page.locator('.diveResult').waitFor()
    await shot('result')
    const state = await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
    assert.equal(state.logs[0].card,'white')
    assert.equal(state.logs[0].result,10)
    assert.equal(state.logs[0].assist,false)
    assert.equal(state.logs[0].eq,equalizations)
    assert(!state.assist)
    assert.equal(state.quality,'Auto')
    assert.match(await page.locator('.diveResult').innerText(), /First dive complete/)
    if (!instruments) {
      await press('.diveResult [data-do=details]')
      await page.locator('#resultReserve').waitFor()
    } else {
      assert.deepEqual(await calls(),['true/high-performance','false/default'])
    }
    await press('.diveResult [data-do=end]')
    await page.locator('#hero [data-do=start]').waitFor()
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).logs.length,key),1)
    await context.close()
    console.log('PASS · '+(instruments?'2D with WebGL disabled':'3D')+' · 10 m, '+equalizations+' manual EQs, tag, positive glide, signals, white card, settings preserved')
  }
  assert.deepEqual(failures,[])
} finally {
  await browser.close()
}
