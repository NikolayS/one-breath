// Provider pages open at the source, never through an extracted video stream.
// They may require a login or shut down seasonally. Keep sources regional.
import { isLocal, oceanSite } from './conditions.js'
const gulf = [['Dahab lagoon · Harry Nass camera', 'https://www.harry-nass.com/en/webcam-dahab/']]
const sources = {
  1: gulf,
  9: gulf,
  3: [
    [
      'West Bay · Roatán beach camera',
      'https://www.earthcam.com/world/honduras/roatanbayislands/?cam=roatanbayislands',
    ],
  ],
  19: [['Riva del Garda · lake cameras', 'https://www.gardatrentino.it/en/discover/webcam/riva-del-garda']],
  25: [['Harbour Village · reef streams and replays', 'https://www.youtube.com/@Harbourvillagebonaire/streams']],
  26: [['Radazul · club weather station', 'https://clubmradazul.org/meteorologia/']],
  34: [['Key Largo · harbor and shore cameras', 'https://visitfloridakeys.com/discover-the-keys/see-the-keys/webcams/key-largo']],
  39: [['Casino Dive Park · surface camera', 'https://www.catalinadiverssupply.com/casino-dive-park-webcam']],
  41: [['Nearby Keauhou Bay · shore camera', 'https://www.fair-wind.com/kona-hawaii-web-cam/']],
}
const local = [
  ['Just Get Wet · San Diego dive reports', 'https://justgetwet.com/blogs/dive-reports-and-conditions'],
  ['Nearshore buoy · NOAA / CDIP 201', 'https://www.ndbc.noaa.gov/station_page.php?station=46254'],
  ['Scripps · surface and surf views', 'https://scripps.ucsd.edu/piercam'],
  ['La Jolla Morning Report · Instagram', 'https://www.instagram.com/lajollamorningreport/'],
]
export function communityLinks(site) {
  const place = isLocal(site.id) ? 'La Jolla' : site.id === 1 || site.id === 9 ? 'Dahab' : site.name
  return [
    ...(isLocal(site.id) ? local : sources[site.id] || []),
    [
      'Search public dive reports · Reddit',
      'https://www.reddit.com/search/?sort=new&q=' +
        encodeURIComponent('"' + place + '" (diving OR visibility OR viz)'),
    ],
  ]
}

// Parse a small, reviewable subset of public observations. Require labels
// and units so a date, a depth or the air temperature cannot become viz.
const amount = String.raw`(\d{1,3}(?:[.,]\d{1,2})?)(?:\s*(?:-|–|—|to)\s*(\d{1,3}(?:[.,]\d{1,2})?))?`
const lengthUnit = String.raw`(ft\b|feet\b|foot\b|['’′]|m\b|met(?:ers?|res?)\b)`
const degrees = String.raw`(?:°\s*|degrees?\s*)?([cf])\b`
const join = String.raw`\s*(?:(?:of|was|is|about|around|at|roughly|approx\.?)\s+){0,2}[:=~]?\s*`
const patterns = {
  vis: ['(?:vi[sz](?:ibility)?|water clarity)', lengthUnit],
  height: ['(?:swell|surf|wave(?:s| height)?)', lengthUnit],
  water: ['(?:water(?: temp(?:erature)?)?|(?:sea|surface) temp(?:erature)?|sst)', degrees],
}
export const limits = { vis: [1, 80], height: [0, 12], water: [-2, 42] }
const decimal = (v) => Number(v.replace(',', '.'))
export function parseReport(text, site) {
  text = String(text).slice(0, 800)
  // Public reports often omit commas. Match both orders and give each
  // measurement to one label, so “3 ft swell 15 ft viz” has two readings.
  const readings = []
  for (const [i, [name, [label, unit]]] of Object.entries(patterns).entries()) {
    const tag = '\\b' + label + '\\b'
    const quantity = amount + '\\s*' + unit
    for (const first of [true, false]) {
      const pattern = first ? tag + join + quantity : '(?:^|[^0-9.\\-])' + quantity + join + tag
      for (const m of text.matchAll(new RegExp(pattern, 'gi'))) {
        const start = m.index + (!first && !/^\d/.test(m[0]) ? 1 : 0)
        let n = (decimal(m[1]) + decimal(m[2] || m[1])) / 2
        if (name === 'water') n = /f/i.test(m[3]) ? ((n - 32) * 5) / 9 : n
        else if (!/^m/i.test(m[3])) n *= 0.3048
        const [lo, hi] = limits[name]
        if (n >= lo && n <= hi)
          readings.push({
            name,
            start,
            end: m.index + m[0].length,
            bit: 1 << i,
            value: Math.round(n * 10) / 10,
            explicit: first && /[:=]/.test(m[0]) ? 1 : 0,
          })
      }
    }
  }
  // At most three fields, each once. Prefer explicit label separators,
  // then retain the first complete interpretation in reading order.
  readings.sort((a, b) => a.start - b.start || a.end - b.end)
  let best = [],
    score = 0
  function visit(at, mask, selected, rank) {
    if (rank > score) {
      best = selected
      score = rank
    }
    if (mask === 7) return
    for (const r of readings) {
      if (r.start < at || mask & r.bit) continue
      visit(r.end, mask | r.bit, [...selected, r], rank + 4 + r.explicit)
    }
  }
  visit(0, 0, [], 0)
  return Object.fromEntries(
    best.filter((r) => r.name !== 'height' || oceanSite(site)).map((r) => [r.name, r.value]),
  )
}
