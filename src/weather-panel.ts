import {
  active,
  applyConditions,
  fetchReadings,
  isLocal,
  oceanSite,
  outdoor,
  sceneSite,
  snapshot,
} from './conditions.ts'
import { communityLinks, limits, parseReport } from './reports.ts'
import { pierViz } from './field-study.ts'
import { icon } from './icons.ts'

const time = (stamp) => new Date(stamp).toISOString().slice(11, 16) + ' UTC'
const round = (v) => Number(v.toFixed(1))
const wind = (v) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(v / 45) % 8]
const captions = {
  air: 'Weather model',
  sea: 'Marine model',
  buoy: 'Scripps nearshore buoy',
  pier: 'Pier temperature',
  breeze: 'Pier wind',
  report: 'Your estimate',
}
function reading(r) {
  const data = []
  if (r.day != null) data.push(r.day ? 'Day' : 'Night')
  if (r.air != null) data.push('Air ' + round(r.air) + ' °C')
  if (r.cover != null) data.push(r.cover + '% cloud')
  if (r.wind != null) data.push(round(r.wind) + ' m/s' + (r.bearing != null ? ' ' + wind(r.bearing) : ''))
  if (r.water != null) data.push('Water ' + round(r.water) + ' °C')
  if (r.height != null)
    data.push(
      'Waves ' +
        round(r.height) +
        ' m' +
        (r.period != null ? ' / ' + round(r.period) + ' s' : '') +
        (r.from != null ? ' ' + wind(r.from) : ''),
    )
  if (r.vis != null) data.push('Visibility ' + round(r.vis) + ' m')
  return data.join(' · ')
}
export function weatherPanel({ site, show, link, esc, done, simulated = undefined }) {
  const local = isLocal(site.id),
    marine = oceanSite(site)
  if (!outdoor(site))
    return show(
      'conditions',
      esc(site.name),
      '<p>This pool uses fixed indoor lighting, temperature and visibility.</p>',
    )
  const heading =
    '<div class="wxTitle">' +
    icon('weather', 23) +
    '<div><b>' +
    esc(site.name) +
    '</b><small>' +
    esc(site.place) +
    '</small></div></div>'
  const cam = local
    ? '<section class="wxCamera"><h3>Scripps Pier</h3>' +
      link(pierViz, 'PierViz · underwater camera ↗') +
      '<p>The stream can go offline. If the picture is missing or frozen, use the ' +
      round(simulated ?? site.vis) + ' m simulation or a recent local report.</p>' +
      '<details><summary>Estimate visibility from the pilings</summary>' +
      '<p>Choose the farthest piling you can see in the current feed, then review and apply below. Visibility at the pier can differ from this site.</p>' +
      link('https://coollab.ucsd.edu/pierdistances/', 'Scripps piling diagram ↗') +
      '<div class="pierPicks">' +
      [
        [1.2, 'Near right'],
        [3.4, 'Back right'],
        [4.3, 'Back left'],
        [9, 'Far left'],
      ]
        .map(
          ([distance, name]) =>
            '<button type="button" data-distance="' +
            distance +
            '"><small>' +
            name +
            '</small><b>' +
            distance +
            ' m</b></button>',
        )
        .join('') +
      '</div></details><button type="button" id="wxDefaultVis" class="chip" hidden>Restore site visibility</button></section>'
    : ''
  const fields = Object.entries({
    vis: 'Visibility · m',
    water: 'Water · °C',
    ...(marine ? { height: 'Waves · m' } : {}),
  })
    .map(
      ([id, name]) =>
        '<label>' +
        name +
        '<input type="number" name="' +
        id +
        '" min="' +
        limits[id][0] +
        '" max="' +
        limits[id][1] +
        '" step="0.1" inputmode="decimal" placeholder="—"></label>',
    )
    .join('')
  show(
    'conditions',
    'Conditions',
    '<div class="wx" id="forecast">' +
      '<div class="wxData">' +
      heading +
      '<section class="wxReadout"><div id="wxValues"></div><div id="wxTable"></div>' +
      '<div class="wxActions"><button id="wxLoad" type="button" class="primary">Use current weather</button><button id="wxReset" type="button" class="chip">Reset</button></div>' +
      '<p id="wxStatus" role="status"></p><small id="wxCredit"></small></section>' +
      '<p>Applies to this site for this session. Readings expire after two hours. Each dive keeps the conditions it started with.</p>' +
      '<details class="wxSources"><summary>Sources and limits</summary><p>' +
      link('https://open-meteo.com/en/docs', 'Open-Meteo') +
      (marine
        ? ' and ' + link('https://open-meteo.com/en/docs/marine-weather-api', 'its marine model')
        : '') +
      ' · ' +
      link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0') +
      '. Regional estimates, scaled for gameplay. ' +
      (marine
        ? 'Marine data includes Copernicus Marine Service products. '
        : 'Local weather affects the sky. No ocean swell is applied here. ') +
      (local
        ? link('https://tidesandcurrents.noaa.gov/stationhome.html?id=9410230', 'NOAA 9410230') +
          ' pier observations replace modeled wind and temperature. ' +
          link(
            'https://erddap.cencoos.org/erddap/info/edu_ucsd_cdip_201/index.html',
            'Scripps CDIP 201 (CeNCOOS / NOAA)',
          ) +
          ' provides significant wave height, mean period and direction when available. Waves at the buoy can differ from your site. '
        : '') +
      'Only the game venue is sent. ' +
      (simulated == null ? 'Visibility uses the site default' : 'Visibility varies between simulated visits') +
      ' unless you enter an estimate. Weather affects daylight, surface texture and lighting. The game scales waves for the camera.</p></details>' +
      '<p class="wxWarning">For simulation only. Check real conditions separately.</p>' +
      '<button id="wxDone" type="button" class="secondary full">Done</button></div>' +
      '<div class="wxCommunity">' +
      cam +
      '<section><h3>Local sources</h3><div class="wxLinks">' +
      communityLinks(site)
        .map(([name, url]) => link(url, name + ' ↗'))
        .join('') +
      '</div><small>Check the date and location. ' +
      (local ? 'A new report may still be pending. ' : '') +
      'Some sources require sign-in.</small></section>' +
      '<form id="wxReport"><label for="wxPaste">Use a public report</label>' +
      '<p>Paste a recent observation or edit the numbers. Check the location and time. Ranges use their midpoint. Text stays on this device and is discarded when you close this panel.</p>' +
      '<textarea spellcheck="false" autocomplete="off" id="wxPaste" rows="2" maxlength="800" placeholder="e.g. Viz 10–15 ft, water 65°F' +
      (marine ? ', 2 ft swell' : '') +
      '"></textarea>' +
      '<div class="wxFields">' +
      fields +
      '</div>' +
      '<p role="status" id="wxCheck"></p><button type="submit" class="secondary full">Apply estimate</button></form></div></div>',
    true,
  )
  const root = document.getElementById('forecast')
  const get = (q) => root.querySelector(q)
  const load = get('#wxLoad'),
    status = get('#wxStatus'),
    form = get('#wxReport'),
    check = get('#wxCheck')
  const keys = Object.keys(limits).filter((k) => form.elements[k])
  function populate(values = {}) {
    for (const k of keys) form.elements[k].value = values[k] ?? ''
  }
  function redraw(message = '') {
    const data = active(site)
    if (local) get('#wxDefaultVis').hidden = data.report?.vis == null
    const snap = snapshot(site, data),
      s = sceneSite(site, snap)
    const meter = (label, n, src) =>
      '<div><small>' + label + '</small><strong>' + n + '</strong><small>' + src + '</small></div>'
    get('#wxValues').innerHTML =
      meter(
        'Water',
        round(s.temp) + '°C',
        data.report?.water != null
          ? 'Estimate'
          : data.pier?.water != null
            ? 'NOAA'
            : data.sea?.water != null
              ? 'Model'
              : 'Default',
      ) +
      meter('Visibility', round(snap?.vis ?? simulated ?? s.vis) + ' m', snap?.vis != null ? 'Estimate' : simulated != null ? 'Simulated' : 'Default') +
      (marine
        ? meter(
            'Waves',
            snap?.height != null ? round(snap.height) + ' m' : '—',
            data.report?.height != null
              ? 'Estimate'
              : data.buoy
                ? 'CDIP 201'
                : snap?.height != null
                  ? 'Model'
                  : 'Default',
          )
        : meter(
            'Sky',
            snap?.cover != null ? snap.cover + '%' : '—',
            snap?.cover != null ? 'Cloud' : 'Default',
          ))
    get('#wxTable').innerHTML = Object.entries(data)
      .map(
        ([k, v]) => '<div><small>' + captions[k] + ' · ' + time(v.stamp) + '</small>' + reading(v) + '</div>',
      )
      .join('')
    const connected = data.air || data.sea || data.pier || data.breeze || data.buoy
    get('#wxCredit').innerHTML = [
      (data.air || data.sea) &&
        link('https://open-meteo.com/', 'Open-Meteo') +
          ' · ' +
          link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'),
      (data.pier || data.breeze) &&
        link('https://tidesandcurrents.noaa.gov/stationhome.html?id=9410230', 'NOAA 9410230'),
      data.buoy &&
        link('https://erddap.cencoos.org/erddap/info/edu_ucsd_cdip_201/index.html', 'CDIP · CeNCOOS / NOAA'),
    ]
      .filter(Boolean)
      .join(' · ')
    load.textContent = connected ? 'Refresh weather' : 'Use current weather'
    get('#wxReset').hidden = !snap
    const waveFallback = local && connected && !data.buoy && data.report?.height == null
      ? ' No recent buoy reading. ' + (data.sea?.height != null ? 'Waves use the marine model.' : 'Waves use the site default.')
      : ''
    status.textContent = (
      message ||
      (connected
        ? 'Weather applied. Your estimates take priority.'
        : 'Load regional data from Open-Meteo' + (local ? ', NOAA and CeNCOOS' : '') + '.')) + waveFallback
  }
  load.onclick = async () => {
    load.disabled = true
    get('#wxReset').disabled = true
    status.textContent = 'Checking regional conditions…'
    const data = await fetchReadings(site)
    if (!root.isConnected) return
    load.disabled = false
    get('#wxReset').disabled = false
    if (!Object.keys(data).length) return redraw('No fresh readings. Your existing settings still apply.')
    const report = active(site).report
    applyConditions(site, report ? { ...data, report } : data)
    redraw(
      (data.air && (!marine || data.sea)
        ? 'Weather applied.'
        : 'Partial update. Missing values use site defaults.') +
        (report ? ' Your estimates take priority.' : ''),
    )
  }
  get('#wxReset').onclick = () => {
    applyConditions(site, null)
    populate()
    form.querySelector('textarea').value = ''
    check.textContent = ''
    redraw('Site defaults restored.')
  }
  get('#wxDone').onclick = done
  if (local) get('#wxDefaultVis').onclick = () => {
    const data = active(site)
    if (data.report) {
      const {vis, ...rest} = data.report
      if (rest.height != null || rest.water != null) data.report = rest
      else delete data.report
      applyConditions(site, data)
    }
    form.elements.vis.value = ''
    check.textContent = ''
    redraw('Site visibility restored.')
    get('#wxValues').scrollIntoView({ block: 'nearest' })
  }
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-distance]'))
    b.onclick = () => {
      form.elements.vis.value = b.dataset.distance
      check.textContent = 'Pier estimate selected. Review and apply below.'
      form.scrollIntoView({ block: 'nearest' })
      form.elements.vis.focus({ preventScroll: true })
    }
  get('#wxPaste').oninput = (e) => {
    const values = parseReport(e.target.value, site)
    populate(values)
    check.textContent = Object.keys(values).length
      ? 'Check the estimates before applying.'
      : 'Include a label and unit or enter a number below.'
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const data = active(site)
    const report = {}
    for (const k of keys) if (form.elements[k].value !== '') report[k] = form.elements[k].valueAsNumber
    if (!Object.keys(report).length && !data.report) {
      check.textContent = 'Choose an estimate or enter a value.'
      return
    }
    if (Object.keys(report).length) data.report = { ...report, stamp: Date.now() }
    else delete data.report
    applyConditions(site, data)
    check.textContent = ''
    get('#wxPaste').value = ''
    redraw(data.report ? 'Estimate applied. Blank fields use other available sources.' : 'Estimate cleared.')
    root.closest('dialog').scrollTop = 0
  }
  populate(active(site).report)
  redraw()
}
