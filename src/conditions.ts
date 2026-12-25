// Regional centres for model cells. Deliberately approximate, never dive coordinates.
// These requests carry a game venue only. No geolocation, personal data or report text.
export const regions = {
  0: [23.1, -75.0],
  1: [28.57, 34.54],
  2: [20.15, -87.57],
  3: [16.28, -86.6],
  5: [37.0, 22.12],
  6: [15.23, -61.37],
  7: [36.19, 29.63],
  8: [9.54, 123.78],
  9: [28.5, 34.53],
  10: [10.58, 124.33],
  11: [34.88, 33.66],
  12: [11.92, -86.03],
  13: [12.56, -81.72],
  14: [10.27, 124.03],
  19: [45.88, 10.85],
  20: [-38.77, 175.97],
  21: [11.96, 120.21],
  22: [43.69, 7.32],
  23: [34.64, 33.06],
  24: [27.9, 34.35],
  25: [12.16, -68.29],
  26: [28.39, -16.32],
  27: [36.05, 14.18],
  28: [-8.33, 115.65],
  29: [10.1, 99.8],
  30: [32.85, -117.28],
  31: [32.86, -117.26],
  32: [29.39, -82.48],
  33: [29.4, -82.48],
  34: [25.07, -80.3],
  35: [20.32, -87.39],
  36: [20.27, -87.52],
  37: [20.87, -87.04],
  38: [20.87, -87.05],
  39: [33.35, -118.33],
  40: [20.63, -156.5],
  41: [19.47, -155.93],
  42: [17.32, -87.53],
  43: [-8.8, 115.52],
  44: [9.94, 123.36],
  45: [27.73, 34.25],
  46: [7.13, 134.22],
  47: [23.44, -109.4],
  70: [32.85, -117.29],
  71: [38.88, 1.21],
}
export const isLocal = (id) => id === 30 || id === 31 || id === 70
export const outdoor = (s) => !!regions[s.id] && !s.pool && !s.indoor
export const oceanSite = (s) => outdoor(s) && !s.fresh
const hour = 3600000
const good = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
const fields = {
  air: [-65, 60],
  wind: [0, 90],
  bearing: [0, 360],
  cover: [0, 100],
  code: [0, 99],
  day: [0, 1],
  water: [-2, 42],
  height: [0, 30],
  period: [0.5, 40],
  from: [0, 360],
  vis: [1, 80],
}
type Measurements = Partial<Record<keyof typeof fields, number>>
type Readings = Partial<Record<'air' | 'sea' | 'buoy' | 'pier' | 'breeze' | 'report', Measurements & { stamp: number }>>
type RequestData = (url: string, init: RequestInit) => Promise<{ ok: boolean, json?: () => Promise<unknown> }>
function keep(values): Measurements {
  return Object.fromEntries(
    Object.entries(values).filter(([k, v]) => Object.hasOwn(fields, k) && good(v, fields[k][0], fields[k][1])),
  )
}
const waves = [
  ['height', 'sea_surface_wave_significant_height', 'm'],
  ['period', 'sea_surface_wave_mean_period', 's'],
  ['from', 'sea_surface_wave_from_direction', 'degrees'],
]
const buoyFields = ['time', ...waves.flatMap(([, field]) => [field, field + '_qc_agg'])]
export function endpoints(site): Record<string, string> {
  if (!outdoor(site)) return {}
  const [lat, lon] = regions[site.id]
  const query = '?latitude=' + lat + '&longitude=' + lon + '&current='
  const urls: Record<string, string> = {
    air:
      'https://api.open-meteo.com/v1/forecast' +
      query +
      'temperature_2m,wind_speed_10m,wind_direction_10m,cloud_cover,weather_code,is_day&wind_speed_unit=ms&timeformat=unixtime',
  }
  if (oceanSite(site))
    urls.sea =
      'https://marine-api.open-meteo.com/v1/marine' +
      query +
      'wave_height,wave_period,wave_direction,sea_surface_temperature&timeformat=unixtime'
  if (isLocal(site.id)) {
    // The relay can lag or return 404 for a short, empty time range.
    // Query a wider window but only accept fresh, quality-checked rows.
    urls.buoy =
      'https://erddap.cencoos.org/erddap/tabledap/edu_ucsd_cdip_201.json?' +
      buoyFields.join(',') +
      '&time%3E=now-8hours'
    for (const [name, product] of [
      ['pier', 'water_temperature'],
      ['breeze', 'wind'],
    ])
      urls[name] =
        'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=' +
        product +
        '&application=OneBreathSim&date=latest&station=9410230&time_zone=gmt&units=metric&format=json'
  }
  return urls
}
// A missing or stale reading leaves its field untouched. Never convert null to zero.
const current = (ts, now) => good(ts, now - 2 * hour, now + 5 * 60000)
export function decode(key, body, now = Date.now()) {
  let stamp, values
  if (key === 'buoy') {
    const table = body?.table
    if (
      !Array.isArray(table?.rows) ||
      !Array.isArray(table.columnNames) ||
      !buoyFields.every((field, i) => table.columnNames[i] === field) ||
      table.columnUnits?.[0] !== 'UTC'
    )
      return
    // Current meter and wave samples interleave. Only pass through a coherent
    // observation, including its period and direction, with three passing flags.
    let latest
    for (const row of table.rows) {
      if (!Array.isArray(row) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(row[0])) continue
      stamp = Date.parse(row[0])
      if (!current(stamp, now) || stamp <= latest?.stamp) continue
      if (
        !waves.every(
          ([k, , unit], i) =>
            row[i * 2 + 2] === 1 &&
            table.columnUnits[i * 2 + 1] === unit &&
            good(row[i * 2 + 1], fields[k][0], fields[k][1]),
        )
      )
        continue
      latest = { stamp, height: row[1], period: row[3], from: row[5] }
    }
    return latest
  }
  if (key === 'pier' || key === 'breeze') {
    const row = body?.data?.[0]
    if (body?.metadata?.id !== '9410230' || !row || !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(row.t)) return
    stamp = Date.parse(row.t.replace(' ', 'T') + ':00Z')
    const reading = (x) => (typeof x === 'string' && x.trim() !== '' ? Number(x) : undefined)
    values = key === 'pier' ? { water: reading(row.v) } : { wind: reading(row.s), bearing: reading(row.d) }
    if (
      String(row.f || '')
        .split(',')
        .some((f) => f === '1')
    )
      return
  } else {
    const r = body?.current
    if (!r || !Number.isFinite(r.time) || body.utc_offset_seconds !== 0) return
    stamp = r.time * 1000
    values =
      key === 'air'
        ? {
            air: r.temperature_2m,
            wind: r.wind_speed_10m,
            bearing: r.wind_direction_10m,
            cover: r.cloud_cover,
            code: r.weather_code,
            day: r.is_day,
          }
        : {
            height: r.wave_height,
            period: r.wave_period,
            from: r.wave_direction,
            water: r.sea_surface_temperature,
          }
  }
  const valid = keep(values)
  if (current(stamp, now) && Object.keys(valid).length) return { stamp, ...valid }
}
const cache = new Map<number, { at: number, result: Readings }>()
export async function fetchReadings(site, request: RequestData = fetch, now = Date.now()) {
  const cached = cache.get(site.id)
  if (
    cached &&
    good(now - cached.at, 0, 15 * 60000) &&
    Object.values(cached.result).every((v) => current(v.stamp, now))
  )
    return cached.result
  const sources = Object.entries(endpoints(site))
  const results = await Promise.all(
    sources.map(async ([key, url]) => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 8000)
      try {
        const r = await request(url, {
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        })
        if (r.ok && r.json) {
          const data = decode(key, await r.json(), now)
          if (data) return [key, data]
        }
      } catch {
        /* The game works with any subset of the sources. */
      } finally {
        clearTimeout(timer)
      }
    }),
  )
  const result: Readings = Object.fromEntries(results.filter(Boolean))
  if (sources.length && sources.length === Object.keys(result).length) cache.set(site.id, { result, at: now })
  return result
}
// Session state is separate from the permanent profile. Logs keep only the
// compact, numeric scene snapshot needed to reproduce an attempt offline.
const sessions = new Map<number, Readings>()
export function active(site, now = Date.now()) {
  const source = sessions.get(site.id) || {}
  const data: Readings = {}
  for (const key of ['air', 'sea', 'buoy', 'pier', 'breeze', 'report']) {
    if (current(source[key]?.stamp, now)) data[key] = source[key]
  }
  return data
}
export function applyConditions(site, inputs) {
  if (!outdoor(site)) return
  if (!inputs) return sessions.delete(site.id)
  sessions.set(site.id, inputs)
}
export function snapshot(site, data = active(site)) {
  const { air, sea, buoy, pier, breeze, report } = data
  const v = keep({ ...air, ...sea, ...buoy, ...pier, ...breeze, ...report })
  if (!oceanSite(site)) {
    for (const k of ['height', 'period', 'from']) delete v[k]
  }
  if (!Object.keys(v).length) return
  const stamp = Math.max(...Object.values(data).map((d) => d.stamp))
  return { ...v, stamp, manual: !!report, observed: !!(pier || breeze || buoy), model: !!(air || sea) }
}
export function sceneSite(site, sample) {
  if (!outdoor(site) || !sample) return site
  const sky = keep(sample)
  return {
    ...site,
    temp: sky.water ?? site.temp,
    vis: sky.vis ?? site.vis,
    weather: {
      ...sky,
      stamp: sample.stamp,
      manual: !!sample.manual,
      observed: !!sample.observed,
      model: !!sample.model,
    },
  }
}
