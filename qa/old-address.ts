// Optional browser check with Playwright installed: a player of the old
// address brings a file to the new one. Both addresses are played from this
// folder, and no request leaves the computer. Muted and headless.
//   bun qa/old-address.ts [recovery page] [folder for pictures]
// With the page that saves the file, this uses it on the old address. Without
// one it writes the same file here.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
import { bundle, entries } from '../tools/bundle.ts'
import { recoveryLive, recoveryPage } from '../src/bring.ts'

const { chromium, devices } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const [pageFile, pictures] = process.argv.slice(2)
const root = resolve(import.meta.dir, '../docs'), game = 'https://freediver.dev'
const source = await bundle(entries.game, false)
// One word in bring.ts shows the button and the link. Try both.
const flag = 'var recoveryLive = ' + recoveryLive
assert.equal(source.split(flag).length, 2)
const built = (live: boolean) => source.replace(flag, 'var recoveryLive = ' + live)
const html = pageFile && readFileSync(pageFile, 'utf8')
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-audio-output', '--disable-speech-api', '--disable-background-networking',
    '--enable-unsafe-swiftshader', '--host-resolver-rules=MAP * ~NOTFOUND'] })
const errors: string[] = [], asked: string[] = []
async function visitor(live = true, device = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...device, serviceWorkers: 'block', acceptDownloads: true })
  await context.route('**/*', route => {
    const request = route.request(), u = new URL(request.url())
    asked.push(request.method() + ' ' + u.origin + u.pathname + u.search)
    if (request.url() === recoveryPage) return route.fulfill({ contentType: 'text/html', body: html || '<title>Old address</title>' })
    const file = resolve(root, u.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(u.pathname))
    if (u.origin !== game || !file.startsWith(root + sep)) return route.abort()
    if (u.pathname === '/build/game.js') return route.fulfill({ contentType: 'text/javascript', body: built(live) })
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 })
  })
  const open = async (url: string) => {
    const page = await context.newPage()
    page.setDefaultTimeout(20000)
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (/Content Security Policy|Trusted/i.test(m.text())) errors.push(m.text()) })
    await page.goto(url)
    return page
  }
  // Write a save before the game opens, on the address it belongs to.
  const seed = async (url: string, items: Record<string, string>) => {
    const page = await open(url)
    await page.evaluate((all: Record<string, string>) => { for (const k in all) localStorage.setItem(k, all[k]) }, items)
    await page.close()
  }
  return { context, open, seed }
}
const plain = game + '/assets/three.LICENSE.txt', key = 'abyss.game.v1'
const picture = 'data:image/jpeg;base64,AAAA'
const dive = (target: number, when: number) => ({
  code: 'CWTB', site: 0, card: 'white', target, result: target, time: 40, points: target, credits: 10, energy: 60,
  when, reason: 'Clean dive', mode: 'Training', system: 'AIDA', trace: [[0, 0, 100], [20, target, 80], [40, 0, 60]],
})
const quiet = { sound: false, soundChosen: true, quality: 'Low' }
const old = { ...quiet, credits: 1450, owned: ['1-1'], equipped: ['0-0', '1-1'], completed: [], logs: [dive(14, 300), dive(12, 200)],
  surveys: { '0-0': { stars: 1, when: 1, depth: 2 } } }
const oldItems = { [key]: JSON.stringify(old), 'abyss.survey.v1.0-0': picture, 'one-breath-rings': '{"best":6,"told":[]}' }
const here = { ...quiet, credits: 1260, logs: [dive(11, 9000)], showFPS: true }
const stored = page => page.evaluate((k: string) => JSON.parse(localStorage.getItem(k)), key)
const balance = (page, text: string) => page.waitForFunction((t: string) => document.querySelector('#balance').textContent === t, text)
const shot = async (page, name: string) => { if (pictures) await page.screenshot({ path: pictures + '/' + name + '.png' }) }

