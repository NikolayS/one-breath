// Pack this project's acyclic module graph and all local media for file://.
// No bundler download, eval, worker, fetch or local server required by the result.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { extname } from 'node:path'
import { bundle, entries } from '../tools/bundle.ts'
import assert from 'node:assert/strict'
const root = new URL('../docs/', import.meta.url)
const path = (name) => new URL(name, root)
const read = (name) => readFileSync(path(name), 'utf8')
const serialize = (v) => JSON.stringify(v).replace(/</g, '\\u003c')
const types = {
  '.wav': 'audio/wav',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain;charset=utf-8',
  '.svg': 'image/svg+xml',
}
const art: Record<string, [string, string]> = {}
for (const file of readdirSync(path('assets/'))) {
  const k = 'assets/' + file
  const type = types[extname(k)]
  if (type) art[k] = [type, readFileSync(path(k)).toString('base64')]
}
function bootstrap(images: Record<string, [string, string]>, styles: string) {
  const make = (data, type) => URL.createObjectURL(new Blob([data], { type }))
  const files: Record<string, string> = (globalThis.oneBreathFiles = {})
  for (const [name, [type, text]] of Object.entries(images)) {
    const raw = atob(text)
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    files[name] = make(bytes, type)
  }
  const css = document.createElement('style')
  // Version parameters belong to the hosted files, not to the blob URLs.
  css.textContent = styles.replace(/(assets\/[\w.-]+)(?:\?v=[\w.-]+)?/g, (_, k) => files[k])
  document.head.append(css)
}
const code = await bundle(entries.game)
const script = '(' + bootstrap.toString() + ')(' + [art, read('style.css')].map(serialize).join(',') + ');\n' +
  code.replace(/<\/script/gi, '<\\/script')
const html = read('index.html')
  .replace('<head>', () => '<head>\n<!-- Original One Breath work\n' + read('../LICENSE') + '\n-->')
  .replace(/<link rel="(?:preload|stylesheet)"[^>]*>\n?/g, '')
  .replace(/<script id="first-view">[^]*?<\/script>\n?/, '')
  .replaceAll('assets/mark.svg', 'data:image/svg+xml;base64,' + art['assets/mark.svg'][1])
  .replace(/<script type="module" src="build\/game\.js[^"]*"><\/script>/, () => '<script type="module">' + script + '</script>')
assert(!html.includes('src="build/game.js') && html.split('</script>').length === 2)
assert(html.includes('MITNC-1.0'))
writeFileSync(process.argv[2] || new URL('../One-Breath.html', import.meta.url), html)
console.log(
  'Standalone game · ' +
    Object.keys(art).length +
    ' assets, ' +
    (Buffer.byteLength(html) / 1024 ** 2).toFixed(2) +
    ' MiB',
)
