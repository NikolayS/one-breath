// Pictures of the real scenes for checks in the suite. A headless, muted
// Chromium with a profile of its own renders them from the working tree.
// Playwright's Chromium is found by itself, CHROME_BIN names another one.
import { existsSync } from 'node:fs'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { bundle, root } from '../tools/bundle.ts'

export type Shot = {
  site: number, light?: 'Daylight' | 'Dusk' | 'Low light', quality?: 'High' | 'Balanced' | 'Low'
  code?: string, target?: number, torch?: boolean
  // World time in seconds. The diver stays at the chosen depth while waves move.
  time?: number
  // Metres below the surface, on the way down or up. Omit it for the buoy.
  depth?: number, up?: boolean
  // Free swim at the surface. X and Z are metres from the float.
  swim?: [number, number]
  // Radians. Yaw turns right from the middle of the shore.
  yaw?: number, pitch?: number, zoom?: number
}
type Area = [left: number, bottom: number, right: number, top: number]
export class Picture {
  // The vertical angle of the lens, in degrees and before any zoom.
  constructor(readonly w: number, readonly h: number, readonly fov: number, readonly pixels: Uint8Array) {}
  // Mean display colour, 0 to 255, of a part of the frame given in shares.
  mean([left, bottom, right, top]: Area = [0, 0, 1, 1]) {
    const sum = [0, 0, 0]
    let n = 0
    for (let y = Math.floor(bottom * this.h); y < Math.ceil(top * this.h); y++)
      for (let x = Math.floor(left * this.w); x < Math.ceil(right * this.w); x++, n++)
        for (let c = 0; c < 3; c++) sum[c] += this.pixels[4 * (y * this.w + x) + c]
    return sum.map(v => v / n)
  }
}
export const luma = ([r, g, b]: number[]) => .2126 * r + .7152 * g + .0722 * b

export async function browser() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN
  const linux = process.platform === 'linux'
  const cache = homedir() + (linux ? '/.cache' : '/Library/Caches') + '/ms-playwright/'
  const found = existsSync(cache) ? (await readdir(cache)).filter(name => /^chromium-\d+$/.test(name)).sort() : []
  for (const name of found.reverse()) for (const path of linux ? ['chrome-linux/chrome', 'chrome-linux64/chrome']
    : ['arm64', 'x64'].map(cpu => `chrome-mac-${cpu}/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`))
    if (existsSync(cache + name + '/' + path)) return cache + name + '/' + path
}

// One page in a private browser, muted and without a window. The browser is
// gone when the work is done.
type Run = (expression: string) => Promise<any>
type Send = (method: string, params: object) => Promise<{ result?: any, error?: unknown }>
export async function tab<T>(bin: string, address: string, [width, height]: number[], work: (run: Run, send: Send) => Promise<T>): Promise<T> {
  const profile = await mkdtemp(tmpdir() + '/one-breath-')
  const chrome = Bun.spawn([bin, '--headless=new', '--mute-audio', '--disable-audio-output', '--disable-speech-api',
    ...process.platform === 'darwin' ? ['--use-angle=metal', '--use-mock-keychain'] : [], '--ignore-gpu-blocklist',
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdout: 'ignore', stderr: 'ignore' })
  try {
    const note = profile + '/DevToolsActivePort'
    for (let i = 0; !existsSync(note); i++) {
      if (i > 200 || chrome.exitCode != null) throw Error('The browser did not start')
      await Bun.sleep(100)
    }
    const port = (await Bun.file(note).text()).split('\n')[0]
    const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?` + encodeURIComponent(address), { method: 'PUT' })).json()
    const socket = new WebSocket(tab.webSocketDebuggerUrl)
    await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail })
    const waiting = new Map<number, (reply: { result?: any, error?: unknown }) => void>()
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data as string)
      waiting.get(message.id)?.(message)
      waiting.delete(message.id)
    }
    let calls = 0
    const send = (method: string, params: object) => new Promise<{ result?: any, error?: unknown }>(done => {
      waiting.set(++calls, done)
      socket.send(JSON.stringify({ id: calls, method, params }))
    })
    const run = async (expression: string) => {
      const { result, error } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (error || result.exceptionDetails) throw Error(result?.exceptionDetails?.exception?.description ?? JSON.stringify(error))
      return result.result.value
    }
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    const result = await work(run, send)
    socket.close()
    return result
  } finally {
    chrome.kill()
    await chrome.exited
    await rm(profile, { recursive: true, force: true, maxRetries: 3 })
  }
}

// Undefined without a browser. The caller has to say so in its report.
export async function pictures(shots: Shot[], size = [320, 200]): Promise<Picture[] | undefined> {
  const bin = await browser()
  if (!bin) return
  const script = await bundle('qa/browser/picture.ts', false)
  const page = '<!doctype html><style>html,body,main{margin:0;width:100%;height:100%;overflow:hidden}canvas{display:block}</style><main></main><script type=module src=/page.js></script>'
  const server = Bun.serve({
    hostname: '127.0.0.1', port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url)
      if (pathname === '/') return new Response(page, { headers: { 'Content-Type': 'text/html' } })
      if (pathname === '/page.js') return new Response(script, { headers: { 'Content-Type': 'text/javascript' } })
      const file = Bun.file(root + '/docs' + pathname)
      return await file.exists() ? new Response(file) : new Response('Not found', { status: 404 })
    },
  })
  try {
    return await tab(bin, server.url.href, size, async run => {
      for (let i = 0; !await run('!!window.shoot'); i++) {
        if (i > 300) throw Error('The page did not start')
        await Bun.sleep(100)
      }
      const taken: Picture[] = []
      for (const shot of shots) {
        const { w, h, fov, pixels } = await run(`shoot(${JSON.stringify(shot)})`)
        taken.push(new Picture(w, h, fov, new Uint8Array(Buffer.from(pixels, 'base64'))))
      }
      return taken
    })
  } finally {
    server.stop(true)
  }
}
