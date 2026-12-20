// Pack this project's acyclic module graph and all local media for file://.
// No bundler download, eval, worker, fetch or local server required by the result.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { posix, extname } from 'node:path'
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
const art = {}
for (const file of readdirSync(path('assets/'))) {
  const k = 'assets/' + file
  const type = types[extname(k)]
  if (type) art[k] = [type, readFileSync(path(k)).toString('base64')]
}
const modules = {},
  processing = new Set()
function visit(name) {
  if (modules[name]) return
  assert(!processing.has(name), 'Cyclic dependency at ' + name)
  processing.add(name)
  const source = read(name)
  const linked = source.replace(
    /((?:from\s*|import\(\s*)['"])(\.{1,2}\/[^'"]+\.js)['"]/g,
    (all, start, spec) => {
      const id = posix.join(posix.dirname(name), spec)
      visit(id)
      return start + '@@' + id + '@@' + all.at(-1)
    },
  )
  modules[name] = linked
  processing.delete(name)
}
visit('app.js')
function bootstrap(images, source, styles) {
  const make = (data, type) => URL.createObjectURL(new Blob([data], { type }))
  const files = (globalThis.oneBreathFiles = {})
  for (const [name, [type, text]] of Object.entries(images)) {
    const raw = atob(text)
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    files[name] = make(bytes, type)
  }
  const css = document.createElement('style')
  css.textContent = styles.replace(/assets\/[\w.-]+/g, (k) => files[k])
  document.head.append(css)
  const graph = {}
  for (const [name, code] of Object.entries(source)) {
    const body = code.replace(/@@([^@]+)@@/g, (_, ref) => {
      if (!graph[ref]) throw Error('Missing module ' + ref)
      return graph[ref]
    })
    graph[name] = make(body, 'text/javascript')
  }
  import(graph['app.js']).catch((err) => {
    const p = document.createElement('p')
    p.textContent = 'One Breath needs a current browser with WebGL 2. ' + err.message
    document.getElementById('home').replaceChildren(p)
  })
}
const script =
  '(' + bootstrap.toString() + ')(' + [art, modules, read('style.css')].map(serialize).join(',') + ');'
const html = read('index.html')
  .replace('<head>', () => '<head>\n<!-- Original One Breath work\n' + read('../LICENSE') + '\n-->')
  .replace(/<link rel="(?:preload|stylesheet)"[^>]*>\n?/g, '')
  .replaceAll('assets/mark.svg', 'data:image/svg+xml;base64,' + art['assets/mark.svg'][1])
  .replace(/<script type="importmap">[\s\S]*?<\/script>/, '')
  .replace(/<script type="module" src="app.js[^"]*"><\/script>/, () => '<script>' + script + '</script>')
assert(!html.includes('src="app.js') && html.split('</script>').length === 2)
assert(!html.includes('type="importmap"'))
for (const file of readdirSync(root).filter((name) => name.endsWith('.js'))) {
  assert(modules[file], 'Unlinked offline module ' + file)
}
assert(Object.keys(modules).some((f) => f.endsWith('three.core.min.js')))
writeFileSync(process.argv[2] || new URL('../One-Breath.html', import.meta.url), html)
console.log(
  'Standalone game · ' +
    Object.keys(art).length +
    ' assets, ' +
    Object.keys(modules).length +
    ' modules, ' +
    (Buffer.byteLength(html) / 1024 ** 2).toFixed(2) +
    ' MiB',
)
