import { studies } from '../field-study.ts'
import { sites } from '../world.ts'
import { roster, profileOf, deepPools, fieldNote, localResults, lineLimit } from '../archive.ts'
import { records } from '../records.ts'
import { resultId } from '../progression.ts'
import { brands } from '../brands.ts'
import { brandDetails } from '../research.ts'
import { tileIndex } from '../destinations.ts'
import { asset } from '../media.ts'
import { gear } from '../equipment.ts'
import { events } from '../engine.ts'
import { watchlist } from '../pools.ts'

function photo(id) {
  // The picture travels with the page, enlarged to fill the card.
  if (id === 71) return [1, 1.2, 40, 0, asset('assets/es-vedra.webp')]
  if (id === 70) return [10, 1, 56, 100]
  if (id === 31) return [9, 1, 68, 50]
  const n = id < 4 || id >= 66 ? 2 : 3
  const i = id >= 66 ? id - 66 : tileIndex(id) % (n * n)
  return [
    id < 4 ? 0 : 1 + Math.floor(tileIndex(id) / 9),
    n,
    ((i % n) * 100) / (n - 1),
    (Math.floor(i / n) * 100) / (n - 1),
  ]
}
const archiveMark = (r) => [
  r.disc + ' ' + r.mark,
  [r.org, r.name, r.place, r.date, r.pending ? 'Provisional' : ''].filter(Boolean).join(' · '),
  r.source,
]
const venues = [...deepPools, ...sites.filter((s) => !s.pool && !s.indoor)].map((s) => {
  const [heading, text, link] = fieldNote(s)
  const type = s.indoor ? 'Deep pool' : s.fresh ? 'Fresh water' : 'Sea water'
  return {
    name: s.name,
    venue: s.id,
    place: s.place,
    photo: photo(s.id),
    feature: s.launch,
    aliases: s.aliases,
    tag: type,
    details: (s.indoor ? s.max + ' m pool   ·   ' : '') + lineLimit(s) + ' m game line',
    stories: [
      ['', s.note, s.source],
      [heading, text, link],
      ...(studies[s.id] || []),
    ],
    more: localResults(s).map(archiveMark),
  }
})
export const data = {
  'Deep pools': deepPools.map((s) => venues.find((v) => v.name === s.name)),
  'All sites': venues,
  Athletes: roster
    .map((p) => ({
      name: p.name,
      portrait: p.portrait,
      place: p.country,
      details: p.disc,
      aliases: p.alias,
      stories: [
        ...(p.memorial ? [['In memoriam · ' + p.memorial.years, p.memorial.note, p.memorial.source]] : []),
        [p.illustratedStory ? 'Story and photo' : '', ...p.story],
        ['Featured result', p.note, p.source],
        ...(p.photoProfile ? [[p.photoProfile.category, p.photoProfile.publisher, p.photoProfile.url]] : []),
      ],
      more: p.marks.map(archiveMark),
    }))
    .sort((a, b) => a.name.localeCompare(b.name)),
  Brands: brands.map((b) => ({
    name: b.name,
    place: b.categories.join(' · '),
    stories: [
      ['', b.note, b.source],
      ['', ...brandDetails[b.name]],
    ],
    more: gear.filter(g => g.brand === b.name).map(g => [
      g.name,
      g.slot + ' · ' + g.price.toLocaleString('en-US') + ' credits · ' +
        (g.listing.estimated ? 'Comparable ' : '') + g.listing.currency + ' ' + g.listing.amount +
        (g.listing.note ? ' · ' + g.listing.note : ''),
      g.listing.source,
    ]),
  })),
  Records: [...records]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((r) => ({
      name: r.name,
      result: resultId(r),
      portrait: profileOf(r.name).portrait,
      place: r.country + ' · ' + r.place,
      details: r.disc + '   ' + r.mark,
      feature: r.pending ? 'Provisional' : null,
      tag: r.history ? 'Historical' : 'Leading',
      stories: [
        [
          '',
          r.date +
            ' · ' +
            r.org +
            ' · ' +
            (r.sex === 'F' ? 'Women' : 'Men') +
            ' · ' +
            (r.history ? 'Historical' : 'Leading'),
          r.source,
        ],
      ],
    })),
  Disciplines: Object.entries(events).map(([code, e]) => ({
    name: e.name,
    place: e.show ? 'Exhibition' : e.pool ? 'Competition pool' : 'Depth',
    details: code,
    stories: [['', e.desc]],
  })),
  Proposed: watchlist.map(([name, place, details, body, link]) => ({
    name,
    place,
    details,
    stories: [['', body, link]],
  })),
}
export function mountGuide(db, recordNotes, images = {}, imageRoot = '..') {
  const $ = (id) => document.getElementById(id),
    search = $('q') as HTMLInputElement,
    view = $('guide'),
    tags = $('types'),
    game = document.querySelector<HTMLAnchorElement>('a.play')?.href
  const esc = (x) =>
    String(x ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  const norm = (x) =>
    String(x)
      .normalize('NFD')
      .replace(/[\u0300-\u036f’'ʻ]/g, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
  const tabNotes = {
    'Deep pools':
      'Sorted by published pool depth. Line limits are game values. The 50 m race pool is fictional and appears only in the simulator.',
    'All sites':
      db['All sites'].length + ' dive sites. Conditions, access and line lengths are simulated. Use the original sources to research the real venues.',
    Athletes:
      'Featured results and selected career or competition notes. INT indicates an independent entry. Some federation sources open as PDF or ZIP files.',
    Brands:
      'Game credits are based on a December 2026 snapshot of retail listings and historical prices. Estimates link to comparable products. Mentions do not imply sponsorship.',
    Records: recordNotes,
    Disciplines: 'In-game events and exhibitions. The mechanics use simplified competition rules.',
    Proposed: 'Planned projects with unconfirmed opening dates. These are outside the playable set.',
  }
  let tab = 'Deep pools'
  function story(row) {
    const [title, note, url] = row
    return (
      '<p>' +
      (title ? '<strong>' + esc(title) + '</strong>' : '') +
      esc(note) +
      (url ? ' <a target="_blank" rel="noreferrer" href="' + esc(url) + '">Source</a>' : '') +
      '</p>'
    )
  }
  function card(a) {
    const [id, n, x, y, file] = a.photo || []
    const p = a.portrait
    const portrait = p
      ? '<span class="guideFace"><img alt="" loading="lazy" decoding="async" src="' +
        (images[p.file] || esc(imageRoot + '/assets/' + p.file)) + '" style="' + esc(p.frame) + '"></span>'
      : ''
    const credit = p
      ? '<small class="photoBy">Photo · <a target="_blank" rel="noreferrer" href="' +
        esc(p.source) + '">' + esc(p.author) + '</a> · <a target="_blank" rel="noreferrer" href="' +
        esc(p.terms) + '">' + esc(p.license) + '</a> · Cropped for display</small>'
      : ''
    return (
      '<article>' +
      (n
        ? '<div class="image img' +
          id +
          '" style="background-position:' +
          x +
          '% ' +
          y +
          '%;background-size:' +
          n * 101 +
          '% ' +
          n * 101 +
          '%' + (file ? ';background-image:url(' + file + ')' : '') + '"></div>'
        : '') +
      '<section>' + portrait + '<small>' +
      esc(a.place) +
      '</small><h2>' +
      esc(a.name) +
      '</h2>' +
      (a.feature ? '<b>' + esc(a.feature) + '</b>' : '') +
      (a.details ? '<div class="value">' + esc(a.details) + '</div>' : '') +
      a.stories.map(story).join('') +
      credit +
      (tab === 'Brands' && game
        ? '<a class="surface" href="' + esc(game + '#shop?' + new URLSearchParams({ brand: a.name })) + '">View in shop →</a>'
        : '') +
      (a.result && game
        ? '<a class="surface" href="' + esc(game + '#progress/' + a.result) + '">View in Records →</a>'
        : '') +
      (a.more?.length
        ? '<details><summary>' +
          (tab === 'Brands' ? 'Game gear' : 'Related marks') +
          ' · ' +
          a.more.length +
          '</summary>' +
          a.more.map(story).join('') +
          '</details>'
        : '') +
      (Number.isInteger(a.venue) && game
        ? '<a class="surface" href="' +
          esc(game) +
          '?v=5.6#surface-' +
          a.venue +
          '" aria-label="Start at the surface at ' +
          esc(a.name) +
          '">Start at the surface <span aria-hidden="true">→</span></a>'
        : '') +
      '</section></article>'
    )
  }
  function render() {
    const words = norm(search.value).split(' ')
    const rows = db[tab].filter((o) => {
      const s = norm(
        [
          o.name,
          o.aliases,
          o.place,
          o.details,
          o.feature,
          o.tag,
          ...[...o.stories, ...(o.more || [])].map((x) => x.slice(0, 2).join(' ')),
        ].join(' '),
      )
      return words.every((w) => s.includes(w))
    })
    $('count').textContent = rows.length + ' of ' + db[tab].length
    view.innerHTML = rows.map(card).join('') || '<p>No matches in this section.</p>'
  }
  function choose(t) {
    tab = t
    const desc = tabNotes[t]
    $('info').textContent = desc
    search.value = ''
    search.placeholder = 'Search ' + t.toLowerCase()
    tags
      .querySelectorAll('button')
      .forEach((btn) => btn.setAttribute('aria-pressed', String(btn.textContent === tab)))
    render()
  }
  for (const key of Object.keys(db)) {
    const b = document.createElement('button')
    b.textContent = key
    b.addEventListener('click', () => choose(key))
    tags.appendChild(b)
  }
  search.addEventListener('input', render)
  $('print').onclick = () => window.print()
  choose(tab)
}
