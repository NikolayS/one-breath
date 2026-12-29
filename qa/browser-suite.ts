// The optional browser checks as one release suite, muted and headless. It
// starts a preview of its own, runs the cases one at a time and stops whatever
// it started.
//   bun run check:browser [--port 5091] [--recovery page.html] [--evidence folder] [--only name]
// A required case that fails, can't run or reports less than it should fails the
// suite with exit code 1. With --only, a clean run ends with 2: it isn't a release check.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values: options } = parseArgs({ args: Bun.argv.slice(2), options: {
  port: { type: 'string', default: '0' }, recovery: { type: 'string' }, evidence: { type: 'string' },
  only: { type: 'string' }, probe: { type: 'string' },
} })
const engines = ['chromium', 'webkit'] as const
type Engine = typeof engines[number]

// A child of the suite looks for one browser, so that a missing or stuck one
// is handled like any other case.
if (options.probe) try {
  const engine = options.probe as Engine
  const browsers = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
  const browser = await browsers[engine].launch({
    headless: true, timeout: 30000, executablePath: engine === 'webkit' ? process.env.WEBKIT_BIN : process.env.CHROME_BIN,
    ...(engine === 'chromium' && { args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output',
      '--disable-audio-input', '--disable-background-networking', '--enable-unsafe-swiftshader'] }),
  })
  try {
    const gpu = await (await browser.newPage()).evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')
      return gl && gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
    })
    if (!gpu) throw Error('No WebGL 2 in ' + engine)
    console.log(browser.version() + ' · ' + gpu)
  } finally {
    await browser.close()
  }
  process.exit(0)
} catch (error) {
  // The first line says what is wrong. Playwright adds its whole log.
  console.log(String(error?.message ?? error).trim().split('\n')[0].slice(0, 240))
  process.exit(1)
}

const port = Number(options.port)
if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Not a port: ' + options.port)
const root = resolve(import.meta.dir, '..')
// Browser profiles and downloads go here too, and nothing else ever does.
const folder = mkdtempSync(join(tmpdir(), 'ob-qa-'))
// The checks that call Bun by name have to get this one. None of them keeps pictures.
const env = { ...process.env, TMPDIR: folder, PATH: dirname(process.execPath) + delimiter + process.env.PATH,
  QA_CAPTURE: undefined, PICTURES: undefined, EVIDENCE: undefined }

// "passes" is the number of cases a script has to report. A script that ends
// early or loses a case doesn't count as passed.
const here = '{port}'
type Case = { name: string, engine: Engine, command: string[], passes: number, optional?: string }
const cases: Case[] = [
  ...engines.flatMap(engine => [
    { name: 'audio-return ' + engine, engine, command: ['qa/audio-return.ts', engine], passes: 4 },
    { name: 'first link ' + engine, engine, command: ['qa/first-link.ts', here, engine], passes: 3 },
    { name: 'gear identity ' + engine, engine, command: ['qa/gear-identity.ts', here, engine], passes: 2 },
    { name: 'dive display ' + engine, engine, command: ['qa/dive-display.ts', here, engine], passes: 3 },
    { name: 'guided dive ' + engine, engine, command: ['qa/welcome.ts', engine], passes: 4 },
    { name: 'two-thumbs ' + engine, engine, command: ['qa/two-thumbs.ts', engine], passes: 9 },
  ]),
  { name: 'webgl-loss', engine: 'chromium', command: ['qa/webgl-loss.ts', here], passes: 6 },
  { name: 'tune kit', engine: 'chromium', command: ['qa/tune-kit.ts', here], passes: 3 },
  { name: 'two tabs', engine: 'chromium', command: ['qa/tabs.ts', here], passes: 3 },
  { name: 'full-storage', engine: 'chromium', command: ['qa/full-storage.ts', here], passes: 3 },
  { name: 'scorecard', engine: 'chromium', command: ['qa/scorecard-tabs.ts', here], passes: 2 },
  { name: 'old-address', engine: 'chromium', command: ['qa/old-address.ts'], passes: 5 },
  // Four early turns per camera, then five phones across four depth events.
  // Each group reports one line only after every dive passes.
  ...['side', 'first', 'ascent'].map((group): Case => ({ name: 'turn-hud ' + group, engine: 'chromium', command: ['qa/turn-hud.ts', group], passes: 1 })),
  { name: 'depth', engine: 'chromium', command: ['qa/depth-scenes.ts', here], passes: 27 },
  // The page lives in another repository. Once named, it is required.
  { name: 'recovery page', engine: 'chromium', command: ['qa/old-address.ts', resolve(options.recovery ?? '')], passes: 6,
    ...(!options.recovery && { optional: 'no --recovery page given' }) },
]

type Child = ReturnType<typeof start>
const start = (command: string[]) => Bun.spawn([process.execPath, ...command],
  { cwd: root, env, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
let current: Child | undefined, preview: Child | undefined, closing: Promise<number> | undefined
// Playwright closes its browser when asked to stop.
async function stop(child?: Child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  child.kill('SIGTERM')
  if (await Promise.race([child.exited, Bun.sleep(10000).then(() => 'stuck')]) === 'stuck') child.kill('SIGKILL')
  await child.exited
}
async function run(command: string[], seconds: number, show = true) {
  const child = current = start(command), from = performance.now()
  let output = '', late = false
  const timer = setTimeout(() => { late = true; void stop(child) }, seconds * 1000)
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder(), reader = stream.getReader()
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      const text = decoder.decode(part.value, { stream: true })
      output += text
      if (show) process.stdout.write(text)
    }
  }
  const reading = Promise.all([read(child.stdout), read(child.stderr)])
  const exit = await child.exited
  clearTimeout(timer)
  await Promise.race([reading, Bun.sleep(2000)])
  current = undefined
  // A signal is stopping the suite and ends it. Don't go on to another case.
  if (closing) await new Promise(() => {})
  return { output, exit, late, seconds: Math.round((performance.now() - from) / 1000) }
}
async function open() {
  const child = preview = start(['tools/serve.ts', '--preview', String(port)])
  const errors = new Response(child.stderr).text()
  // The server prints its address once it listens. Without one it just ends.
  const first = child.stdout.getReader().read().then(part => new TextDecoder().decode(part.value))
  const url = (await Promise.race([first, Bun.sleep(20000).then(() => '')])).trim()
  if (!url) {
    await stop(child)
    throw Error('The preview did not start on port ' + port + ':\n' + (await errors).trim())
  }
  const page = await fetch(url)
  if (!page.ok || !(await page.text()).includes('build/game.js')) throw Error('No game at ' + url)
  return new URL(url).port
}

