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
  25: [['Harbour Village · Bonaire reef video', 'https://www.youtube.com/watch?v=a_n_RCR3NZU']],
  26: [['Radazul · club weather station', 'https://clubmradazul.org/meteorologia/']],
  34: [['Florida Keys · regional coral camera', 'https://www.floridastateparks.org/learn/coral-cam']],
  39: [['Casino Dive Park · surface camera', 'https://www.catalinadiverssupply.com/casino-dive-park-webcam']],
  41: [['Nearby Keauhou Bay · shore camera', 'https://www.fair-wind.com/kona-hawaii-web-cam/']],
}
const local = [
  ['Scripps Pier · surface camera', 'https://scripps.ucsd.edu/piercam'],
  ['Nearshore buoy · NOAA / CDIP 201', 'https://www.ndbc.noaa.gov/station_page.php?station=46254'],
  ['La Jolla Morning Report · Instagram', 'https://www.instagram.com/lajollamorningreport/'],
  ['DiveViz · Southern California', 'https://diveviz.com/pages/daily-dive-report'],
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
  water: ['(?:water(?: temp(?:erature)?)?|sea temp(?:erature)?|sst)', degrees],
}
export const limits = { vis: [1, 80], height: [0, 12], water: [-2, 42] }
const decimal = (v) => Number(v.replace(',', '.'))
export function parseReport(text, site) {
  const values = {}
  text = String(text).slice(0, 800)
  for (const [name, [label, unit]] of Object.entries(patterns)) {
    if (name === 'height' && !oceanSite(site)) continue
    const after = new RegExp('\\b' + label + '\\b' + join + amount + '\\s*' + unit, 'i')
    const before = new RegExp('(?:^|[^0-9.\\-])' + amount + '\\s*' + unit + join + label + '\\b', 'i')
    const m = after.exec(text) || before.exec(text)
    if (!m) continue
    let n = (decimal(m[1]) + decimal(m[2] || m[1])) / 2
    if (name === 'water') n = /f/i.test(m[3]) ? ((n - 32) * 5) / 9 : n
    else if (!/^m/i.test(m[3])) n *= 0.3048
    const [lo, hi] = limits[name]
    if (n >= lo && n <= hi) values[name] = Math.round(n * 10) / 10
  }
  return values
}
