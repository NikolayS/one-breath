import { bundle, entries, root } from './bundle.ts'
import { checkAddress } from './pages-address.ts'

const check = Bun.argv.includes('--check')
await checkAddress(root + '/docs')
for (const [key, entry] of Object.entries(entries)) {
  const banner = '// Generated from ' + entry + ' by bun run build. See LICENSE and docs/assets/three.LICENSE.txt.\n'
  const code = banner + await bundle(entry)
  const version = Bun.hash(code).toString(16)
  const folder = root + '/docs/' + (key === 'guide' ? 'guide/' : '')
  const page = Bun.file(folder + 'index.html')
  const cssVersion = Bun.hash(await Bun.file(folder + 'style.css').text()).toString(16)
  const output = Bun.file(root + '/docs/build/' + key + '.js')
  const pattern = new RegExp('build/' + key + '\\.js(\\?v=[a-z0-9]+)?')
  const html = await page.text()
  if (!pattern.test(html)) throw Error('No script for ' + key)
  const stylesheet = /href="style\.css(?:\?v=[a-z0-9]+)?"/
  if (!stylesheet.test(html)) throw Error('No stylesheet for ' + key)
  let updated = html.replace(pattern, 'build/' + key + '.js?v=' + version)
    .replace(stylesheet, 'href="style.css?v=' + cssVersion + '"')
  if (key === 'game') {
    const loader = /<script id="first-view">[^]*?<\/script>/
    if (!loader.test(updated)) throw Error('Missing first view script in the game')
    const first = (await bundle('src/first-view.ts')).trim()
    updated = updated.replace(loader, () => '<script id="first-view">' + first + '</script>')
  }
  if (check) {
    if (updated !== html || !await output.exists() || await output.text() !== code)
      throw Error('Outdated GitHub Pages files for ' + key + '. Run bun run build.')
  } else {
    await Bun.write(output, code)
    if (updated !== html) await Bun.write(page, updated)
  }
  console.log(key, version, Math.round(Buffer.byteLength(code) / 1024), 'KiB · CSS', cssVersion)
}
