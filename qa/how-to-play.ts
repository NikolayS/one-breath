import assert from 'node:assert/strict'
// Five screens of keyboard shortcuts met a player on a phone. The page now
// opens with the demo, speaks for the device, and stays short.
const { howToPlay } = await import('../src/how-to-play.ts' as string).catch(() => ({})) as any
assert(howToPlay, 'How to play still lists the keyboard first')
const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const button = (action: string, label: string, cls = '') => '<button class="' + cls + '" data-do="' + action + '">' + label + '</button>'
for (const touch of [true, false]) {
  const html = howToPlay(touch, button)
  const open = html.replace(/<details[\s\S]*?<\/details>/g, '')
  assert.match(html.replace(/^(<div[^>]*>)+/, ''), /^<button[^>]*data-do="demo"/, 'Watch demo is not first')
  for (const term of ['CWTB', 'CWT', 'CNF', 'FIM', 'DYN', 'STA', 'AIDA', 'Tag', 'Reserve', 'Range', 'Goal']) {
    const row = [...open.matchAll(/<div class="keyline">([\s\S]*?)<\/div>/g)].map(m => plain(m[1])).filter(t => new RegExp('^' + term + '\\b').test(t))
    assert.equal(row.length, 1, term + ' is not introduced on one line')
    assert(row[0].length <= 90, term + ' takes more than a line: ' + row[0])
  }
  assert(plain(open).length < 1300, 'Too long before the fold: ' + plain(open).length)
  assert(plain(html).length < 3000, 'Too long: ' + plain(html).length)
  if (touch) {
    assert(!/Space|\b[Pp]ress\b|[Kk]eyboard/.test(plain(html)), 'Keys on a touch screen: ' + plain(html))
    assert.match(plain(open), /Tap Equalize/)
  } else assert.match(plain(open), /Space/)
  // In the pool one control surfaces and the other only turns at the wall.
  if (touch) assert.match(plain(open), /Pool Tap Turn at the wall\b[^.]*\bSurface\b/)
  else assert.match(plain(open), /S T In the pool, S surfaces\. T only turns at the wall\./)
  // What a best gives elsewhere, between depths, pool swims and holds.
  assert.match(plain(html), /about half of that range[^.]*other depth disciplines/)
  assert.match(plain(html), /carries over between depth, pool and static/i)
  console.log(touch ? 'Touch' : 'Keys', plain(open).length, 'characters open,', plain(html).length, 'in all')
}
console.log('PASS · How to play')
