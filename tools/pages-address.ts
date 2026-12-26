import { homepage, siteName } from '../src/address.ts'

// GitHub Pages serves the game at its own address only while this one file
// names it. A release without it takes the address down for everybody, and
// with it the way to every saved dive.
export async function checkAddress(folder: string) {
  const file = Bun.file(folder + '/CNAME')
  if (!await file.exists()) throw Error(`docs/CNAME is missing. Without it ${homepage} stops working. It holds one line: ${siteName}`)
  const named = await file.text()
  if (named.trim() !== siteName) throw Error(`docs/CNAME names ${JSON.stringify(named.trim())} instead of ${siteName}`)
}