// Save the file at the old address, the way a player would.
async function saveFile(someone: Awaited<ReturnType<typeof visitor>>, items: Record<string, string>) {
  await someone.seed(recoveryPage, items)
  if (!html) return Buffer.from(JSON.stringify({ app: 'one-breath', version: 1, savedAt: 1.8e12, profile: JSON.parse(items[key]),
    photos: { '0-0': picture }, rings: 6 }))
  const page = await someone.open(recoveryPage)
  const before = await page.evaluate(() => JSON.stringify(localStorage))
  await shot(page, 'page')
  const requests = asked.length
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()])
  await page.locator('#next').waitFor()
  assert.match(await page.locator('#status').innerText(), /2 dives, 1,450 credits, 1 photo\./)
  assert.match(file.suggestedFilename(), /^One-Breath-old-address-\d{4}-\d\d-\d\d\.json$/)
  await shot(page, 'page-saved')
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), before, 'The page must only read')
  assert.equal(asked.length, requests, 'Saving the file must not ask the network for anything')
  assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').length), 0, 'No outside parts')
  assert.equal(page.url(), recoveryPage)
  return readFileSync(await file.path())
}
const upload = (buffer: Buffer) => ({ name: 'old.json', mimeType: 'application/json', buffer })
try {
  // Switched off, the game doesn't mention the page.
  const off = await visitor(false)
  await off.seed(plain, { [key]: JSON.stringify(quiet) })
  const silent = await off.open(game + '/#settings')
  await silent.locator('#openBackup').waitFor()
  assert.equal(await silent.locator('#bringProgress, #recoveryPage, a[href*="nikolays.github.io"]').count(), 0)
  // The file still opens with Restore backup. An empty game offers one choice.
  await silent.setInputFiles('#backupFile', upload(await saveFile(off, oldItems)))
  await silent.locator('#restoreNow').waitFor()
  assert.equal(await silent.locator('#keepBoth').count(), 0)
  await shot(silent, 'first-visit')
  await silent.locator('#restoreNow').click()
  await balance(silent, '1,450')
  assert.equal((await stored(silent)).logs.length, 2)
  await off.context.close()
  console.log('PASS · Switched off, the button and link are gone and the file still opens')

  const on = await visitor()
  await on.seed(plain, { [key]: JSON.stringify(here), 'one-breath-rings': '{"best":3,"told":["up"]}' })
  const file = await saveFile(on, oldItems)
  const a = await on.open(game + '/#settings'), b = await on.open(game + '/')
  await a.locator('#bringProgress').scrollIntoViewIfNeeded()
  // The browser may have cleared the old save, so the game can't promise it.
  assert.match(await a.locator('.progressControls').innerText(), /may still have your progress/)
  await shot(a, 'settings')
  await a.locator('#bringProgress').click()
  const link = a.locator('#recoveryPage')
  assert.deepEqual([await link.getAttribute('href'), await link.getAttribute('rel'), await link.getAttribute('target')],
    [recoveryPage, 'noopener noreferrer', '_blank'])
  await shot(a, 'bring')
  const [visited] = await Promise.all([on.context.waitForEvent('page'), link.click()])
  await visited.waitForLoadState()
  assert.deepEqual([visited.url(), await visited.evaluate(() => [document.referrer, window.opener])], [recoveryPage, ['', null]])
  await visited.close()

  // Files the game can't read leave everything as it was.
  const untouched = JSON.stringify(await stored(a))
  for (const bad of [file.subarray(0, file.length - 20), Buffer.from('{"credits":9}'), Buffer.from(oldItems[key])]) {
    await a.locator('#backupNote').evaluate((note: HTMLElement) => { note.textContent = '' })
    await a.setInputFiles('#backupFile', upload(bad))
    await a.locator('#backupNote', { hasText: /isn’t a One Breath backup/ }).waitFor()
  }
  assert.equal(JSON.stringify(await stored(a)), untouched)

  // See both, look away, and look again. Nothing changes until a choice.
  await a.setInputFiles('#backupFile', upload(file))
  await a.locator('#keepBoth').waitFor()
  const rows = await a.locator('#sheet .spread span').allInnerTexts()
  assert.deepEqual(rows.slice(-3), ['1 dive · 1,260 credits', '2 dives · 1,450 credits', '3 dives · 1,460 credits'])
  await shot(a, 'choice')
  const [first] = await Promise.all([a.waitForEvent('download'), a.locator('#saveFirst').click()])
  const kept = JSON.parse(readFileSync(await first.path(), 'utf8'))
  assert.deepEqual([kept.profile.logs.length, kept.profile.credits], [1, 1260])
  await a.locator('#sheet button', { hasText: 'Cancel' }).click()
  assert.equal(JSON.stringify(await stored(a)), untouched)

  await a.goto(game + '/#settings')
  for (const round of ['once', 'twice']) {
    if (round === 'twice') await a.reload()
    await a.locator('#bringProgress').click()
    await a.setInputFiles('#backupFile', upload(file))
    await a.locator('#keepBoth').click()
    for (const page of [a, b]) await balance(page, '1,460')
    assert.match(await a.locator('#toast').innerText(), /^Your progress is together$/)
    const save = await stored(a)
    // One star paid 90 then. The mark notes it, and it never pays again.
    assert.deepEqual([Object.keys(save.surveys), save.surveys['0-0'].stars, save.surveys['0-0'].paid ?? 90], [['0-0'], 1, 90])
    if (round === 'twice') assert.equal(save.surveys['0-0'].paid, 90)
    assert.equal(await a.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('abyss.survey.')).length), 1)
    assert.deepEqual(save.logs.map(l => l.when), [9000, 300, 200], round)
    assert.deepEqual([save.showFPS, save.equipped[1], save.sound], [true, '1-1', false])
    assert.deepEqual(await a.evaluate(() => [localStorage.getItem('abyss.survey.v1.0-0'), JSON.parse(localStorage.getItem('one-breath-rings'))]),
      [picture, { best: 6, told: ['up'] }])
    await a.goto(game + '/#settings')
  }
  console.log('PASS · Both saves come together in every open tab, also the second time')

  // A backup of all of it, restored, and then the first file a third time.
  await a.reload()
  const [all] = await Promise.all([a.waitForEvent('download'), a.locator('#saveBackup').click()])
  await a.setInputFiles('#backupFile', upload(readFileSync(await all.path())))
  await a.locator('#restoreNow').click()
  await a.waitForFunction(() => /^Progress restored$/.test(document.querySelector('#toast').textContent))
  await a.goto(game + '/#settings')
  await a.reload()
  await a.setInputFiles('#backupFile', upload(file))
  await a.locator('#keepBoth').click()
  for (const page of [a, b]) await balance(page, '1,460')
  assert.deepEqual([(await stored(a)).surveys['0-0'].paid, (await stored(a)).logs.length], [90, 3])
  await a.goto(game + '/#settings')

  // Replacing is a separate choice, and puts back exactly the first file.
  await a.reload()
  await a.setInputFiles('#backupFile', upload(readFileSync(await first.path())))
  await a.locator('#restoreNow', { hasText: 'Replace my progress' }).click()
  for (const page of [a, b]) await balance(page, '1,260')
  assert.deepEqual((await stored(a)).logs.map(l => l.when), [9000])
  await on.context.close()
  console.log('PASS · The file saved first brings the earlier progress back')

  // The screen, touch and browser name of an iPhone, though not its Files app.
  // A tap opens the picker, which offers files that end in .json.
  const { defaultBrowserType: _, ...iphone } = devices['iPhone 14']
  const phone = await visitor(true, iphone)
  await phone.seed(plain, { [key]: JSON.stringify(here) })
  const p = await phone.open(game + '/#settings')
  for (const way of ['settings', 'bring']) {
    if (way === 'bring') { await p.goto(game + '/#settings'); await p.reload(); await p.locator('#bringProgress').tap() }
    const pick = p.locator('#openBackup')
    await pick.scrollIntoViewIfNeeded()
    const box = await pick.boundingBox()
    assert(box.height >= 44 && box.x >= 0 && box.x + box.width <= iphone.viewport.width, 'Hard to tap: ' + JSON.stringify(box))
    const [picker] = await Promise.all([p.waitForEvent('filechooser'), pick.tap()])
    assert(!picker.isMultiple())
    assert.deepEqual((await picker.element().getAttribute('accept')).split(','), ['.json', 'application/json'])
    // Closing the picker without a file changes nothing. Files may give no type.
    await picker.setFiles([])
    const [again] = await Promise.all([p.waitForEvent('filechooser'), pick.tap()])
    await again.setFiles({ name: 'One-Breath-old-address.json', mimeType: '', buffer: file })
    await p.locator('#keepBoth').waitFor()
    await shot(p, 'iphone-' + way)
    await p.locator('#keepBoth').tap()
    await balance(p, '1,460')
    assert.equal((await stored(p)).logs.length, 3)
  }
  await phone.context.close()
  console.log('PASS · The file picker opens by touch at the size of an iPhone, and takes the file twice')

  if (html) {
    const lost = await visitor()
    const page = await lost.open(recoveryPage)
    await page.locator('#save').click()
    assert.match(await page.locator('#status').innerText(), /No One Breath save here/)
    assert(await page.locator('#next').isHidden() && await page.locator('#damaged').isHidden())
    // Cut off in the middle, with nothing left for the game.
    const broken = oldItems[key].slice(0, -30)
    await lost.seed(recoveryPage, { ...oldItems, [key]: broken })
    await page.locator('#save').click()
    assert.match(await page.locator('#status').innerText(), /damaged/)
    assert(await page.locator('#next').isHidden())
    await shot(page, 'page-damaged')
    const [original] = await Promise.all([page.waitForEvent('download'), page.locator('#original').click()])
    assert.equal(readFileSync(await original.path(), 'utf8'), broken)
    // Framed by another page, it offers nothing to press.
    await lost.context.route(game + '/frame', route => route.fulfill({ contentType: 'text/html', body: '<iframe src="' + recoveryPage + '"></iframe>' }))
    const outer = await lost.open(game + '/frame')
    const inner = outer.frameLocator('iframe')
    await inner.locator('#status', { hasText: /its own tab/ }).waitFor()
    assert(await inner.locator('#save').isHidden())
    // The policy stops code and requests that aren't part of the page. Up to
    // here nothing may have run into it.
    assert.deepEqual(errors, [])
    const blocked = await page.evaluate(async () => {
      const s = document.createElement('script')
      try { s.textContent = 'window.ran = 1' } catch {}
      document.body.append(s)
      const sent = await fetch('https://nikolays.github.io/x').then(() => true, () => false)
      return [window['ran'], sent]
    })
    assert.deepEqual(blocked, [undefined, false])
    assert(errors.some(e => /connect-src/.test(e)) && errors.every(e => /Content Security Policy|Trusted/.test(e)), errors.join())
    errors.length = 0
    console.log('PASS · The page handles an empty, damaged or framed visit and can’t send anything')
  }
  assert.deepEqual(errors, [])
  const outside = [...new Set(asked)].filter(r => !r.startsWith('GET ' + game + '/') && r !== 'GET ' + recoveryPage)
  assert(outside.every(r => !/one-breath|dive|credits/i.test(r)), outside.join())
  console.log('PASS · No request carried anything of the save. Others, all blocked: ' + (outside.join(' ') || 'none'))
} finally {
  await browser.close()
}