// Whatever still runs with the folder of this suite in its command is a browser
// a stuck case left behind.
const leftovers = () => Bun.spawnSync(['ps', '-axo', 'pid=,command=']).stdout.toString().split('\n')
  .filter(line => line.includes(folder)).map(line => parseInt(line))
const shutdown = () => closing ??= (async () => {
  await stop(current)
  await stop(preview)
  let left = leftovers()
  for (let i = 0; left.length && i < 20; i++) { await Bun.sleep(100); left = leftovers() }
  for (const pid of left) try { process.kill(pid, 'SIGKILL') } catch {}
  rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  return left.length
})()
for (const [signal, code] of [['SIGHUP', 129], ['SIGINT', 130], ['SIGTERM', 143]] as const) process.once(signal, async () => {
  console.log('\nStopped by ' + signal)
  await shutdown()
  process.exit(code)
})

type Result = { name: string, status: 'PASS' | 'FAIL' | 'MISSING' | 'NOT RUN', note: string, seconds: number, optional: boolean }
const results: Result[] = [], notes: string[] = [], found: Partial<Record<Engine, string>> = {}
const chosen = cases.filter(c => !options.only || c.name.includes(options.only))
let problem = chosen.length ? '' : 'No case is called ' + options.only
try {
  if (options.evidence) mkdirSync(options.evidence, { recursive: true })
  const missing: Partial<Record<Engine, string>> = {}
  for (const engine of engines) if (chosen.some(c => c.engine === engine)) {
    const { output, exit } = await run(['qa/browser-suite.ts', '--probe', engine], 60, false)
    const [line] = output.trim().split('\n')
    if (exit === 0) found[engine] = line
    else missing[engine] = line || 'exit code ' + exit
    console.log((exit === 0 ? 'FOUND · ' : 'MISSING · ') + engine + ' · ' + (found[engine] ?? missing[engine]))
  }
  const at = chosen.some(c => c.command.includes(here) && !missing[c.engine]) ? await open() : ''
  if (at) console.log('PREVIEW · http://127.0.0.1:' + at)
  for (const c of chosen) {
    const report = (status: Result['status'], note = '', seconds = 0) => {
      results.push({ name: c.name, status, note, seconds, optional: !!c.optional })
      console.log(status + ' · ' + c.name + (note && ' · ' + note))
    }
    if (c.optional) { report('NOT RUN', c.optional); continue }
    if (missing[c.engine]) { report('MISSING', 'no ' + c.engine); continue }
    const file = c.command.filter(part => /\.(ts|html)$/.test(part)).map(part => resolve(root, part)).find(path => !existsSync(path))
    if (file) { report('MISSING', 'no file ' + file); continue }
    console.log('\nRUN · ' + c.name)
    const { output, exit, late, seconds } = await run(c.command.map(part => part === here ? at : part), 600)
    if (options.evidence) writeFileSync(join(options.evidence, c.name.replaceAll(' ', '-') + '.log'), output)
    notes.push(...output.split('\n').filter(line => /^(WATCH|SLOW) /.test(line)))
    const passes = output.match(/^(PASS|Recovered) /gm)?.length ?? 0
    const why = late ? 'stopped after ' + seconds + ' s' : exit !== 0 ? 'exit code ' + exit :
      passes < c.passes ? 'only ' + passes + ' of ' + c.passes + ' cases reported' : ''
    report(why ? 'FAIL' : 'PASS', why || passes + ' cases, ' + seconds + ' s', seconds)
  }
} catch (error) {
  problem = error instanceof Error ? error.message : String(error)
}
const left = await shutdown()
if (left && !problem) problem = left + ' browser processes had to be stopped'

console.log('\nBrowser suite')
for (const c of chosen) if (!results.some(r => r.name === c.name))
  results.push({ name: c.name, status: 'NOT RUN', note: 'the suite stopped first', seconds: 0, optional: !!c.optional })
for (const r of results) console.log('  ' + r.status.padEnd(8) + r.name + (r.note && ' · ' + r.note) + (r.optional ? ' (optional)' : ''))
for (const note of notes) console.log('  ' + note)
const bad = results.filter(r => !r.optional && r.status !== 'PASS').length
const skipped = cases.length - chosen.length
const code = problem || bad ? 1 : skipped ? 2 : 0
const verdict = problem ? 'FAIL · ' + problem : bad ? 'FAIL · ' + bad + ' required checks did not pass' :
  skipped ? 'PARTIAL · ' + skipped + ' checks left out by --only, not a release check' :
  'PASS · all ' + results.filter(r => !r.optional).length + ' required checks'
console.log(verdict + '\nA real phone still has to be checked by hand.')
if (options.evidence) writeFileSync(join(options.evidence, 'report.json'), JSON.stringify({ verdict, code, browsers: found, results, notes }, null, 2) + '\n')
process.exit(code)
