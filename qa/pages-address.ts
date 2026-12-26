// The build and its check both refuse a release that would lose the address.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { homepage, siteName } from '../src/address.ts'
import { root } from '../tools/bundle.ts'
import { checkAddress } from '../tools/pages-address.ts'

await checkAddress(root + '/docs')
assert.equal((await Bun.file(root + '/package.json').json()).homepage, homepage)
const folder = await mkdtemp(tmpdir() + '/one-breath-address-')
try {
  await assert.rejects(checkAddress(folder), /missing/, 'A release without an address passes')
  for (const wrong of ['', 'nikolays.github.io', siteName + '\nwww.' + siteName, 'https://' + siteName]) {
    await Bun.write(folder + '/CNAME', wrong)
    await assert.rejects(checkAddress(folder), /instead of/, JSON.stringify(wrong))
  }
  for (const right of [siteName, siteName + '\n']) {
    await Bun.write(folder + '/CNAME', right)
    await checkAddress(folder)
  }
} finally {
  await rm(folder, { recursive: true, force: true })
}
// Before the first file is written, so that a refused build leaves no trace.
const build = await Bun.file(root + '/tools/build.ts').text(), guard = build.indexOf('await checkAddress(')
assert(guard > 0 && guard < build.indexOf('for (const'), 'The build does not ask for the address first')
console.log('PASS · docs/CNAME keeps ' + siteName)
