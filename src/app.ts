import { siteName, homepage } from './address.ts'
import { graphicsDetails, lightGraphics } from './graphics.ts'
import { InstrumentDive } from './instrument-dive.ts'
import { lungSize, litres, urgeLabel } from './breath.ts'
import { payShare, settleTraining, fitness } from './training.ts'
import { bindProfile, profileChart, reserveBreakdown } from './dive-profile.ts'
import { afterDive, keepRecovery, moreTired, recoveryAt, reserveNeeded, restAdvice, restUntil } from './recovery.ts'
import { trainingLink, targetNote, trainingGoal, trainingBoard, trainingResult, onward, nextDive, nextLine } from './training-view.ts'
import { stock, tuning, fitKeys, kitLabel, pitchLabel, returnBlade } from './balance.ts'
import { fitFields, forceLabel, balanceReport } from './balance-panel.ts'
import { SurfacePlan, planEditor, rigLabel, depthChoices, returnFins, buoyControls, goalLine, riskLine } from './at-buoy.ts'
import { addPlayStyle } from './play-style.ts'
import { howToPlay, quickHelp } from './how-to-play.ts'
import { lesson, learning, learned } from './first-dive.ts'
import { scoreLines } from './scoring.ts'
import { AscentAdvice } from './ascent-advice.ts'
import { SurfaceSwim } from './drift.ts'
import { reefGuide } from './reef-guide.ts'
import { breathe } from './mist.ts'
import { prepareDiver, beatPhase, breathingRate, stateLabel, focusLabel, showExposure } from './vitals.ts'
import { DeviceCheck } from './device-check.ts'
import { watchPlay, watchRest } from './play-focus.ts'
import { SwimInput, bindTaps, strayLift } from './swim-input.ts'
import { EvenClock, tick } from './even-clock.ts'
import { AudioSea, soundChannels } from './sound.ts'
import { AudioPlayback } from './audio-playback.ts'
import { outdoor, sceneSite, snapshot } from './conditions.ts'
import { nextVisit } from './visit.ts'
import { waterDay } from './water-day.ts'
import { weatherPanel } from './weather-panel.ts'
import {depthPanel, drawMap} from './bathymetry.ts'
import { communities } from './communities.ts'
import { chargedHint, chargeLine, equalizeHint } from './equalize-hint.ts'
import { deck, straySignal } from './dive-deck.ts'
import { Rescue } from './rescue.ts'
import { Unfinished, abandonedLog, underWay } from './abandoned.ts'
import { withGoal, GameHistory, address, route, athleteSlug, panelAddress, recordAddress, setupAddress, shopAddress } from './routes.ts'
import { readRings, writeRings, ringRoom, ringSite } from './rings.ts'
import { bindCamera, photoButton, broadcastButton, broadcastDisplay } from './camera.ts'
import { advanceRest, afterword, signals, waterline } from './surface.ts'
import { layerName } from './layers.ts'
import { ambientDusk, torchPlan } from './head-torch.ts'
import { lobsterSeason, nightNote, nightSites } from './night-plan.ts'
import { night, nightAward, nightCard } from './night-dives.ts'
import { competitionPace } from './competition-times.ts'
import { block, raceCard, raceLengths, raceLimit } from './speed-apnea.ts'
import { strokeControl } from './glide.ts'
import { easier, pullReadout } from './pull-timing.ts'
import { legTimes, legStart, previousDive, paceAt, splitCard, splitClock, splitTime, lengthLabel } from './pace.ts'
import { diveMoment, repeatNote, startTold, tiredStart } from './debrief.ts'
import { call, titleOf } from './warnings.ts'
import { fieldNote, silhouette, dailySubject, dailyBonus, sightingBonus } from './encounters.ts'
import { cups, medals, pots, standings, cupReward } from './cups.ts'
import { key, restoreProfile, readSave, damagedKey, keepCopy } from './profile.ts'
import { readBackup, writeBackup, maxBackup } from './backup.ts'
import { readPhoto } from './photos.ts'
import { hasProgress, joinBackup, recoveryLive, recoveryPage } from './bring.ts'
import { planRestore, applyRestore, markAfterFailure } from './restore.ts'
import { SharedSave } from './tabs.ts'
import { asset } from './media.ts'
import { icon, hydrate } from './icons.ts'
import { turnAge, events, fittedEvent, distanceText, clock, raceClock, range, pretty, clamp, smooth, Dive, rulesFor, mouthfillTarget, snorkelLead } from './engine.ts'
import { sites, tour, guide, links, wisdom } from './world.ts'
import { shortcuts, matchesSite, searchKey, tileIndex, previewTarget } from './destinations.ts'
import { slots, gear, bonus, gain, needs, loadout, fresh, buy, extendKit, noteSpent, applies, studioTiles, extraTiles, studioKit } from './equipment.ts'
import { lensStyle, sphera } from './eyewear.ts'
import { spheraTile } from './assets/sphera-tile.ts'
import { brands, brandNotes } from './brands.ts'
import { atlas, likeness } from './atlas.ts'
import { portraits } from './portraits.ts'
import { profileOf, roster, poolAward, lineLimit, recordHolders } from './archive.ts'
import { brandDetails } from './research.ts'
import { athleteNotes } from './athletes.ts'
import { records, recordNotes } from './records.ts'
import { lookupResult, resultId, resultPanel, progression } from './progression.ts'
const $ = (q) => document.querySelector(q),
  menu = $('#menu'),
  home = $('#home'),
  page = $('#page'),
  photo = $('#photo'),
  sheet = $('#sheet'),
  game = $('#game')
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const link = (src, title = 'Source') =>
  '<a href="' + esc(asset(src)) + '" target="_blank" rel="noopener noreferrer">' + esc(title) + '</a>'
const homeLink = '<small style="text-align:center">' + link(homepage, siteName) + '</small>'
const btn = (doWhat, txt, cls = '', x = '') =>
  '<button class="' + cls + '" data-do="' + doWhat + '" ' + x + '>' + txt + '</button>'
const select = (id, list, sel, label) =>
  '<select aria-label="' +
  label +
  '" id="' +
  id +
  '">' +
  list
    .map((x) => {
      const [v, t] = Array.isArray(x) ? x : [x, x]
      return '<option value="' + esc(v) + '" ' + (v == sel ? 'selected' : '') + '>' + esc(t) + '</option>'
    })
    .join('') +
  '</select>'
const n = (x) => Number(x).toLocaleString('en-US')
const coins = (x) => icon('credits', 20) + ' ' + n(x)
const label = (t) => '<div class="label">' + t + '</div>'
const state = fresh()
// A damaged save that couldn't be copied. While it is still the stored one,
// nothing may replace it until the player saves the file or discards it.
let damagedSave = false,
  heldSave = ''
let opened: string | null = null
try {
  const text = localStorage.getItem(key)
  const found = readSave(text)
  // Copy it first. The next save replaces the original.
  if (found.damaged) {
    damagedSave = true
    if (!keepCopy(localStorage, text)) heldSave = text
  }
  opened = text
  restoreProfile(state, found.saved)
} catch {}
extendKit(state)
state.system = rulesFor(state.system).name
state.race ??= 'Club pace'
let screen = 'home',
  modal = '',
  toastTimer,
  dive: Dive,
  scene: import('./scene.ts').DiveScene,
  held = false,
  paused = false,
  inplay = false,
  shopSlot = 0,
  guideTab = 'Play',
  listing = 'Records',
  tab = 'Recent',
  siteCard = -1
const saved = new SharedSave(state, opened, () => localStorage)
const unfinished = new Unfinished(() => sessionStorage), left = unfinished.take()
if (left) state.logs.unshift(left)
// Leave old saves and direct links alone. Defer the first write until the
// player chooses a path, so refreshing an untouched welcome still works.
let welcoming = opened == null && !left && !location.hash
let guidedRun = false
// Keep the display preference independent of a player's progress and links.
const viewKey = 'onebreath.fullControls'
const instrumentsKey = 'onebreath.diveDisplay'
let fullControls = false
let chosenDisplay: 'simple' | 'expert' | null = null
try { fullControls = localStorage.getItem(viewKey) === '1' } catch {}
try {
  const choice = localStorage.getItem(instrumentsKey)
  if (choice === 'simple' || choice === 'expert') chosenDisplay = choice
} catch {}
// Honour the old Full controls preference until a player makes a separate
// choice for the dive. Never change a save, a dive plan or a shared URL.
const expertDisplay = () => chosenDisplay === null ? fullControls && !guidedRun : chosenDisplay === 'expert'
function renderDisplay() {
  const hud = $('#hud')
  if (!hud) return
  const expert = expertDisplay()
  hud.classList.toggle('expert', expert)
  const toggle = $('#displayToggle')
  if (toggle) {
    toggle.setAttribute('aria-pressed', String(expert))
    toggle.title = 'Switch to ' + (expert ? 'Simple' : 'Expert') + ' dive display (I)'
  }
}
function chooseDisplay(expert: boolean) {
  chosenDisplay = expert ? 'expert' : 'simple'
  try { localStorage.setItem(instrumentsKey, chosenDisplay) } catch {}
  renderDisplay()
}
function displayPicker() {
  return '<div class="displayPicker"><label class="spread">Dive display' +
    select('diveDisplay', [['simple','Simple'],['expert','Expert']], expertDisplay() ? 'expert' : 'simple', 'Dive display') +
    '</label><small>Expert adds buoyancy, temperature, pressure, speed and effort. ' +
    (touchHints.matches ? 'Tap the heart' : 'Click the heart or press I') + ' to switch during a dive.</small></div>'
}
function bindDisplayPicker() {
  $('#diveDisplay').onchange = e => chooseDisplay(e.target.value === 'expert')
}
function displayControls(full: boolean) {
  fullControls = full
  document.documentElement.classList.toggle('simpleView', !full)
}
displayControls(fullControls)
let chart: InstrumentDive | null = null
function welcome(active: boolean) {
  welcoming = active
  document.documentElement.classList.toggle('firstVisit', active)
}
function beginLesson(instruments = false) {
  welcome(false)
  Object.assign(state, { site: 0, target: 10, code: 'CWTB', mode: 'Training', tour: -1, lighting: 'Daylight', system: 'AIDA' })
  return start(false, false, true, instruments)
}
const savingPaused = () => {
  try {
    return !!heldSave && localStorage.getItem(key) === heldSave
  } catch {
    return false
  }
}
const tellReturned = () => {
  const names = saved.returned.splice(0).map(id => gear.find(g => g.id === id).name)
  if (names.length) notify(names.join(', ') + ' returned. Another tab had already spent the credits.')
}
const save = () => {
  if (savingPaused()) {
    $('#balance').textContent = n(state.credits)
    return notify('Saving is paused to protect a damaged save. Open Settings.')
  }
  if (!saved.write(state, inplay || reviewing || sheet.open))
    notify('Browser storage unavailable. This session is temporary.')
  $('#balance').textContent = n(state.credits)
  tellReturned()
}
// Another tab saved. Show it without writing, or the tabs would wake each
// other. Only what it wrote over goes back in, once.
function syncTabs() {
  const busy = inplay || reviewing || sheet.open
  if (!saved.read(state, busy)) return
  if (saved.behind && !savingPaused()) save()
  $('#balance').textContent = n(state.credits)
  tellReturned()
  if (busy) return
  const keep = page.scrollTop
  if (screen === 'home') menuView(false)
  if (screen === 'log') logbook(tab)
  if (screen === 'shop') shop(shopSlot, shopQuery, shopFilter, shopBrand)
  page.scrollTop = keep
}
function notify(msg) {
  $('#toast').textContent = msg
  $('#toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 3200)
}
const closer = btn('close', icon('close'), 'icon close', 'aria-label="Close"')
type PageAddress = [string, (string | number)?]
let linking = true, currentPage: PageAddress = null
const linksHistory = new GameHistory(window)
const athletesByName = new Map(roster.map(r=>[athleteSlug(r.name),r.idx]))
let filtered=''
function share(page, option?, replace = false) {
  const hash = replace && page==='records' && filtered?filtered:address(page,option)
  setAddress(hash,replace)
}
function setAddress(hash, replace = false) {
  if (!linking) linksHistory.write(hash, replace)
}
function returnToPage([page, section]: PageAddress = currentPage) {
  if (linking) return
  const target = (page === 'records' || page === 'shop') && filtered ? filtered : address(page, section)
  linksHistory.dismiss(target)
}
const copyAction = () => btn('copyAddress',icon('link',18)+'Copy link','chip directLink')
async function copyAddress(){
  if (modal === 'setup') setAddress(setupAddress(config), true)
  const url = linksHistory.url
  const b=(sheet.open ? sheet : page).querySelector('.directLink')
  if(!b)return
  try {
    await navigator.clipboard.writeText(url)
    if(!b.isConnected)return
    b.textContent='Link copied'
    setTimeout(()=>{if(b.isConnected)b.innerHTML=icon('link',18)+'Copy link'},1800)
  } catch {
    let field=b.parentNode.querySelector('.manualLink')
    if(!field){
      field=document.createElement('input')
      field.className='manualLink'
      field.readOnly=true
      field.setAttribute('aria-label','Select and copy this link')
      b.after(field)
    }
    field.value=url
    field.focus()
    field.select()
  }
}
function show(type, title, body, wide = false, lock = false) {
  if (['sites','settings','help'].includes(type)) share(type)
  modal = type
  sheet.className = type === 'results' ? 'diveResult' : wide ? 'wide' : ''
  sheet.innerHTML =
    '<div class="modal"><div class="spread"><h2' + (type === 'results' ? ' tabindex="-1" autofocus' : '') + '>' +
    title +
    '</h2>' +
    (lock ? '' : closer) +
    '</div>' +
    body +
    '</div>'
  if (!sheet.open) sheet.showModal()
  sheet.scrollTop = 0
}
let studioView, recoveryTimer
function close() {
  clearInterval(recoveryTimer)
  studioView?.destroy()
  studioView = null
  const fromPlan = modal === 'surfacePlan'
  modal = ''
  sheet.close()
  // Native dialog focus restoration returns to the opener. Holding Space
  // after dismissing a plan should start the dive, not reopen the sheet.
  if (fromPlan) $('#thrust')?.focus({ preventScroll: true })
}
function pageOf(id, body, section) {
  filtered=''
  currentPage = [id,section]
  share(id,section)
  screen = id
  page.hidden = id === 'home'
  home.hidden = !page.hidden
  document.body.classList.toggle('inner', !page.hidden)
  page.innerHTML = '<div class="wrap">' + body + '</div>'
  page.scrollTop = 0
  document.querySelectorAll<HTMLButtonElement>('nav button').forEach((b) => b.classList.toggle('active', b.dataset.do === id))
}
const safety =
  '<p class="sub">Breathe normally while playing. The meters and time scale are fictional. Never practice breath-holding in water alone. ' +
  link(links.find(([name]) => name.startsWith('DAN '))[1], 'DAN safety') +
  '</p>'
function warmCoast(s) {
  if (menu.hidden || screen !== 'home' || state.site !== s.id) return
  // Begin the matching waterline request while the player studies the site.
  // Keep a single prefetch and respect a browser's data-saving preference.
  if (!(navigator as Navigator & { connection?: { saveData: boolean } }).connection?.saveData && !globalThis.oneBreathFiles) {
    let link = document.querySelector<HTMLLinkElement>('#upcomingCoast')
    if (!link) {
      link = document.createElement('link')
      link.id = 'upcomingCoast'
      link.rel = 'prefetch'
      link.as = 'image'
      document.head.append(link)
    }
    const coast = s.id === 30 || s.id === 39 ? s.hero :
      [1, 9, 24].includes(s.id) ? 'sinai' :
      s.id === 31 ? 'kellogg-park' : s.id === 70 ? 'la-jolla' : 'coast' + Math.floor(s.id / 4)
    // The program paints these islets itself, so there is nothing to fetch.
    if (s.id === 40 || s.id === 71) link.removeAttribute('href')
    else link.href = asset('assets/' + coast + '.webp')
  }
}
function menuView(keep = true) {
  if (!sites[state.site] || !events[state.code]) Object.assign(state, { site: 0, code: 'CWTB', target: 10 })
  const venue = sites[state.site]
  const s = sceneSite(venue, snapshot(venue))
  const day = waterDay(s, nextVisit(s.id, state.logs))
  $('#wxButton').hidden = !outdoor(s)
  $('#wxButton').classList.toggle('applied', !!s.weather)
  // Let a shared link choose its destination before prefetching.
  queueMicrotask(() => warmCoast(s))
  pageOf('home', '', s.id)
  photo.style.backgroundImage = 'url(' + asset('assets/' + s.hero + '.webp') + ')'
  photo.classList.toggle('casa', s.feature === 'casa')
  photo.classList.toggle('cove', s.id === 30)
  photo.classList.toggle('avalon', s.id === 39)
  $('#place').textContent = s.place
  $('#archLink').hidden = s.id !== 1
  if (!$('#ringsLink')) $('#archLink').insertAdjacentHTML('beforebegin', btn('rings', icon('rings') + 'Bubble rings', '', 'id="ringsLink"') +
    // The narrowest phones have room for it in the menu sheet only.
    '<style>@media(max-width:359px){#ringsLink{display:none}}</style>')
  $('#ringsLink').dataset.do = ringsHere()
  $('#quickRings')?.setAttribute('href', address('rings', ringRoom(s) ? s.id : ringSite))
  const coast = $('#coveLink')
  coast.hidden = ![30,39,70].includes(s.id)
  coast.dataset.do = s.id===39 ? 'parkSwim' : s.id===70 ? 'site.30' : 'site.70'
  coast.textContent = s.id===39 ? 'Photograph wildlife' : s.id===70 ? 'La Jolla Cove' : 'Children’s Pool · Offshore'
  const lines = titleLines(s.name)
  $('#name').classList.toggle('long', Math.max(...lines.map((x) => x.length)) > 9)
  $('#name').innerHTML = lines.map(esc).join('<br>')
  const measurements = [
    [
      s.pool ? 'water' : 'depth',
      (s.pool || s.indoor ? s.max : lineLimit(s)) + ' m',
      s.pool ? 'Length' : s.indoor ? 'Max depth' : 'Line limit',
    ],
    ['thermo', Number(s.temp.toFixed(1)) + '°C', 'Water temp'],
    ['eye', (day?.visibility ?? s.vis) + ' m', s.weather?.vis != null ? 'Your estimate' : 'Visibility'],
  ]
  $('#conditions').innerHTML = measurements
    .map(
      ([ic, value, text]) =>
        '<div class="stat">' + icon(ic) + '<div>' + value + '<small>' + text + '</small></div></div>',
    )
    .join('<span class="line"></span>')
  $('#destinations').innerHTML =
    sites
      .slice(0, 5)
      .map((v, i) =>
        btn(
          'site.' + i,
          '<span>' + ['Bahamas', 'Egypt', 'Mexico', 'Honduras', 'Pool'][i] + '</span>',
          'thumb ' + (s.id === i ? 'active' : ''),
          'aria-label="' + v.name + '" aria-pressed="' + (s.id === i) + '" style="' + bg(v) + '"',
        ),
      )
      .join('') +
    btn(
      'guide.Deep pools',
      '<span>Deep pools</span>',
      'thumb poolJump ' + (s.indoor ? 'active' : ''),
      'style="' + bg(sites[48]) + '"',
    ) +
    btn(
      'sites',
      icon('globe') + '<span>All sites</span>',
      'allSites ' + (s.id > 4 && !s.indoor ? 'active' : ''),
    )
  const event = fittedEvent(events[state.code], state.tune)
  const gearIndex = event.style === 'mono' ? 1 : event.style === 'bi' ? 0 : 3
  const item = loadout(state,event).set[gearIndex]
  const kitName = (item.price ? item.brand + ' ' : '') + item.name + (gearIndex === 3 && !/suit/i.test(item.name) ? ' wetsuit' : '')
  const profile = state.system + ' · ' + state.code + ' · ' + pretty(state.code,state.target) +
    (state.lighting === night && !s.pool && !s.indoor ? ' · Night' : '')
  $('#kitLine').innerHTML = btn('setup', '<span>' + esc(profile) + '</span>', 'kitEvent', 'title="' + esc(event.name) + '"') +
    btn('slot.-1',icon(gearIndex === 3 ? 'suit' : 'fin',17)+'<span>'+esc(kitName)+'</span>'+icon('down',14),'kitGear',
      'title="View equipped gear" aria-label="Equipped gear · '+esc(kitName)+'"')
  $('#enduranceLink').innerHTML = trainingLink(state.training, state.code) + icon('down', 14)
  $('#hero [data-do="start"]').innerHTML = icon('play') + (state.tour >= 0 ? 'Start stage' : 'Start dive')
  $('#hero [data-do="start"]').title =
    state.mode + ' • ' + state.system + ' • ' + state.code + ' • ' + pretty(state.code, state.target)
  if (keep) save()
}
function bg(s) {
  if (s.feature === 'casa')
    return 'background:url(' + asset('assets/la-jolla.webp') + ') 56% 100% / auto 334% no-repeat'
  if (s.id === 30 || s.id === 39 || s.hero === 'shores') {
    const position = s.id === 39 ? '50% 49%' : s.id === 30 ? '48% 57%' : '68% 50%'
    return 'background:url(' + asset('assets/' + s.hero + '.webp') + ') ' + position + ' / cover no-repeat'
  }
  if (s.id === 71) return 'background:url(' + asset('assets/es-vedra.webp') + ') 37% 10% / cover no-repeat'
  if (s.id >= 66) {
    const idx = tileIndex(s.id) - 63
    return (
      'background-image:url(' +
      asset('assets/places8.webp') +
      ');background-size:202% 202%;background-position:' +
      (idx % 2) * 100 +
      '% ' +
      Math.floor(idx / 2) * 100 +
      '%'
    )
  }
  if (s.id >= 4) {
    const idx = tileIndex(s.id),
      v = Math.floor(idx / 9) + 1
    return (
      'background-image:url(' +
      asset('assets/places' + v + '.webp') +
      ');background-size:303% 303%;background-position:' +
      (idx % 3) * 50 +
      '% ' +
      Math.floor((idx % 9) / 3) * 50 +
      '%'
    )
  }
  return (
    'background-image:url(' +
    asset('assets/locations.webp') +
    ');background-size:202% 202%;background-position:' +
    (s.id % 2 ? 100 : 0) +
    '% ' +
    (s.id >= 2 ? 100 : 0) +
    '%'
  )
}
function selectSite(id) {
  const s = sites[id]
  const arriving = id !== state.site
  state.site = id
  if (!!events[state.code].pool !== !!s.pool) {
    state.code = s.pool ? 'DYNB' : 'CWTB'
    state.target = trainingGoal(state.training, state.code, s)
  }
  const [lo, hi] = range(state.code, s.limit)
  if (arriving && s.feature === 'canyon') state.target = previewTarget(s)
  state.target = Math.max(lo, Math.min(hi, state.target))
  if (state.tour >= 0) state.mode = 'Training'
  state.tour = -1
  close()
  menuView()
}
function titleLines(name) {
  const words = name.split(' ')
  if (name.length < 11 || words.length === 1) return [name]
  let best = [name, '']
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    if (Math.max(...pair.map((s) => s.length)) < Math.max(...best.map((s) => s.length))) best = pair
  }
  return best
}
function passport() {
  const stamps = new Map()
  for (const l of state.logs)
    if (l.card === 'white' && sites[l.site] && !sites[l.site].pool) {
      const id = sites[l.site].parent ?? l.site
      const best = stamps.get(id)
      if (!best || best.result < l.result) stamps.set(id,l)
    }
  return stamps
}
function siteCardHTML(s, mark) {
  const tag = s.pool
    ? 'Pool'
    : mark
      ? icon('check', 13) + ' ' + mark.result + ' m'
      : Math.floor(s.limit / 5) * 5 + ' m'
  return btn(
    'site.' + s.id,
    '<span class="siteDepth ' +
      (mark ? 'stamped' : '') +
      '">' +
      tag +
      '</span><div><b>' +
      esc(s.name) +
      '</b><small>' +
      esc(s.place) +
      '</small></div>',
    'siteTile ' + (s.id === state.site ? 'chosen' : ''),
    'aria-label="' + esc(s.name + ' · ' + s.place) + '" style="' + bg(s) + '"',
  )
}
function passportBoard() {
  const stamps = passport(),
    venues = sites.filter((s) => !s.pool && s.parent == null)
  return (
    '<div class="spread wrapRow"><div class="row aqua">' +
    icon('globe', 22) +
    '<b>' +
    stamps.size +
    ' / ' +
    venues.length +
    ' destinations</b></div>' +
    btn('sites', 'Find a site', 'secondary') +
    '</div>' +
    '<p class="sub">Earn a white card in any mode to stamp a location. A check shows your best depth there. Unvisited locations show the game line limit.</p><div class="siteGrid passportGrid">' +
    [...venues.filter((s) => stamps.has(s.id)), ...venues.filter((s) => !stamps.has(s.id))]
      .map((s) => siteCardHTML(s, stamps.get(s.id)))
      .join('') +
    '</div>'
  )
}
function allSites() {
  const stamps = passport()
  const featured = [0, 1, 2, 71, 40, 48, 66, 49, 50, 51, 16, 52, 30, 39, 32, 37, 31, 33, 38, 34, 35, 36, 9, 3, 4]
  const order = [...featured.map((i) => sites[i]), ...sites.filter((s) => s.parent == null && !featured.includes(s.id))]
  show(
    'sites',
    'Dive sites',
    '<div class="filters siteSearch"><input id="venueQuery" type="search" placeholder="Find a site, city or country" aria-label="Find a site or country">' +
      select(
        'locationType',
        [
          'All sites',
          'Open water',
          'Lakes & springs',
          'Cenotes',
          'Deep pools',
          'Race pool',
          'Unstamped',
          'Stamped',
        ],
        'All sites',
        'Site type',
      ) +
      '</div><div class="tabs siteRegions">' +
      ['Deep pools', 'New pools', ...shortcuts]
        .map(
          (name, i) =>
            '<button type="button" data-region="' + i + '" aria-pressed="false">' + name + '</button>',
        )
        .join('') +
      '</div><div class="spread siteSummary"><small id="siteCount" aria-live="polite"></small>' +
      btn('guide.Deep pools', 'Compare pools', 'passportLink') +
      btn(
        'log.Passport',
        icon('globe', 15) + 'Passport · ' + stamps.size + ' / ' + (order.length - 1),
        'passportLink',
      ) +
      '</div><div class="siteGrid">' +
      order.map((s) => siteCardHTML(s, stamps.get(s.id))).join('') +
      '</div><p id="none" hidden>No matches. Try another place or clear the filters.</p><p class="sub" style="margin-top:18px">Depths show simulated line limits or your best white card. Conditions and access are fictional. See the Field guide for notes and sources.</p>',
    true,
  )
  const input = $('#venueQuery'),
    types = $('#locationType'),
    chips = Array.from<HTMLButtonElement>(sheet.querySelectorAll('[data-region]'))
  const refreshSites = () => {
    const query = input.value,
      type = types.selectedIndex
    let count = 0
    sheet.querySelectorAll('.siteTile').forEach((button, i) => {
      const s = order[i],
        cenote = s.water === 'cenote' && s.place.includes('Mexico')
      const filters = [
        true,
        !s.fresh,
        s.fresh && !cenote && !s.indoor && !s.pool,
        cenote,
        s.indoor,
        s.pool,
        !s.pool && !stamps.has(s.id),
        stamps.has(s.id),
      ]
      button.hidden = !(filters[type] && matchesSite(s, query))
      if (!button.hidden) count++
    })
    chips.forEach((b) => {
      const selected = searchKey(query) === searchKey(b.textContent)
      b.setAttribute('aria-pressed', String(selected))
      b.classList.toggle('selected', selected)
    })
    $('#none').hidden = !!count
    $('#siteCount').textContent = count + ' ' + (count === 1 ? 'site' : 'sites')
  }
  // Who looks for night wants to dive at night.
  sheet.querySelector('.siteGrid').addEventListener('click', () => {
    if (searchKey(input.value).startsWith('night')) state.lighting = night
  }, true)
  chips.forEach(
    (b) =>
      (b.onclick = () => {
        input.value = b.classList.contains('selected') ? '' : b.textContent
        types.selectedIndex = 0
        refreshSites()
      }),
  )
  input.oninput = types.onchange = refreshSites
  refreshSites()
}
function floaters() {
  const c = $('#marine'),
    g = c.getContext('2d')
  const motes = Array.from({ length: 150 }, () => [
    Math.random(),
    Math.random(),
    Math.random(),
    Math.random() * 8,
  ])
  let t0 = 0
  function frame(t) {
    requestAnimationFrame(frame)
    if (inplay || reviewing || screen !== 'home' || t - t0 < 33) return
    t0 = t
    if (c.width !== innerWidth || c.height !== innerHeight) {
      c.width = innerWidth
      c.height = innerHeight
    }
    const w = c.width,
      h = c.height,
      T = t * 0.001
    g.clearRect(0, 0, w, h)
    if (!state.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const [x, y, z, p] of motes) {
      const a = (x * w + 9 * Math.sin(T * 0.26 + p) + T * z * 1.7) % w,
        b = ((((y - T * 0.003 * z) % 1) + 1) % 1) * h
      g.fillStyle = 'rgba(185,243,255,' + (0.04 + Math.abs(Math.cos(T * 0.69 + p)) * 0.33 * z) + ')'
      g.beginPath()
      g.arc(a, b, z * 1.25 + 0.24, 0, 7)
      g.fill()
    }
  }
  requestAnimationFrame(frame)
}
let config: Pick<ReturnType<typeof fresh>, 'code' | 'system' | 'target' | 'site' | 'mode' | 'race' | 'assist' | 'lighting' | 'headTorch'> & { vwtMono?: number }
// The address carries the return method, never the other player's kit.
function fitReturn(mono = 0) {
  if (state.code === 'VWT' && mono !== (state.tune?.vwtMono ?? 0))
    state.tune = { ...state.tune, vwtMono: mono }
}
function setup(first = true, previousTarget = null) {
  if (first)
    config = {
      code: state.code,
      system: state.system,
      target: state.target,
      site: state.site,
      mode: state.tour >= 0 ? 'Competition' : state.mode,
      race: state.race,
      assist: state.assist,
      lighting: state.lighting,
      headTorch: state.headTorch,
      vwtMono: tuning(state.tune).vwtMono,
    }
  const c = config,
    e = events[c.code],
    s = sites[c.site],
    [min, max, step] = range(c.code, s.limit)
  const syncSetup = () => {
    sheet.querySelector('.manualLink')?.remove()
    setAddress(setupAddress(c), true)
  }
  setAddress(setupAddress(c), modal === 'setup')
  show(
    'setup',
    'Dive setup',
    '<div class="stack setupFields">' +
      '<div class="tabs compact">' +
      ['Training', 'Competition'].map((x) => btn('mode.' + x, x, x === c.mode ? 'selected' : '')).join('') +
      btn('tour', icon('trophy', 17) + 'World tour') +
      '</div>' +
      (previousTarget ? '<p class="sub" role="status">This link requested ' + previousTarget +
        ' m. The ' + esc(s.name) + ' buoy now has a ' + max + ' m line.</p>' : '') +
      '<label class="field">Dive site' +
      select(
        'venue',
        sites.filter(a=>a.parent==null || a.id===c.site).map((a) => [a.id, a.name + ' · ' + a.place]),
        s.id,
        'Dive site',
      ) +
      '</label>' +
      (outdoor(s) ? btn('conditions.'+s.id, icon('weather',18)+
        (snapshot(s)?'Conditions applied':'Weather, cameras and reports'), 'wxSetup') : '') +
      '<label class="field">Discipline' +
      select(
        'discipline',
        Object.keys(events).map((code) => [code, code + '  ·  ' + events[code].name.split(' · ')[0]]),
        c.code,
        'Discipline',
      ) +
      '</label>' +
      (e.pool ? '' : c.code === 'VWT' ? returnFins(c.vwtMono) : depthChoices(c.code)) +
      '<p class="sub">' +
      e.desc +
      '</p>' + rigLabel(e, null, icon) +
      '<fieldset class="ruleChoice"><legend>' + (e.speedEvent ? 'Finish rules' : 'Surface protocol') + '</legend>' +
      ['AIDA', 'CMAS'].map(name => {
        const system = rulesFor(name)
        const limit = raceLimit(e.speedEvent, c.mode, name)
        const label = limit ? clock(limit) : system.seconds + ' s'
        const goal = limit ? 'Touch the pad' : system.handOnly ? 'Hand signal' : 'Face gear, hand, voice'
        return '<label><input type="radio" name="system" value="' + name + '"' +
          (name === c.system ? ' checked' : '') + '><span>' + name + ' · ' + label +
          '</span><small>' + goal + '</small></label>'
      }).join('') +
      '</fieldset>' +
      (!e.pool && !s.indoor
        ? '<label class="spread fieldLight">Light conditions' +
          select('light', ['Daylight', 'Dusk', [night, 'Night']], c.lighting, 'Light conditions') +
          '</label>'
        : '') +
      '<div><div class="spread"><b>' +
      (e.style === 'static' ? 'Target time' : e.pool ? 'Target distance' : 'Target depth') +
      '</b><h3 class="aqua" id="aim">' +
      pretty(c.code, c.target) +
      '</h3></div>' +
      (min === max
        ? ''
        : '<input aria-label="Target" type="range" id="target" min="' +
          min +
          '" max="' +
          max +
          '" step="' +
          step +
          '" value="' +
          c.target +
          '"><div class="spread sub"><span>' +
          pretty(c.code, min) +
          '</span><span>' +
          pretty(c.code, max) +
          '</span></div>') +
      '</div>' +
      (!e.pool && !s.indoor
        ? '<div id="torchHint" hidden><label class="spread">Wear a head torch<input id="headTorch" type="checkbox" ' +
          (c.headTorch !== false ? 'checked' : '') + '></label><small id="torchReason"></small></div>'
        : '') +
      (nightSites.includes(c.site) ? '<small id="nightNote" hidden></small>' : '') +
      '<div id="trainingNote" aria-live="polite"></div>' +
      (s.id===30||s.id===31||s.id===70?
        '<details class="mapReveal"><summary>Seafloor & line position</summary>'+depthPanel(c.site,c.target)+'</details>':'') +
      (!e.pool
        ? '<label class="spread">Automatic equalization<input type="checkbox" id="assist" ' +
          (c.assist ? 'checked' : '') +
          '></label><small id="fillNote">Charge mouthfill manually, even with automatic EQ.</small>'
        : '') +
      (e.pool && c.code !== 'STA'
        ? '<label class="spread fieldLight">Next lane' +
          select('race', ['Solo', 'Club pace', 'Pro pace', 'My fastest replay'], c.race, 'Next lane') +
          '</label><small id="raceHint"></small>'
        : '') +
      '<p class="sub">' +
      (c.mode === 'Training'
        ? 'Three-second final breath with live prompts.'
        : 'Five-second countdown and 40% more base credits.') +
      (e.show ? ' Exhibition scoring.' : '') +
      '</p>' +
      '<div class="buttons">' +
      btn('apply', 'Save setup', 'secondary') +
      btn('applystart', icon('play', 18) + 'Start dive', 'primary full') +
      '</div><div class="spread wrapRow"><small>Share this dive setup</small>' + copyAction() + '</div></div>',
  )
  sheet.querySelector('.setupFields').addEventListener('change', syncSetup)
  const chart = sheet.querySelector('.mapReveal')
  const updateStation = () => {
    if(chart?.open)drawMap(chart.querySelector('.seafloor'),c.site,c.target)
  }
  if(chart)chart.ontoggle=updateStation
  for (const radio of sheet.querySelectorAll('input[name=system]'))
    radio.onchange = () => (c.system = radio.value)
  for (const radio of sheet.querySelectorAll('input[name=returnFin]'))
    radio.onchange = () => (c.vwtMono = +radio.value)
  $('#venue').onchange = (ev) => {
    c.site = +ev.target.value
    const v = sites[c.site]
    if (v.pool !== !!e.pool) {
      c.code = v.pool ? 'DYNB' : 'CWTB'
      c.target = trainingGoal(state.training, c.code, v)
    }
    const [lo, hi] = range(c.code, v.limit)
    c.target = Math.max(lo, Math.min(c.target, hi))
    setup(false)
  }
  function chooseDiscipline(code) {
    if (code === c.code) return
    c.code = code
    if (!!events[c.code].pool !== s.pool) c.site = s.pool ? 0 : 4
    // A deep monofin announcement is not a starting point for a new style.
    c.target = trainingGoal(state.training, c.code, sites[c.site])
    setup(false)
  }
  $('#discipline').onchange = ev => chooseDiscipline(ev.target.value)
  for (const button of sheet.querySelectorAll('[data-style]'))
    button.onclick = () => {
      chooseDiscipline(button.dataset.style)
      sheet.querySelector('[data-style][aria-pressed=true]')?.focus({ preventScroll: true })
    }
  function raceHint() {
    const best = state.logs
      .filter((l) => l.code === c.code && l.target === c.target && l.card === 'white' && l.film?.length)
      .sort((a, b) => a.time - b.time)[0]
    setText(
      'raceHint',
      c.race === 'My fastest replay'
        ? best
          ? 'Beat ' + raceClock(best.time) + ' for 125 extra credits.'
          : 'No matching replay yet. Club pace will fill in.'
        : c.race === 'Solo'
          ? 'Swim without a pacer.'
          : 'Touch first for ' + (c.race === 'Pro pace' ? 150 : 75) + ' extra credits with a white card.',
    )
  }
  if ($('#race')) {
    $('#race').onchange = (ev) => {
      c.race = ev.target.value
      raceHint()
    }
    raceHint()
  }
  const updateGoal = value => {
    $('#aim').textContent = pretty(c.code, (c.target = value))
    $('#target').value = value
    syncSetup()
    updateStation()
    if ($('#race')) raceHint()
    renderGoal()
  }
  const torchHint = $('#torchHint')
  const updateTorch = () => {
    if (!torchHint) return
    const site = sceneSite(s, snapshot(s))
    const dusk = ambientDusk(site, c.lighting)
    const plan = torchPlan(site, c.target, dusk)
    torchHint.hidden = !plan
    const note = $('#nightNote')
    if (note) {
      note.hidden = !(dusk > .7)
      note.textContent = nightNote(site.id, lobsterSeason())
    }
    if (plan) $('#torchReason').textContent = site.id === 0 && !dusk
      ? 'Little daylight reaches below 60 m at Dean’s. The lamp points down the line during descent.'
      : 'The lamp lights the line underwater and switches off at the surface.'
  }
  const renderGoal = () => {
    updateTorch()
    targetNote($('#trainingNote'), state.training, c.code, c.target, s, updateGoal)
    if (!e.pool) $('#fillNote').hidden = c.target < mouthfillTarget
  }
  renderGoal()
  if ($('#target')) $('#target').oninput = ev => updateGoal(+ev.target.value)
  if ($('#light')) $('#light').onchange = ev => {
    c.lighting = ev.target.value
    updateTorch()
    syncSetup()
  }
  if ($('#headTorch')) $('#headTorch').onchange = ev => {
    c.headTorch = ev.target.checked
    syncSetup()
  }
  if ($('#assist')) $('#assist').onchange = (ev) => (c.assist = ev.target.checked)
}
function audioControls() {
  const channels = Object.entries(soundChannels).map(([key, name]) =>
    '<label><input type="checkbox" data-channel="' + key + '" ' +
      (state.audioMix[key] === false ? '' : 'checked') + '>' + name + '</label>',
  )
  return '<div class="audioMix" role="group" aria-label="Audio">' +
    '<label class="spread"><b>All sound</b><input type="checkbox" id="audio" ' +
      (state.sound ? 'checked' : '') + '></label>' +
    '<div>' + channels.join('') + '</div></div>'
}
function bindAudioControls() {
  $('#audio').onchange = audioSwitch
  for (const box of sheet.querySelectorAll('[data-channel]')) {
    box.onchange = () => {
      const key = box.dataset.channel
      state.audioMix[key] = box.checked
      playback.setChannel(key, box.checked)
      save()
    }
  }
}
function settings() {
  show(
    'settings',
    'Settings',
    '<div class="stack">' +
      displayPicker() +
      audioControls() +
      '<label class="spread">Depth alarm' +
      select(
        'alarm',
        [
          [0, 'Off'],
          [5, 'Every 5 m'],
          [10, 'Every 10 m'],
          [20, 'Every 20 m'],
        ],
        state.alarm ?? 10,
        'Depth alarm',
      ) +
      '</label>' +
      '<small>With alarms on, three quick beeps mark 5 m to the plate on dives of 15 m or deeper.</small>' +
      '<label class="spread">Water particles<input type="checkbox" id="motion" ' +
      (state.motion ? 'checked' : '') +
      '></label>' +
      '<label class="spread">Show FPS<input type="checkbox" id="showFPS" ' +
      (state.showFPS ? 'checked' : '') +
      '></label>' +
      '<label class="spread">Last dive marker<input type="checkbox" id="paceMarker" ' +
      (state.paceMarker !== false ? 'checked' : '') +
      '></label><small>In depth and dynamic training, a gold line follows your last matching white card.</small>' +
      '<label class="spread">Graphics' +
      select('quality', ['Auto', 'High', 'Balanced', 'Low'], state.quality, 'Graphics') +
      '</label>' +
      '<label class="spread">Game speed' +
      select(
        'speed',
        [
          [1, 'Real time'],
          [2, '2×'],
          [3, '3×'],
          [4, '4×'],
        ],
        state.rate,
        'Game speed',
      ) +
      '</label>' +
      '<label class="spread">Camera' +
      select(
        'view',
        [
          [0, 'Track'],
          [1, 'Chase'],
          [2, 'First person'],
          [3, 'Broadcast · Diveye'],
        ],
        state.view,
        'Camera',
      ) +
      '</label>' +
      '<p class="sub">Dives start at your selected speed. Tap the multiplier during a dive to change it for that attempt. Countdowns and surface signals always run in real time.</p>' +
      safety +
      (inplay || reviewing ? '' : progressControls()) +
      btn('close', 'Done', 'primary') +
      homeLink +
      '</div>',
  )
  bindAudioControls()
  bindDisplayPicker()
  bindProgress()
  $('#alarm').onchange = (ev) => {
    state.alarm = Number(ev.target.value)
    save()
  }
  $('#motion').onchange = (ev) => {
    state.motion = ev.target.checked
    save()
  }
  $('#showFPS').onchange = (ev) => {
    state.showFPS = ev.target.checked
    save()
  }
  $('#paceMarker').onchange = (ev) => {
    state.paceMarker = ev.target.checked
    save()
  }
  $('#quality').onchange = (ev) => {
    state.quality = ev.target.value
    save()
  }
  $('#speed').onchange = (ev) => {
    state.rate = +ev.target.value
    state.rateChosen = true
    save()
  }
  $('#view').onchange = (ev) => {
    state.view = +ev.target.value
    save()
  }
}
// A toast sits behind an open sheet. Report problems inside it.
const backupNote = '<small id="backupNote" class="gold" role="status"></small>'
const backupInput = '<input type="file" id="backupFile" accept=".json,application/json" aria-label="Backup file" hidden>' + backupNote
function progressControls() {
  return '<section class="stack progressControls"><h3>Your progress</h3>' +
    '<small>Everything is saved in this browser only. Keep a file to move it to another device or in case the browser clears its data.</small>' +
    '<div class="buttons"><button type="button" class="secondary" id="saveBackup">Save backup</button>' +
    '<button type="button" class="secondary" id="openBackup">Restore backup</button></div>' +
    (recoveryLive ? '<small>Played at the old address, nikolays.github.io/one-breath? This browser may still have your progress from there.</small>' +
      '<button type="button" class="secondary" id="bringProgress">Bring my progress</button>' : '') +
    backupInput +
    damagedControls() +
    '</section>'
}
// Describe the save still in its slot first, then any copy made earlier.
function damagedText() {
  if (savingPaused()) return heldSave
  try {
    return localStorage.getItem(damagedKey) || ''
  } catch {
    return ''
  }
}
function damagedControls() {
  if (!damagedText()) return ''
  return '<small class="gold">' + (savingPaused()
    ? 'Part of your save was damaged, and this browser has no room for a copy. Nothing new is saved until you download the original or discard it.'
    : 'An earlier save was damaged. The original is still here.') + '</small>' +
    '<div class="buttons"><button type="button" class="secondary" id="damagedCopy">Download original</button>' +
    '<button type="button" class="secondary" id="damagedDone">Discard it</button></div>'
}
function bindDamaged(refresh: () => void) {
  const done = $('#damagedDone')
  if (!done) return
  let sure = false
  $('#damagedCopy').onclick = () => {
    download('One-Breath-damaged.json', damagedText())
    // The browser doesn't report whether the file was kept. Let the player say.
    sure = true
    done.textContent = 'I have the file'
  }
  done.onclick = () => {
    if (!sure) {
      sure = true
      done.textContent = 'Discard for good'
      return
    }
    if (savingPaused()) {
      heldSave = ''
      save()
    } else localStorage.removeItem(damagedKey)
    refresh()
  }
}
function download(name: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
// Blocked storage can throw on any access. The backup doesn't depend on it.
function bestRings() {
  try { return readRings(localStorage).best } catch {}
}
function downloadBackup() {
  saved.read(state, true)
  download('One-Breath-' + new Date().toISOString().slice(0, 10) + '.json', writeBackup(saved.whole(state), readPhoto, bestRings()))
}
function bindProgress() {
  if (!$('#saveBackup')) return
  $('#saveBackup').onclick = downloadBackup
  if (recoveryLive) $('#bringProgress').onclick = bringProgress
  bindDamaged(settings)
  bindBackupFile()
}
// Another address can't be read from here, so the player carries a file.
function bringProgress() {
  show('bring', 'Bring my progress', '<div class="stack">' +
    '<p>Your browser keeps progress apart for each address. If it still has yours from the old address, a small page there saves it to a file, and you open that file here.</p>' +
    '<p><b>1.</b> Open the page in this same browser and save the file.</p>' +
    '<a class="secondary" id="recoveryPage" href="' + recoveryPage + '" target="_blank" rel="noopener noreferrer">Open the old address</a>' +
    '<p><b>2.</b> Come back and choose the file. You see what is in it before anything changes.</p>' +
    '<button type="button" class="primary" id="openBackup">Choose the file</button>' + backupInput +
    '<small>The file stays on your device. Neither page sends it anywhere.</small>' +
    btn('settings', 'Back to Settings', 'secondary') + '</div>')
  bindBackupFile()
}
function bindBackupFile() {
  const input = $('#backupFile')
  $('#openBackup').onclick = () => input.click()
  input.onchange = async () => {
    const file: File = input.files[0]
    input.value = ''
    if (!file) return
    try {
      if (file.size > maxBackup) throw Error('This file is too large to be a One Breath backup.')
      const backup = readBackup(await file.text())
      if (input.isConnected) confirmRestore(backup)
    } catch (error) {
      if (input.isConnected) $('#backupNote').textContent = error.message
    }
  }
}
type Backup = ReturnType<typeof readBackup>
type Omitted = { films: number, graphs: number, photos: number }
function omittedText({ films, graphs, photos }: Omitted) {
  const count = (many: number, one: string) => many ? [many + ' ' + one + (many === 1 ? '' : 's')] : []
  return [...count(films, 'replay'), ...count(graphs, 'dive profile'), ...count(photos, 'photo')].join(', ')
}
function preparedRestore(backup: Backup, join = false) {
  const { profile, photos, rings, returned } = join ? joinBackup(saved.whole(state), backup, readPhoto, bestRings()) : { ...backup, returned: [] }
  const next = join ? profile : extendKit(restoreProfile(fresh(), { ...profile }))
  if (!join) {
    next.race ??= 'Club pace'
    // Other open tabs join their progress with this one's. The mark tells
    // them to follow the restore instead.
    next.restored = Math.max(Date.now(), (state.restored || 0) + 1)
    // Now, so that the plan has room for it.
    noteSpent(next)
  }
  let plan: ReturnType<typeof planRestore> = null
  try { plan = planRestore(localStorage, next, photos) } catch {}
  const back = returned.map(id => gear.find(g => g.id === id)?.name).filter(Boolean).join(', ')
  return { next, plan, rings, back }
}
function confirmRestore(backup: Backup) {
  const now = saved.whole(state)
  const { plan } = preparedRestore(backup)
  // With progress on both sides nobody has to choose.
  const both = hasProgress(now) ? preparedRestore(backup, true) : null
  const omitted = plan && omittedText(plan.omitted), left = both?.plan && omittedText(both.plan.omitted)
  const row = (name, p) => '<div class="spread"><b>' + name + '</b><span>' + p.logs.length +
    (p.logs.length === 1 ? ' dive · ' : ' dives · ') + n(p.credits) + ' credits</span></div>'
  const short = (id: string, what: string, advice: string) => what ? '<p class="gold" id="' + id +
    '">There isn’t room for everything. This would be left out: ' + what + '. ' + advice + '</p>' : ''
  show('restore', 'Restore backup?', '<div class="stack">' + row('Now', now) +
    row(backup.savedAt ? 'Backup · ' + date(backup.savedAt) : 'Backup', backup.profile) +
    (both?.plan ? row('Together', both.next) : '') +
    (backup.skipped ? '<small class="gold">Unreadable dives left out: ' + backup.skipped + '</small>' : '') +
    (both?.plan ? '<p>Keep both to add the backup to your progress. What is in both counts once, and your settings stay.</p>' +
      (both.back ? '<p class="gold" id="goesBack">The credits don’t cover all the gear of both. This goes back for its full price: ' + both.back + '.</p>' : '') +
      short('leftOut', left, 'Save your current progress first and keep both files, which still have all of it.') +
      '<button type="button" class="primary" id="keepBoth">' + (left ? 'Keep both without them' : 'Keep both') + '</button>' : '') +
    (!plan ? '<p class="gold">This browser can’t store the backup' + (both?.plan ? ' on its own' : '') + '. Your progress hasn’t changed.</p>' :
      short('omitted', omitted, 'Keep the backup file, which still has all of it.') +
      '<p>' + (both?.plan ? 'Or replace' : 'This replaces') + ' the progress in this browser. Save a backup of it first if you want to keep it.</p>') +
    (savingPaused() && (plan || both?.plan) ? '<p class="gold">' + (both?.plan ? 'Either choice' : 'It') +
      ' also replaces the damaged save. Download that in Settings first if you may need it.</p>' : '') +
    (plan || both?.plan ? '<button type="button" class="secondary" id="saveFirst">Save current progress</button>' : '') +
    (plan ? '<button type="button" class="' + (both?.plan ? 'secondary' : 'primary') + '" id="restoreNow">' +
      (both?.plan ? 'Replace my progress' : 'Restore') + (omitted ? ' without them' : '') + '</button>' : '') +
    backupNote + btn('close', 'Cancel', 'secondary') + '</div>')
  if ($('#saveFirst')) $('#saveFirst').onclick = downloadBackup
  if (plan) $('#restoreNow').onclick = () => restoreBackup(backup, omitted)
  if (both?.plan) $('#keepBoth').onclick = () => restoreBackup(backup, left, true)
}
function restoreBackup(backup: Backup, agreed: string, join = false) {
  const { next, plan, rings } = preparedRestore(backup, join)
  // Another tab may have used the space since the player agreed.
  if (!plan || omittedText(plan.omitted) !== agreed) return confirmRestore(backup)
  if (!applyRestore(localStorage, plan)) {
    state.restored = markAfterFailure(localStorage, next.restored || 0, state.restored)
    return $('#backupNote').textContent = 'This browser couldn’t store the backup. Your progress hasn’t changed.'
  }
  heldSave = ''
  next.logs = plan.logs
  // The sound mixer keeps a reference to its settings.
  const mix = state.audioMix, channels = { ...next.audioMix }
  for (const k of [...Object.keys(mix)]) delete mix[k]
  Object.assign(mix, channels)
  for (const k of Object.keys(state)) delete state[k]
  Object.assign(state, next, { audioMix: mix })
  saved.restart(state)
  // Now also in the copy, which a tab of an older version can't write over.
  save()
  if (rings != null) writeRings(localStorage, { ...readRings(localStorage), best: rings })
  $('#balance').textContent = n(state.credits)
  soundUI()
  close()
  menuView()
  notify((join ? 'Your progress is together' : 'Progress restored') + (agreed ? ' without ' + agreed : ''))
}
function audioSwitch() {
  state.sound = !state.sound
  state.soundChosen = true
  if (!state.sound) playback.mute()
  else {
    playback.resetOutput()
    if (inplay && !paused && !dive.finished) activateAudio(true)
  }
  soundUI()
  save()
}
function speakerTap() {
  if (state.sound && (playback.waiting || playback.justBack)) playback.retry(true)
  else audioSwitch()
}
function soundUI() {
  for (const b of document.querySelectorAll<HTMLElement>('[data-do=sound], [data-do=audioGame], #playSound')) {
    const retry = state.sound && playback.waiting && b.dataset.do !== 'sound'
    b.innerHTML = retry ? icon('resumeSound') + '<span>Resume sound</span>' : icon(state.sound ? 'sound' : 'mute')
    b.title = retry ? 'Tap to resume sound' : state.sound ? 'Mute' : 'Enable audio'
    b.setAttribute('aria-label', retry ? b.title : 'Sound')
    if (retry) b.removeAttribute('aria-pressed')
    else b.setAttribute('aria-pressed', String(state.sound))
    b.classList.toggle('audioWaiting', retry)
  }
  if ($('#audio')) $('#audio').checked = state.sound
}
// Interactive previews, replays and exploration share one speaker setting.
// Turning it on while paused must not restart the water until play resumes.
function bindSound(playing) {
  const button = $('#playSound')
  button.setAttribute('aria-keyshortcuts', 'M')
  const output = {
    get mixer() { return playback.mixer },
    get waiting() { return playback.waiting },
    sync(tap = false) {
      if (playing() && state.sound && !document.hidden) activateAudio(tap)
      else playback.mute()
    },
  }
  button.onclick = () => {
    speakerTap()
    if (!playback.waiting) output.sync(true)
  }
  soundUI()
  output.sync()
  return output
}
// Create and resume the mixer within the input gesture, before loading the scene.
// A local visual test must not open an audio device or persist a mute
// choice in the player's save. This applies to replays and resumes too.
const silentPreview = (location.protocol === 'file:' || ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) &&
  new URLSearchParams(location.search).get('silent') === '1'
const checkingPhone = new URLSearchParams(location.search).get('check') === 'phone'
let deviceCheck: DeviceCheck | undefined
const playback = new AudioPlayback(() => new AudioSea(state.audioMix), soundUI)
function activateAudio(tap = false) {
  if (silentPreview || !state.sound) return
  if (!AudioSea.contextType) return notify('Audio unavailable in this browser.')
  playback.wake(tap)
}
let exitWeather
function conditions(id) {
  const site = sites[id]
  const origin = modal
  share('conditions',id)
  exitWeather = () => {
    exitWeather = null
    close()
    if (origin === 'setup') {
      if (!linking) linksHistory.dismiss(setupAddress(config))
      return setup(false)
    }
    if (origin === 'siteInfo') {
      returnToPage(['info', id])
      return directory.info(id)
    }
    returnToPage(['home', id])
    if (state.site !== id) return selectSite(id)
    menuView()
  }
  weatherPanel({site, show, link, esc, done:exitWeather, simulated:waterDay(site, nextVisit(id, state.logs))?.visibility})
}
function action(raw) {
  const [a, b] = raw.split('.')
  if (a === 'simpleView' || a === 'fullView') {
    displayControls(a === 'fullView')
    renderDisplay()
    try { localStorage.setItem(viewKey, fullControls ? '1' : '0') } catch {}
    if (paused && inplay) pause(false)
    else if (sheet.open) close()
    else $('#hero [data-do="start"]').focus({preventScroll: true})
    return
  }
  if (a === 'guided') return beginLesson()
  if (a === 'instruments') return beginLesson(true)
  if (a === 'simulator') {
    welcome(false)
    menuView()
    $('#hero [data-do="start"]').focus({ preventScroll: true })
    return
  }
  if (a === 'conditions') return conditions(b === undefined ? state.site : +b)
  if (a === 'close') {
    if (modal === 'conditions' && exitWeather) return exitWeather()
    if (inplay && paused) return pause(false)
    if (!inplay && !reviewing && currentPage) returnToPage()
    return close()
  }
  if (a === 'sound') return audioSwitch()
  if (a === 'arch') return archTrip()
  if (a === 'rings') return ringTrip(b === undefined ? undefined : +b)
  if (a === 'fullscreen') {
    if (document.fullscreenElement) document.exitFullscreen()
    else if (document.documentElement.requestFullscreen)
      document.documentElement
        .requestFullscreen()
        .catch(() => notify('Full screen unavailable in this browser.'))
    else notify('Use your browser’s full-screen option.')
    return
  }
  if (a === 'mode') {
    config.mode = b
    return setup(false)
  }
  if (a === 'apply' || a === 'applystart') {
    const { vwtMono, ...plan } = config
    Object.assign(state, plan, { tour: -1 })
    fitReturn(vwtMono)
    close()
    menuView()
    if (a === 'applystart') start()
    else notify(state.mode + ' • ' + state.system + ' • ' + state.code + ' • ' + pretty(state.code, state.target))
    return
  }
  if (a === 'site') return selectSite(+b)
  if (a === 'setup') return setup()
  if (a === 'night') {
    selectSite(+b)
    Object.assign(state, { lighting: night, mode: 'Training', target: trainingGoal(state.training, state.code, sites[+b]) })
    return start()
  }
  if (a === 'sites') return allSites()
  if (a === 'siteInfo') {
    const id=b === undefined ? state.site : +b
    share('info',id)
    return directory.info(id)
  }
  if (a === 'copyAddress') return copyAddress()
  if (a === 'progress') return openResult(lookupResult(b))
  if (a === 'person') {
    share('athlete',athleteSlug(roster[+b].name))
    return directory.person(+b)
  }
  if (a === 'configure') {
    const s = sites[+b],
      different = s.pool !== !!events[state.code].pool
    const code = different ? (s.pool ? 'DYNB' : 'CWTB') : state.code
    const [lo, hi] = range(code, s.limit)
    config = {
      site: s.id,
      system: state.system,
      mode: state.tour >= 0 ? 'Competition' : state.mode,
      code,
      target: different ? trainingGoal(state.training, code, s) : clamp(state.target, lo, hi),
      assist: state.assist,
      race: state.race,
      lighting: state.lighting,
      headTorch: state.headTorch,
    }
    return setup(false)
  }
  if (a === 'broadcast') return review(null, false, state.site, null, { broadcast: true })
  if (a === 'locationFilm') return review(null, 'preview', b === undefined ? state.site : +b)
  if (a === 'settings') return settings()
  if (a === 'sections')
    return show(
      'sections',
      'Menu',
      '<div class="stack">' +
        btn(fullControls ? 'simpleView' : 'fullView', fullControls ? 'Simple view' : 'Full controls', 'secondary') +
        Array.from(document.querySelectorAll<HTMLButtonElement>('nav button'), (v) =>
          btn(v.dataset.do, v.textContent, 'secondary'),
        ).join('') +
        btn('settings', 'Settings', 'secondary') +
        btn('help', 'How to play', 'secondary') +
        btn(ringsHere(), 'Bubble rings', 'secondary') +
        homeLink +
        '</div>',
    )
  if (a === 'explore') {
    close()
    return exploration(b)
  }
  if (a === 'parkSwim') {
    location.hash = '#swim-39'
    return
  }
  if (a === 'survey') {
    close()
    return expedition(...b.split('-').map(Number) as [number, number])
  }
  if (a === 'photo') {
    return viewPhoto(b)
  }
  if (a === 'home') {
    close()
    return menuView()
  }
  if (a === 'start') return start()
  if (a === 'retryFloat') return start(true)
  if (a === 'help') return help()
  if (a === 'legReplay') {
    const [idx, part] = b.split('-').map(Number)
    const log = state.logs[idx]
    const legs = log?.film?.length && legTimes(log)
    if (legs && Number.isInteger(part) && part >= 0 && part < legs.ms.length) {
      const cue = legs.wait && { source: 'Replay', label: lengthLabel(part, log.target),
        end: splitTime(legs, part + 1), contact: splitTime(legs, part) }
      return review({ ...log, cueAt: legStart(legs, part), cue }, false, log.site, null,
        { fromEntry: modal === 'entry' ? idx : -1 })
    }
    return
  }
  if (a === 'glideReplay') {
    const log = state.logs[+b]
    if (log?.coast && log.film?.length) return review({ ...log, highlight: true })
  }
  if (a === 'momentReplay' && (modal === 'results' || modal === 'entry')) {
    const [index, previous] = b.split('-').map(Number)
    const log = state.logs[index]
    const moment = log && diveMoment(state.logs, log)
    if (!moment || (previous && !moment.pair)) return
    const { pair } = moment
    const source = previous ? state.logs[pair.index] : log
    const cueAt = previous ? pair.previous.at : moment.at
    const lengths = moment.length == null ? null : legTimes(source)
    const cue = lengths?.wait ? {
      source: previous ? 'Previous' : 'This dive', label: lengthLabel(moment.length, source.target),
      end: splitTime(lengths, moment.length + 1), contact: splitTime(lengths, moment.length),
    } : pair ? {
      source: previous ? 'Previous' : 'This dive', label: pair.label,
      end: (previous ? pair.previous : pair.current).end,
    } : undefined
    return review({ ...source, cueAt, cue }, false, source.site, null,
      { fromEntry: modal === 'entry' ? index : -1 })
  }
  if (a === 'demo') return review(null)
  if (a === 'replay') return state.logs[+b] && review(state.logs[+b])
  if (a === 'shop' || a === 'records' || a === 'guide' || a === 'log' || a === 'tour') {
    close()
    return navigate(a, b)
  }
  if (inplay || modal === 'results') return gameAction(a, b)
  more(a, b)
}
// The buttons know which finger they belong to. A sheet that opens under a
// resting thumb is another matter.
const liftedOver = strayLift(document, false)
bindTaps('#eq, #turn, #mouthfill', '.signalButtons button, #hud [data-do=view]')
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-do]')
  if (!b || b.disabled || liftedOver(e)) return
  // After a tap or click, Space should start the dive. Keep focus
  // when the camera button was reached and activated by keyboard.
  if ((b.dataset.do === 'firstView' || b.dataset.do === 'toggleDisplay') && e.detail > 0) b.blur()
  action(b.dataset.do)
})
sheet.addEventListener('cancel', (e) => {
  e.preventDefault()
  if (modal !== 'results') action('close')
})
sheet.addEventListener('click', (e) => {
  if (e.target === sheet && modal !== 'results') action('close')
})
addPlayStyle(document)
hydrate()
// The page's address under the game's name, on every page of the menu.
$('.logo span').insertAdjacentHTML('beforeend', '<small style="display:block;margin-top:2px;font-size:11px;font-weight:600;line-height:1.1;' +
  'letter-spacing:.02em;text-transform:none;text-align:left;color:var(--muted)">' + siteName + '</small>')
soundUI()
menuView(!welcoming)
welcome(welcoming)
floaters()

const views = ['Track', 'Chase', 'First person', 'Broadcast']
const keycap = (x, id = '') => '<kbd' + (id && ' id="' + id + '"') + '>' + x + '</kbd>'
function help() {
  show(
    'help',
    'How to play',
    '<a class="secondary full" href="#first-dive">Try the guided 10 m dive</a>' +
    howToPlay(touchHints.matches, btn, icon('camera', 17)) +
      '<div class="buttons" style="margin:20px 0 14px">' +
      btn('start', icon('play', 20) + 'Start dive', 'primary full') +
      '</div>' + safety,
  )
}
let film: import('./film.ts').Film = null,
  stopBroadcast = null,
  retryView: (() => void) | null = null,
  reviewing = false
const touchHints = matchMedia('(pointer:coarse), (max-width:700px)')
let hudPhase = '',
  hudStamp = 0,
  hudPrep = ''
let frame = 0,
  lastFrame = 0,
  acc = 0,
  lastPrompt = '',
  advice = new AscentAdvice(),
  cameraControls = null,
  onAir = null,
  scoreSaved = false,
  simRate = state.rate,
  focusBindings
const input = new SwimInput()
const evenClock = new EvenClock()
const retryButton = (lost = false) => '<button class="primary" id="retryView">' +
  (lost ? 'Retry with lighter graphics' : 'Retry') + '</button>'
const guideExit = () => '<div class="graphicsAlternatives">' +
  btn('instruments', 'Play 10 m in 2D', 'secondary') +
  '<a class="guideExit" href="' + homepage + 'guide/" target="_blank" rel="noopener noreferrer">Browse the field guide ↗</a></div>'
function viewIssue(err: Error, retry: string) {
  const unavailable = /WebGL|browser stopped the 3D view/i.test(err.message)
  const stopped = err.message === 'The browser stopped the 3D view.'
  const message = unavailable
    ? '<p>' + (stopped ? 'The 3D view stopped while loading.' : 'Your browser couldn’t start WebGL 2, even with lighter graphics.') +
      ' You can still play the guided dive using a depth gauge.</p>'
    : '<p>The view didn’t finish loading. Please try again.</p><p class="sub">' + esc(err.message) + '</p>'
  show('compat', '3D view unavailable', message + retry +
    (unavailable ? guideExit() + graphicsDetails(stopped) : ''))
}
function onRetry(reopen: () => void) {
  $('#retryView').onclick = () => {
    close()
    reopen()
  }
}
// A replay, the Arch or a free swim that could not open.
function noView(err: Error, reopen: () => void) {
  viewIssue(err, retryButton())
  onRetry(reopen)
}
// A phone can drop the WebGL context in the background or when memory is
// low. The event doesn't bubble, so capture it for every view in the game.
game.addEventListener('webglcontextlost', () => {
  const lost = (retry: string) => show('compat', '3D view interrupted',
    '<p>Your browser stopped the 3D view. Your logbook and credits are safe.</p>' +
    retry + guideExit() + graphicsDetails(true))
  if (reviewing) {
    const reopen = retryView
    if (stopBroadcast?.(false)) {
      lost(reopen ? retryButton(true) : '')
      if (reopen) onRetry(reopen)
    }
    return
  }
  if (!inplay || !dive) return
  if (dive.finished) {
    if (!scoreSaved) recordDive()
    return
  }
  // Losing the picture isn't the player's effort. Don't charge recovery,
  // and take back what a hidden page has saved for this dive.
  if (charge?.dive === dive) {
    saved.read(state, true)
    state.recovery = owedBefore()
    save()
  }
  dive.intervalSaved = scoreSaved = true
  const retry = guidedRun ? 'guided' : dive.drift ? 'retryFloat' : 'start'
  leave()
  lost(btn(retry, 'Retry with lighter graphics', 'primary'))
}, true)
function setText(id, value) {
  const e = document.getElementById(id)
  if (e && e.textContent !== String(value)) e.textContent = value
}
function setHold(value) {
  if (inplay && value !== held && dive && !dive.drift && !dive.finished) film?.hold(dive, !!value)
  held = value
  if (inplay) $('#thrust')?.classList.toggle('pressed', held)
}
function editAtSurface(code?, toGoal = false) {
  if (!scene || paused || dive.phase !== 'ready' || dive.drift?.returning || dive.changing || scene.framing) return
  powerUp()
  const draft = new SurfacePlan(dive, state)
  if (code || toGoal) {
    if (toGoal) draft.aim(trainingGoal(state.training, dive.code, dive.site))
    else draft.discipline(code)
    if (!draft.changed) return
    // A tour change needs the existing "Switch to training" confirmation.
    if (!dive.drift && !draft.leaveTour) return applyAtSurface(draft)
  }
  planEditor(draft, { show, sheet, select, icon, esc }, plan => {
    if (plan.current !== dive || dive.phase !== 'ready') return
    close()
    if (!dive.drift) return applyAtSurface(plan)
    // The swimmer must reach the equipment before changing what is worn.
    dive.pendingPlan = plan
    freeSwim()
  })
}

async function applyAtSurface(plan) {
  const before = dive
  if (plan.current !== before || before.changing) return
  const change = plan.build()
  if (!change) return
  const { next, changes } = change
  before.changing = true
  powerUp()
  try {
    if (next.pool && !next.sta && state.race !== 'Solo') {
      const { Race } = await import('./race.ts')
      if (dive !== before) return
      next.race = new Race(next, state.race, state.logs)
    }
    // The bottom, line, tags, rival, fins and stroke controller all depend
    // on this plan. Commit the replacement together on the same canvas.
    scene = scene.refit(next)
    dive = next
    Object.assign(state, changes)
    if (scene.state !== state) Object.assign(scene.state, changes)
    if (!next.sta && simRate > 4) simRate = 1
    setText('rate', simRate + '×')
    game.querySelector('.underInfo').textContent =
      (next.opts.mode === 'Competition' ? next.rules.name : next.opts.mode) + ' · ' + next.code + ' · ' + pretty(next.code, next.target)
    game.querySelector('.program')?.remove()
    game.querySelector('.viewfinder')?.remove()
    bindDiveView()
    if (next.code !== before.code || next.target !== before.target || next.e.style !== before.e.style)
      shareBuoy(true, scene.state.view === 2)
    save()
    drawHud()
    onAir()
    const oldItem = before.gear.stowed?.id
    const item = gear.find(g => g.id === next.gear.stowed?.id && g.id !== oldItem)
    const target = next.code + ' · ' + pretty(next.code, next.target)
    const fitting = (before.e.lanyard !== next.e.lanyard ? ' · Lanyard at ' + next.e.lanyard : '') +
      (next.gear.optic !== before.gear.optic || next.gear.clip !== before.gear.clip || next.gear.maskModel !== before.gear.maskModel
        ? next.gear.clip ? ' · Goggles & nose clip' : ' · Mask' : '')
    const summary = plan.retuned ? kitLabel(next.gear, next.e)
      : next.code === 'FIM' && before.code !== 'FIM' ? 'Free immersion' + (item ? ' · Fins on buoy' : '')
        : item ? item.name + (next.pool ? ' left at the wall' : ' clipped to the buoy')
          : target + (plan.fins && oldItem === plan.fins.id ? ' · ' + plan.fins.name : '')
    notify(summary + fitting)
  } catch (error) {
    console.error(error)
    notify('Couldn’t change the dive. Please try again.')
  } finally {
    before.changing = false
  }
}
function freeSwim() {
  if (!scene || dive.phase !== 'ready') return
  powerUp()
  if (dive.drift) {
    dive.drift.returnHome()
  } else {
    activateAudio()
    dive.drift = new SurfaceSwim(dive, scene)
    dive.reclining = false
    scene.reset()
    share('float',dive.site.id,true)
  }
  hudPrep = ''
  drawHud()
}
function powerDown() {
  if (!inplay || paused || dive.finished || dive.changing || sheet.open || held) return
  if (dive.drift) return setHold(!dive.drift.returning)
  const starting=dive.phase==='ready'
  if (dive.phase === 'ready') {
    dive.start(recoveryAt(state.recovery))
    if (state.sound) {
      activateAudio()
      playback.mixer?.cue('tick')
    }
  }
  if(!starting)dive.strokes?.press(dive)
  setHold(true)
}
function powerUp() {
  input.reset()
  if (dive?.drift) dive.drift.turn = 0
  releasePointer()
}
function releasePointer() {
  setHold(input.forward)
  if (dive?.drift) dive.drift.steer(0)
  $('#thrust')?.removeAttribute('data-steer')
}
function turnDive() {
  if (dive.drift) return freeSwim()
  if (dive.phase === 'static') surfaceNow()
  // A press before the wall is only early.
  else if (dive.phase !== 'swim') {
    const before = dive.phase
    dive.requestTurn()
    if (dive.phase !== before || dive.braking) film.take(dive, dive.cycle)
  }
}
function surfaceNow() {
  if (dive.phase !== 'swim' && dive.phase !== 'static') return
  if (dive.emerging == null) dive.emerging = 0
  powerUp()
}
function shareBuoy(replace: boolean, firstPerson: boolean) {
  const { site, code, target, lighting, mode, system } = state
  share('surface', { site, code, target, firstPerson, lighting, mode, system, vwtMono: state.tune?.vwtMono }, replace)
}
// Use the existing subtitle slot. The ordinary toast would cover the
// depth and reserve on a phone precisely when the player changes view.
let cameraTimer: ReturnType<typeof setTimeout>
function cameraNotice(text: string) {
  const label = $('#cameraStatus')
  if (!label) return
  clearTimeout(cameraTimer)
  label.textContent = text
  cameraTimer = setTimeout(() => { label.textContent = '' }, 1600)
}
function setCamera(next = (scene.state.view + 1) % views.length) {
  if (dive?.drift) {
    const swim = dive.drift
    if (swim.returning) return
    swim.eyes = !swim.eyes
    state.view = scene.state.view = swim.eyes ? 2 : swim.view === 2 ? 0 : swim.view
    save()
    scene.pitch = 0
    cameraNotice(swim.eyes ? 'Swimmer’s view' : 'Follow camera')
    drawHud()
    return
  }
  if (scene.state.view !== 3) scene.previousView = scene.state.view
  scene.switchView(next)
  state.view = next
  if (dive.phase === 'ready') {
    shareBuoy(true, next === 2)
    drawHud()
  }
  cameraNotice(views[state.view] + ' camera')
  save()
}
// The dedicated broadcast shortcut has a return address. The camera
// cycle always advances, including when the current view is on air.
function toggleBroadcast() {
  if (scene && !dive.drift) setCamera(scene.state.view === 3 ? scene.previousView ?? 0 : 3)
}
// Two frames later the first is on the screen. A hidden page has no frames.
const painted = () => new Promise<void>(done => {
  setTimeout(done, 120)
  requestAnimationFrame(() => requestAnimationFrame(() => done()))
})
// The browser keeps up again. It holds still once while it builds shaders of
// its own, a few frames after it was asked to paint. Wait 60 ms for that, and
// after it only for two frames in time. A hidden page has no frames.
const steady = () => new Promise<void>(done => {
  let last = performance.now(), since = last, calm = 60, frames = 0
  const end = setTimeout(done, 500)
  requestAnimationFrame(function look() {
    const now = performance.now()
    if (now - last > 30) {
      since = now
      if (frames > 1) calm = 12
    }
    frames++
    last = now
    if (now - since < calm) return requestAnimationFrame(look)
    clearTimeout(end)
    done()
  })
})
async function start(floating = false, firstPerson = false, guided = false, instruments = false) {
  if (inplay) return
  guidedRun = guided
  if (checkingPhone) deviceCheck = new DeviceCheck(performance.now())
  close()
  if (guided) share('first-dive', instruments ? '2d' : 'buoy')
  else if (floating) share('float', state.site)
  else shareBuoy(false, firstPerson || state.view === 2)
  activateAudio()
  inplay = true
  paused = false
  scoreSaved = false
  game.hidden = false
  game.classList.remove('above')
  menu.hidden = true
  $('#world').hidden = true
  const code = state.code,
    site = sceneSite(sites[state.site], snapshot(sites[state.site])),
    e = fittedEvent(events[code], state.tune)
  dive = new Dive({
    code,
    target: state.target,
    site,
    perks: loadout(state, e).perks,
    training: state.training,
    mode: state.mode,
    system: state.system,
    // Teach manual EQ in the lesson without overwriting a saved training preference.
    assist: !guided && state.assist,
  })
  dive.strokes = strokeControl(dive)
  // A second venue link can arrive while the scene modules are loading.
  const session = dive
  game.innerHTML =
    '<div class="loading"><img src="' +
    asset('assets/mark.svg') +
    '" alt="">Preparing ' +
    site.name +
    '…</div>'
  // The browser paints the instruments for the first time under the loading
  // screen, and again with their first numbers before that goes away.
  const cover = game.querySelector('.loading')
  cover.style.zIndex = '9'
  simRate = guided ? 1 : state.rate
  game.insertAdjacentHTML(
    'afterbegin',
    '<div class="shade"></div><div id="hud"' + (guided ? ' class="guided"' : '') + '>' +
      '<div class="diveHead"><div class="row"><img src="' +
      asset('assets/mark.svg') +
      '" width="38" alt="One Breath"><div><strong>' +
      site.name +
      '</strong><small id="cameraStatus" role="status"></small><small id="location">' +
      site.place +
      '</small><small id="swimProgress"></small><small class="underInfo">' +
      (state.mode === 'Competition' ? state.system : state.mode) +
      ' · ' +
      code +
      ' · ' +
      pretty(code, state.target) +
      '</small></div></div>' +
      '<div class="row tools">' +
      photoButton +
      broadcastButton +
      btn('rate', '<span id="rate">' + simRate + '×</span>', 'icon', 'title="Game speed for this dive"') +
      btn('view', icon('camera'), 'icon', 'title="Camera (C)" aria-label="Change camera"') +
      btn('audioGame', '', 'icon', 'aria-label="Sound" aria-keyshortcuts="M"') +
      btn('pause', icon('pause'), 'icon', 'title="Pause (P)" aria-label="Pause"') +
      '</div></div>' +
      '<div id="vitals" role="group" aria-label="Simulated diver">' +
      '<div id="heart" title="Heart rate in beats per minute">' + icon('pulse', 19) +
        '<b id="bpm"></b><span class="rateUnit"> bpm</span></div>' +
      '<div id="lungs" title="Breathing rate in breaths per minute">' + icon('lungs', 18) +
        '<b id="breaths"></b><span class="rateUnit"> breaths/min</span></div>' +
      '<div id="inhaleVolume" hidden>' + icon('lungs', 18) + '<b id="inhaleText"></b></div>' +
      '<div id="strain"></div><div id="burn"></div>' +
      btn('toggleDisplay', '<span>Expert</span>' + icon('down',14), '',
        'id="displayToggle" aria-label="Expert dive display" aria-keyshortcuts="I"') +
      restGauge('nextReserve') + '</div>' +
      '<div class="instruments"><div id="phase" class="label"></div><div id="value"></div><div class="data">' +
      icon('clock', 19) +
      '<b id="timer"></b></div><div class="data speedRow">' +
      icon('water', 19) +
      '<b id="velocity"></b></div>' +
      (dive.pool
        ? '<div class="data"><span id="pressure"></span></div><div id="laneTrim"></div>'
        : '<div id="waterReadout"><div>' + icon('thermo',14) + '<b id="temperature"></b> · <span id="pressure"></span></div>' +
          '<div>' + icon('water',14) + 'Buoyancy <b id="buoyancy"></b></div><strong id="thermocline" hidden>Thermocline</strong></div>') +
      '<div id="airReadout"><span>' + icon('lungs',14) + 'Air <b id="litres"></b></span><span>CO₂ urge <b id="urge"></b></span></div>' +
      '<div id="paceInfo"></div></div>' +
      '<div class="resource"><div class="spread"><b>Reserve</b><b id="costRate"></b><b id="energy"></b></div><div class="bar reserveBar"><i id="gas"></i><span id="lastLengthMark" hidden></span></div>' +
      '<div id="secondaryGauge"><div class="spread"><b id="barName">Pressure</b><b id="barValue"></b></div><div class="bar"><i id="eqMeter"></i></div></div></div>' +
      btn('fill', '<span id="fillText"></span><i id="fillBar"></i>', 'secondary', 'id="mouthfill" aria-keyshortcuts="Q" hidden') +
      '<div id="glideMeter" hidden><div><strong id="glideLabel">Glide</strong><span id="glideValue"></span></div><div class="glideBars"><i></i><i></i><i></i></div></div>' +
      '<div id="ruler"><div id="index"></div></div>' +
      '<div id="prepState"><span></span><b id="prepLabel">Surface preparation</b><time>00:00</time>' +
      btn('firstView', icon('eye', 17) + '<strong id="firstLabel">First person</strong>', 'firstView',
        'aria-keyshortcuts="V" title="Toggle first person (V)"') + '</div>' +
      '<div id="trainer" aria-live="polite"></div><div id="inhale" hidden><i></i></div><div class="command">' +
      btn('thrust', keycap('Space') + '<span id="act"></span>', 'primary', 'id="thrust"') +
      btn('cruise', keycap('G') + '<span id="cruiseLabel">Cruise</span>', 'secondary', 'id="cruise" aria-keyshortcuts="G" hidden') +
      btn('rest', '<span id="restLabel"></span>', 'secondary', 'id="rest" aria-keyshortcuts="R" hidden') +
      btn('snorkel', '<span id="snorkelLabel">Snorkel</span>', 'secondary', 'id="snorkel" aria-keyshortcuts="S" hidden') +
      btn('detach', '<span id="floatLabel"></span>', 'secondary', 'id="detach" hidden') +
      btn('eq', keycap('E', 'eqKey') + '<span id="eqLabel"></span>', 'secondary', 'id="eq"') +
      btn('turn', keycap('T', 'turnKey') + '<span id="turnLabel"></span>', 'secondary', 'id="turn"') +
      '</div>' +
      '<div id="surfaceSignals" hidden></div></div>',
  )
  const hud = $('#hud')
  renderDisplay()
  hud.inert = true
  try {
    const [{ DiveScene, sharedRenderer }, { Film }] = await Promise.all([import('./scene.ts'), import('./film.ts')])
    if (session !== dive) return
    // Opening the driver takes long once the browser is painting.
    if (!instruments) sharedRenderer()
    film = new Film()
    film.track.learning = () => guided || learning(state)
    if (dive.pool && !dive.sta && state.race !== 'Solo') {
      const { Race } = await import('./race.ts')
      if (session !== dive) return
      dive.race = new Race(dive, state.race, state.logs)
    }
    // Let the browser paint the loading screen first. It needs the graphics
    // driver as well, and would wait there behind every shader of the dive.
    await painted()
    if (session !== dive) return
    // The browser builds shaders of its own for the instruments. It has the
    // time while the scene is made. Painted together with the dive, they
    // would hold up the whole queue in the driver.
    hud.style.visibility = 'hidden'
    // A shared viewpoint is local to this attempt. Only an explicit
    // camera change should replace the player's preferred view.
    if (instruments) {
      chart = new InstrumentDive(game, dive)
    } else {
      const next = new DiveScene(game, dive, guided ? { ...state, view: 0 } : firstPerson ? { ...state, view: 2 } : state)
      if (!await next.prepare(() => session === dive)) {
        // Another view may already own the canvas.
        next.opening = false
        next.dispose(true)
        return
      }
      scene = next
      if (firstPerson && state.view !== 2) scene.outsideView = state.view
      if (state.motion && scene.state.view === 0) scene.arrivalTime = 0
    }
  } catch (err) {
    if (session !== dive) return
    console.error(err)
    leave()
    viewIssue(err, btn(guided ? 'guided' : floating === true ? 'retryFloat' : 'start', 'Retry', 'primary'))
    return
  }
  hud.style.visibility = ''
  hud.inert = false
  soundUI()
  const thrust = $('#thrust')
  input.bind(thrust, {
    enabled: () => !paused && !dive.finished && !dive.drift?.returning && !scene?.framing && deck(dive)?.kick !== false,
    press: powerDown,
    release: releasePointer,
    steer(dx) {
      if (!dive.drift) return
      dive.drift.steer(dx)
      const dir = dive.drift.rudder
      const direction = dir > 0.02 ? 'left' : dir < -0.02 ? 'right' : ''
      if (thrust.dataset.steer !== direction) thrust.dataset.steer = direction
    },
  })
  if (scene) bindDiveView()
  if (floating === true) freeSwim()
  frame = requestAnimationFrame(loop)
  focusBindings = new AbortController()
  watchPlay({
    signal: focusBindings.signal,
    active: () => inplay && !paused && !dive.finished,
    timed: () => dive.phase !== 'ready',
    pause,
    releaseKeys() {
      if (dive.drift) dive.drift.turn = 0
      // A captured thumb still owns the stroke during a focus change.
      input.keys.clear()
      if (input.pointer === null || !thrust.hasPointerCapture(input.pointer)) powerUp()
    },
  })
  await steady()
  cover.remove()
  if (session === dive && !chart && lightGraphics()) notify('Lighter graphics active until reload')
}
function bindDiveView() {
  onAir = broadcastDisplay(scene)
  game.querySelector('.broadcastSwitch').onclick = toggleBroadcast
  cameraControls = bindCamera(scene, {
    freeze: () => {
      if (dive.drift) powerUp()
    },
    // Only the non-tracking cameras are recentered during the countdown.
    canMove: () => !!dive.drift || scene.state.view === 0 || dive.phase !== 'count',
    canShoot: () => dive.phase === 'ready' && !paused,
  })
  acc = 0
  lastFrame = performance.now()
  lastPrompt = '!!'
  hudPhase = hudPrep = ''
  const ruler = $('#ruler')
  ruler.replaceChildren($('#index'))
  dive.pacer = state.paceMarker !== false && dive.opts.mode === 'Training' &&
    previousDive(state.logs, { site: dive.site.id, code: dive.code, target: dive.target,
      system: dive.rules.name, assist: dive.assist, kit: dive.gear }, -1, true)
  for (let i = 0; i <= 10; i++)
    ruler.insertAdjacentHTML('beforeend', '<span style="top:' + i * 10 + '%">' +
      (i % 2 ? '' : dive.sta ? clock((dive.target * i) / 10) : Math.round((dive.target * i) / 10)) +
      '</span>')
  const band = dive.thermal
  if (dive.pacer) ruler.insertAdjacentHTML('beforeend', '<b id="paceMarkerTick" hidden></b>')
  if (band && band.top < dive.target) {
    const mark = document.createElement('i')
    mark.className = 'thermalBand' + (band.change > 0 ? ' warm' : '')
    mark.style.top = (100 * band.top) / dive.target + '%'
    mark.style.bottom = Math.max(0, 100 * (1 - band.bottom / dive.target)) + '%'
    ruler.append(mark)
  }
}
// What a hidden page saved for a dive that may still go on.
let charge: { dive: Dive, before, after } = null
const owedBefore = () => charge?.dive === dive && JSON.stringify(charge.after) === JSON.stringify(state.recovery)
  ? charge.before : state.recovery
// The interval begins on surfacing, before judging or the results animation.
// Page exit mid-dive also saves the work so a reload cannot erase it.
function saveRecovery(leavingPage = false) {
  if (!inplay || !dive || dive.intervalSaved || !(dive.t > 0)) return
  const before = owedBefore()
  state.recovery = moreTired(state.recovery, afterDive(dive))
  charge = { dive, before, after: state.recovery }
  // A page restored from browser history may resume its paused dive, and
  // another tab may have saved one of its own since this page last wrote.
  if (leavingPage) {
    // A damaged save must stay exactly as it was found.
    if (savingPaused()) return
    try { if (keepRecovery(localStorage, key, state.recovery)) return } catch {}
  } else dive.intervalSaved = true
  save()
}
watchRest({
  key,
  keep(gone) {
    if (inplay && dive?.finished && !scoreSaved) return recordDive()
    if (inplay && !scoreSaved && underWay(dive)) {
      if (gone) logAbandoned()
      else unfinished.keep(abandonedLog(dive, state))
    }
    saveRecovery(true)
  },
  read() {
    unfinished.drop()
    syncTabs()
  },
})

function restGauge(id) {
  return '<section class="restGauge" id="' + id + '" hidden aria-label="Game recovery">' +
    '<div class="spread"><b></b><span></span></div><div class="bar"><i></i></div><small hidden></small></section>'
}
function showReserve(gauge, rest, locked = false) {
  const { energy, remaining } = rest
  const load = Math.round((rest.load || 0) * 100)
  const stamp = energy + '/' + remaining + '/' + locked + '/' + load
  if (gauge.dataset.reading === stamp) return
  gauge.dataset.reading = stamp
  gauge.hidden = false
  gauge.classList.toggle('low', energy < 35)
  gauge.querySelector('b').textContent = energy + '% reserve'
  gauge.querySelector('span').textContent = locked ? 'At start' : remaining ? 'Full in ' + clock(remaining) : 'Fully rested'
  gauge.querySelector('i').style.width = energy + '%'
  const carry = gauge.querySelector('small')
  carry.hidden = !load
  carry.textContent = 'Starting effort · ' + load + '%'
}
function resultRecovery() {
  const gauge = $('#resultReserve')
  if (!gauge) return
  // The gauge keeps filling at the surface, so the button always works.
  const guidance = $('#repeatStatus')
  const log = state.logs[0], { code } = log
  const advance = onward(log, state.tour < 0)
  const target = advance ? log.training.next : log.target
  const label = advance ? 'For ' + pretty(code, target) :
    log.training.next < target ? 'To retry ' + pretty(code, target) : 'Repeat target'
  const needed = reserveNeeded(state.logs, code, target, state.training)
  const note = repeatNote(log, log.training.next)
  const update = () => {
    const rest = recoveryAt(state.recovery)
    if (gauge.isConnected) {
      showReserve(gauge, rest)
      const wait = restUntil(state.recovery, needed)
      const text = note ? note : wait ? label + ' · ' + needed + '% in ' + clock(wait) :
        advance || log.training.next < target ? label + ' · ' + needed + '% reserve ready' :
        'Repeat target reached · ' + needed + '% reserve'
      if (guidance && guidance.textContent !== text) guidance.textContent = text
      $('[data-do="restSwim"]').hidden = restUntil(state.recovery, needed) < 45
    }
    if (!gauge.isConnected || !rest.remaining) clearInterval(recoveryTimer)
  }
  clearInterval(recoveryTimer)
  recoveryTimer = setInterval(update, 500)
  update()
}

function loop(ts) {
  const display = scene ?? chart
  if (!inplay || paused || !display) return
  // Exit, rescue and signal animations can render and return early.
  deviceCheck?.observe(ts, dive, !!dive.drift, state.sound && !silentPreview, playback.waiting, playback.clockTime)
  const elapsed = Math.max(0, (ts - lastFrame) / 1000),
    dt = Math.min(0.16, elapsed)
  lastFrame = ts
  if (dive.phase === 'ready' && !scene?.framing) {
    advanceRest(dive, dt)
    prepareDiver(dive, dt)
    breathe(dive, dt)
  }
  if (dive.drift && dt > 0 && !scene.framing && modal !== 'surfacePlan') {
    const s = dive.drift
    scene.yaw = s.advance(dt, held, scene.yaw)
    if (s.done) {
      dive.drift = null
      if (dive.pool) {
        dive.snorkeling = false
        dive.snorkel = 0
      }
      powerUp()
      scene.reset()
      hudPrep = ''
      shareBuoy(true, scene.state.view === 2)
      if (dive.pendingPlan) applyAtSurface(dive.pendingPlan)
    }
  }
  const atSurface = dive.phase === 'ready' || dive.phase === 'count' || dive.phase === 'protocol'
  const { shot, returning, jumping } = waterline(dive)
  const entry = !dive.finished && shot > 0
  // Start lining up the judging view while there is still time to
  // travel a short arc. Waiting until the lift whips the camera around.
  if (scene && ((dive.phase === 'count' && scene.state.view !== 0) || (returning && dive.phase !== 'protocol'))) {
    if (!dive.finished) scene.recenter(dt, returning)
  } else cameraControls?.settleGaze(dt)
  const ramp = !dive.pool && !dive.up && !dive.sled ? smooth((dive.t-3.35)/1.6) : 1
  const pace = atSurface || entry ? 1 : 1+(simRate-1)*ramp
  // Accept an early Surface during the jump. Finish entering the water
  // before the diver can turn up again.
  if (dive.emerging != null && !jumping) {
    // Finish the rise before starting the independent judging clock.
    dive.emerging += dt
    dive.exitBlend = smooth(dive.emerging / 0.95)
    if (dive.exitBlend < 1) {
      $('#trainer').textContent = 'Surfacing'
      display.render(dt)
      frame = requestAnimationFrame(loop)
      return
    }
    dive.emerging = null
    acc = 0
    dive.turn()
    powerUp()
  }
  if (dive.finished && dive.surfaceAccepted) {
    // Keep the scored time fixed while the avatar finishes the gesture.
    const { clip, mask, sign, voice } = signals(dive.maskAt, dive.signalAt, dive.deadline, dive.rules, dive.clipAt)
    const wait = (dive.rules.handOnly ? sign : voice) - dive.surfaceTime
    dive.presentation = (dive.presentation || 0) + dt
    if (dive.presentation < wait + afterword(dive.opts.mode)) {
      const speak = !dive.rules.handOnly && dive.presentation >= wait
      $('#surfaceSignals').hidden = true
      $('#hud').classList.add('presenting')
      const elapsed = dive.surfaceTime + dive.presentation
      const caption = speak ? '“I’m OK”' : elapsed >= sign ? 'OK signal'
        : elapsed >= mask + .72 ? (dive.gear.clip ? 'Face clear' : 'Mask off')
          : elapsed >= clip + .57 ? 'Nose clip off' : 'Surface protocol'
      if (caption !== lastPrompt) {
        $('#trainer').textContent = lastPrompt = caption
        if (speak && state.sound) playback.mixer?.confirm()
      }
      display.render(dt)
      frame = requestAnimationFrame(loop)
      return
    }
  }
  // The countdown and the judge clock use elapsed time even on a slow
  // render frame. The entry starts at zero and never inherits overshoot.
  if (dive.phase === 'count') {
    const remaining = Math.min(dive.count, elapsed)
    breathe(dive, remaining)
    if (dive.strokes) dive.strokes.tick(dive, remaining, held)
    else dive.tick(remaining, held)
    acc = 0
  } else if (dive.phase === 'protocol') acc += Math.min(dive.rules.seconds + 1, elapsed)
  else if (dive.phase !== 'ready') acc += dt * pace
  while (acc >= tick && !dive.finished) {
    const before = dive.phase
    evenClock.note(dive)
    dive.playRate = pace
    if (dive.strokes) dive.strokes.tick(dive, tick, held)
    else dive.tick(tick, held)
    // A plate or wall touch may fit entirely between two display frames.
    if (before !== dive.phase || dive.earlyTurn || (dive.pool && !dive.sta && dive.pushTime < .9) ||
      (dive.blockStart && dive.t <= block.kick))
      film.take(dive, dive.cycle)
    acc -= tick
    if (dive.phase === 'protocol' && before !== dive.phase) {
      powerUp()
      acc = 0
    }
    if (jumping && dive.emerging != null && dive.t >= block.level) break
  }
  // Lift the head out before the judging clock, as for a player's own stop.
  if (dive.gaveInAt != null) surfaceNow()
  if (dive.phase === 'protocol' || dive.finished) saveRecovery()
  if (dive.blackout || dive.intervention) {
    if (dive.rescueAt == null) {
      dive.rescueAt=ts
      display.rescue = new Rescue(dive)
      powerUp()
      playback.mute()
      $('#hud').hidden=true
      const message = dive.blackout ? 'Blackout' : 'Dive stopped'
      const response = display.rescue.onBlock ? 'The attempt ends on the starting block.' :
        'The safety diver brings ' + (dive.sta || dive.pool ? 'your diver to the air' : 'your diver up') + '.'
      game.insertAdjacentHTML('beforeend','<div id="intervention" role="status"><div><b>' +
        message + '</b><span>' + response + '</span></div></div>')
    }
    display.rescue.step(dt)
    if (!display.rescue.done) {
      display.render(dt)
      frame=requestAnimationFrame(loop)
      return
    }
    if(!scoreSaved) recordDive()
    return
  }
  if (!scene?.framing) beatPhase(dive, dt)
  if (state.sound) {
    const mixer = playback.mixer
    for (const evt of dive.events) mixer?.cue(evt)
    mixer?.update(dive, state.alarm ?? 10, display.time)
  }
  dive.events.length = 0
  // Freeze the water, shoulder motion and light as well as the swim
  // path. A photograph should match the instant the player framed.
  evenClock.draw(dive, acc, () => display.render(scene?.framing && dive.drift ? 0 : dt))
  onAir?.()
  if (!dive.drift) film.take(dive, dive.cycle, scene)
  if (dive.finished) {
    if (!scoreSaved) recordDive()
    return
  }
  $('#heart').classList.toggle('beat', dive.heartPhase < 0.16)
  // The camera and mesh follow the display clock. The instruments can skip a
  // redundant repaint on fast displays. Never delay a phase or judge input.
  if (dive.phase === 'ready') {
    const stamp = Math.floor(display.time * (dive.drift ? 8 : 1)) + '/' + simRate + '/' + touchHints.matches
    if (stamp !== hudPrep) {
      drawHud()
      hudPrep = stamp
    }
  } else if (dive.phase !== hudPhase || ts - hudStamp >= 15 || dive.phase === 'protocol') {
    drawHud()
    hudStamp = ts
  }
  hudPhase = dive.phase
  frame = requestAnimationFrame(loop)
}
// The HUD is drawn many times a second. Rewriting hidden, disabled or
// aria-pressed, even with the same value, can notify attribute observers.
// Forced toggleAttribute only mutates when the attribute changes.
function setPressed(button: Element, pressed: boolean) {
  const value = String(pressed)
  if (button.getAttribute('aria-pressed') !== value) button.setAttribute('aria-pressed', value)
}
function glideMeter(d) {
  const g = d.strokes
  if (!g?.training) return
  const meter = $('#glideMeter')
  const show = ['up', 'down', 'swim'].includes(d.phase) && d.t > 2.2 && !platePivot(d)
  meter.toggleAttribute('hidden', !show)
  if (!show) return
  const moving = g.distance > 0
  const reading = moving ? g.distance : g.best
  const target = g.marks[g.level] ?? g.marks[2]
  const pull = d.code === 'FIM' ? pullReadout(d, g) : undefined
  meter.classList.toggle('pullCue', !!pull && d.deepEvent && d.phase === 'down')
  setText('glideLabel', pull?.label ?? (moving ? 'Glide' : g.best ? 'Best glide' : 'Glide goal'))
  setText('glideValue', pull?.value ?? (reading ? (Math.floor(reading * 10) / 10).toFixed(1) : target) + ' m')
  meter.classList.toggle('coasting', pull?.lit ?? moving)
  meter.classList.toggle('complete', g.level === 3)
  const bars = meter.lastElementChild.children
  for (let i = 0; i < 3; i++) {
    const start = g.marks[i - 1] || 0
    const amount = clamp((Math.max(reading, g.best) - start) / (g.marks[i] - start))
    const width = Math.round(amount * 100) + '%'
    if (bars[i].style.getPropertyValue('--fill') !== width) bars[i].style.setProperty('--fill', width)
  }
  return pull
}
function platePivot(d: Dive) {
  return d.up && d.tag && !d.sled && turnAge(d) < 1.68 && !d.sinking && !d.atBottomStop
}
function drawVitals(d) {
  showExposure(game.querySelector('.shade'), d, scene?.state.view ?? 0, state.motion)
  const breaths = breathingRate(d, (scene ?? chart).time)
  const holding = breaths == null && d.phase !== 'count'
  setText('bpm', Math.round(d.bpm) + '')
  $('#inhaleVolume').toggleAttribute('hidden', d.phase !== 'count')
  if (d.phase === 'count') setText('inhaleText', litres(d.lungVolume) + ' / ' + d.breath.capacity.toFixed(1) + ' L')
  $('#airReadout').toggleAttribute('hidden', !holding)
  if (holding) {
    setText('litres', litres(d.lungVolume))
    setText('urge', urgeLabel(d.urge))
    $('#urge').classList.toggle('gold', d.urge >= 0.72)
  }
  $('#lungs').toggleAttribute('hidden', breaths == null)
  if (breaths != null) setText('breaths', breaths + '')
  $('#strain').toggleAttribute('hidden', !holding)
  $('#burn').toggleAttribute('hidden', !holding)
  $('#costRate').toggleAttribute('hidden', !holding)
  if (holding) {
    setText('strain', stateLabel(d))
    const cost = '−' + d.burn.toFixed(2) + '/s'
    setText('burn', cost)
    setText('costRate', cost)
    $('#strain').classList.toggle('gold', d.ears >= 1 || d.tension > 0.44 || !!focusLabel(d.haze))
  }
}
function drawHud() {
  const d = dive,
    phase = d.phase,
    sta = d.sta,
    pool = d.pool,
    wall = phase === 'wall',
    plate = phase === 'plate',
    ready = phase === 'ready',
    count = phase === 'count',
    protocol = phase === 'protocol'
  if (ready) {
    const rest = recoveryAt(state.recovery)
    d.energy = rest.energy
    d.fatigue = 1 - rest.energy / 100
    if (rest.remaining || !$('#nextReserve').hidden) showReserve($('#nextReserve'), rest)
  } else if (count && d.restOwed) {
    showReserve($('#nextReserve'), { energy: d.entryReserve, remaining: d.restOwed, load: d.entryLoad }, true)
  }
  const e = d.e,
    eqWarn = d.ears > 0.61,
    eqStop = d.ears >= 1,
    speed = Number(Math.abs(d.v)).toFixed(2)
  const lift = Math.round(d.buoyancy * 10) / 10
  const turning = platePivot(d)
  const rising = d.up && !d.hauled && !turning && lift > 0 && (d.lineReleased || d.drive < 0.18) && d.v < -0.05
  const phaseNames = {
    ready: d.blockStart && !d.drift ? 'On the block' : pool ? 'At the wall' : 'On the line',
    count: d.blockStart ? 'Start horn' : 'Official top',
    down: d.automatic
      ? 'Sled descent'
      : d.entering ? 'Duck dive' : d.b > 0.08 && d.v > 0.4 && d.drive < 0.16
        ? 'Freefall'
        : d.drive < 0.2 && d.v > 0.2
          ? 'Glide'
          : 'Descent',
    plate: 'Bottom plate',
    up: d.atBottomStop ? (d.rig.onFloor ? d.rig.stop : 'Lanyard taut') :
      d.sinking ? 'Sinking' : turning ? 'Turn · tag' : d.code === 'NLT' ? 'Lift bag ascent' :
      d.code === 'SKA' ? 'Team haul' : rising ? 'Buoyant glide' : d.tag ? 'Ascent · tag' : 'Ascent',
    swim: 'Length ' + (d.laps + 1),
    wall: d.sprint ? 'Recovery' : 'Wall turn',
    static: 'Static',
    protocol: 'Surface',
  }
  setText('phase', d.earlyTurn && turnAge(d) < 1.26 ? 'Early turn' : phaseNames[phase])
  drawVitals(d)
  const pull = glideMeter(d)
  setText('timer', d.sprint ? raceClock(d.t) : clock(d.t))
  setText('velocity', speed + ' m/s' + (d.sinking ? ' ↓' : ''))
  setText(
    'pressure',
    pool
      ? sta
        ? 'Checks every 25 s'
        : 'Lap ' + (d.laps + 1) + ' of ' + Math.ceil(d.target / 50)
      : d.pressure.toFixed(1) + ' bar',
  )
  if (!pool) {
    setText('temperature', d.temperature.toFixed(1) + ' °C')
    setText('buoyancy', forceLabel(lift) + ' N' + (lift > 0 ? ' ↑' : lift < 0 ? ' ↓' : ''))
    $('#buoyancy').classList.toggle('positive', lift > 0)
    $('#buoyancy').classList.toggle('negative', lift < 0)
    $('#thermocline').toggleAttribute('hidden', !d.inThermocline)
    $('#waterReadout').classList.toggle('warm', d.thermal?.change > 0)
    setText('paceInfo', layerName(d.site, d.depth))
  }
  const launching = d.blockStart && phase === 'swim' && d.t < block.kick
  if (pool) setText('laneTrim', d.lane && d.phase === 'swim' && !launching
    ? pitchLabel(d.lane.pitch) + ' · ' + forceLabel(lift) + ' N' : '')
  if (d.race) {
    const delta = d.d - d.race.ghost.d
    setText(
      'paceInfo',
      ready || count || protocol
        ? d.race.name + ' · ' + raceClock(d.race.time)
        : d.t > d.race.time
          ? 'Pacer finished'
          : Math.abs(delta) < 0.1
            ? 'Level with pacer'
            : Math.abs(delta).toFixed(1) + ' m ' + (delta > 0 ? 'ahead' : 'behind'),
    )
  } else if (pool) setText('paceInfo', '')
  setText('rate', (protocol || count ? 1 : simRate) + '×')
  const rateButton = $('#rate').parentElement
  rateButton.toggleAttribute('disabled', protocol || count)
  // A player who simplifies the menu mid-dive must still be able
  // to see the accelerated clock and get back to real time.
  rateButton.classList.toggle('accelerated', simRate > 1)
  const resetRate = !fullControls && simRate > 1
  const rateLabel = resetRate ? 'Return to real time' : 'Game speed for this dive'
  if (rateButton.title !== rateLabel) rateButton.title = rateLabel
  const value = sta ? clock(d.t) : (d.entering ? '0.0' : distanceText(d)) + '<small> m</small>'
  if ($('#value').innerHTML !== value) $('#value').innerHTML = value
  setText('energy', Math.ceil(d.energy) + '%')
  $('#gas').style.width = d.energy + '%'
  const mark = $('#lastLengthMark')
  const hideMark = !d.recover
  if (mark.hidden !== hideMark) {
    mark.hidden = hideMark
    if (d.recover) mark.style.left = clamp(d.raceEffort.lastCost, 0, 100) + '%'
  }
  const stopSwim = (phase === 'swim' || sta) && d.returnCue
  const turnWarning = !d.eqLocked && (d.lowDescentReserve || stopSwim === 2)
  $('#gas').style.background = d.energy < 18 ? '#ff9078' : turnWarning || d.energy < 32 ? '#ffda78' : ''
  $('#index').style.top = clamp((sta ? d.t : d.d) / d.target) * 100 + '%'
  if (d.pacer) {
    const marker = $('#paceMarkerTick')
    marker.toggleAttribute('hidden', ready || count || protocol)
    if (!marker.hidden) {
      const sample = paceAt(d.pacer, d.t)
      marker.style.top = clamp(sample.depth / d.target) * 100 + '%'
      if (marker.textContent !== sample.label) marker.textContent = sample.label
    }
  }
  const ears = phase === 'down' && !d.braking
  $('#secondaryGauge').toggleAttribute('hidden', protocol || ready || count || launching || (guidedRun && !ears))
  const charge = $('#mouthfill')
  const locked = d.eqLocked
  $('#hud').classList.toggle('turnWarning', locked || turnWarning)
  const cue = d.fillCue
  const gauge = equalizeHint(d, touchHints.matches, simRate)
  const chargeNow = !turnWarning && (cue === 'ready' || cue === 'closing')
  const closing = chargeNow && cue === 'closing'
  const fillAction = closing ? 'Charge now' : cue === 'early' ? 'Charge early' : 'Charge mouthfill'
  charge.toggleAttribute('hidden', !d.deepEvent || !ears)
  if (!charge.hidden) {
    const used = d.fillTime != null
    charge.toggleAttribute('disabled', !cue)
    charge.classList.toggle('available', chargeNow)
    charge.classList.toggle('closing', closing)
    charge.classList.toggle('empty', locked)
    charge.classList.toggle('low', used && !d.fillEmpty && d.mouthfill <= 0.2)
    setText('fillText', used ? 'Mouthfill · ' + d.fillPercent + '%' :
      locked ? 'Mouthfill missed' : eqStop ? 'Equalize first' : cue
      ? (touchHints.matches ? '' : 'Q · ') + fillAction : 'Mouthfill · ' + d.eqProgress + '/2 EQ')
    // Unlock progress is not a charge. Keep the bar empty until the player fills it.
    $('#fillBar').style.width = (100 * d.mouthfill) + '%'
  }
  const braced = plate && !d.sled
  const highEffort = d.up && d.fitness?.sustained > 0 && d.load > .72
  const gain = d.recover ? Math.max(0, d.energy - d.raceEffort.arrivalReserve) : 0
  setText('barName', sta ? 'Focus' : ears ? 'Equalization' : d.recover ? 'Restored' : braced ? 'Grip load' : 'Effort')
  const level = sta ? d.focus : ears ? d.ears : d.recover ? gain / Math.max(1, d.entryReserve - d.raceEffort.arrivalReserve) :
    braced ? Math.abs(d.braceLoad) : d.load
  setText(
    'barValue',
    sta
      ? d.check > 0
        ? 'Check'
        : absFocus(d)
          ? 'Steady'
          : 'Drift'
      : ears
        ? locked ? 'Locked' : d.assist
          ? 'Auto'
          : eqWarn
            ? turnWarning ? 'High' : chargeNow ? 'Charge' : 'EQ now'
            : 'Clear'
        : d.recover ? '+' + Math.round(gain) + ' pts' : Math.floor(clamp(level) * 100) + '%',
  )
  $('#eqMeter').style.width = clamp(level) * 100 + '%'
  $('#eqMeter').style.background = eqStop ? '#ff927c' : eqWarn || highEffort || (sta && !absFocus(d)) ? '#ffcf69' : ''
  const eq = $('#eq'),
    turn = $('#turn'),
    push = $('#thrust')
  const stroking = d.strokes && d.cycle < d.strokes.until && d.phase === d.strokes.leg
  push.classList.toggle('stroking', !!stroking)
  const away = d.drift
  const tired = ready && !away && restAdvice(state.recovery, state.logs, d.code, d.target, Date.now(), state.training)
  $('#hud').classList.toggle('tired', !!tired)
  setText(
    'act',
    away
      ? 'Swim'
      : ready
        ? tired ? tired.start : 'Take one breath'
        : count
          ? (d.blockStart ? 'Horn in ' : 'Official top in ') + Math.ceil(d.count)
          : d.automatic
            ? d.code === 'SKA' ? 'Stone' : 'Sled'
            : e.action,
  )
  setText('eqKey', pool && !sta ? 'S' : 'E')
  setText('turnKey', sta ? 'S' : 'T')
  setText('eqLabel', sta ? 'Respond' : pool ? 'Surface' : locked ? 'EQ locked' : d.assist ? 'Auto EQ' : 'Equalize')
  setText(
    'turnLabel',
    sta ? 'Surface' : pool ? (d.sprint ? 'Push off' : 'Turn') :
      d.turnPending || d.tagQueued ? 'Turn queued' : plate || d.canQueueTag ? 'Tag & turn' : 'Turn early',
  )
  $('#hud').classList.toggle('drifting',!!away)
  $('#hud').classList.toggle('filling', d.deepEvent)
  const lens = $('#hud [data-do=view]')
  const lensLabel = away ? (away.eyes ? 'Follow swimmer' : 'Swimmer’s view') : 'Change camera'
  if (lens.getAttribute('aria-label') !== lensLabel) {
    lens.setAttribute('aria-label', lensLabel)
    lens.title = lensLabel + ' (C)'
    lens.innerHTML = icon(away && !away.eyes ? 'eye' : 'camera')
  }
  lens.toggleAttribute('hidden', !!away?.returning)
  $('#detach').toggleAttribute('hidden', !ready)
  const cruise = $('#cruise')
  cruise.toggleAttribute('hidden', !away || !!away.returning)
  if (!cruise.hidden) {
    setPressed(cruise, away.cruise)
    setText('cruiseLabel', away.cruise ? 'Stop' : 'Cruise')
  }
  $('#snorkel').toggleAttribute('hidden', !ready || (pool && !away) || !!away?.returning)
  setPressed($('#snorkel'), !!d.snorkeling)
  setText('snorkelLabel', d.snorkeling ? 'Head up' : 'Snorkel')
  $('#rest').toggleAttribute('hidden', !ready || !!away || (pool && !tired))
  setPressed($('#rest'), !!d.reclining)
  setText('restLabel', tired ? tired.rest : d.reclining ? 'Sit up' : 'Recline')
  $('#detach').toggleAttribute('disabled', !!away?.returning)
  setText('floatLabel', away ? (away.returning ? 'Returning…' : pool ? 'Back to start' : 'Back to buoy') : pool ? 'Free swim' : 'Leave buoy')
  // Fixed places through the whole dive. What can't be used now is only dimmed.
  const usable = deck(d)
  push.toggleAttribute('hidden', away ? !!away.returning : protocol)
  push.classList.toggle('off', !!usable && !usable.kick)
  const inhale = $('#inhale')
  inhale.toggleAttribute('hidden', !count)
  if (count) inhale.firstElementChild.style.transform = 'scaleX(' + smooth(1 - d.count / 2.56) + ')'
  eq.toggleAttribute('hidden', !usable)
  turn.toggleAttribute('hidden', !usable)
  eq.toggleAttribute('disabled', !usable?.eq)
  turn.toggleAttribute('disabled', !usable?.turn)
  const surfaceWarning = turnWarning && pool && !sta
  eq.classList.toggle('alert', !eq.disabled && (surfaceWarning || (!turnWarning && !chargeNow && (eqWarn || d.check > 0))))
  turn.classList.toggle('alert', plate || (d.canQueueTag && !(guidedRun && eqWarn)) || wall || locked || (turnWarning && !surfaceWarning))
  let title = '',
    hint = ''
  if (ready) {
    const counter = $('#prepState time'),
      elapsed = clock((scene ?? chart).time)
    setText('prepLabel', d.blockStart && !away ? 'On the block' : 'Surface preparation')
    setText('firstLabel', scene?.state.view === 2 ? views[scene.outsideView] + ' camera' : 'First person')
    if (counter.textContent !== elapsed) counter.textContent = elapsed
    title = e.name + ' · ' + pretty(d.code, d.target)
    hint = sta
      ? 'Hold focus near the middle. Breathe normally.'
      : pool
        ? d.target > 50
          ? 'Hold Space to swim. Press T at the wall.'
          : 'Hold Space to swim to the target.'
        : d.sled
          ? 'Ride the ' +
            (d.code === 'SKA' ? 'stone.' : 'sled.') +
            (d.assist ? '' : ' Tap E to equalize.') +
            (d.code === 'VWT' ? ' Tag, then kick up in your ' + returnBlade(d.gear).toLowerCase() + '.' : ' Take the tag at the plate.')
          : (d.code === 'CNF' ? 'Tap Stroke for a pull and kick. Hold to repeat.' :
            d.code === 'FIM' ? 'Tap Pull, glide, then tap again while you still move. Or just hold.' :
            'After the countdown, tap or hold to swim.') + (d.assist ? '' : ' Tap E to equalize.')
  } else if (count) {
    title = d.count <= 2.56 ? 'Final breath' : d.blockStart ? 'On the block' :
      d.snorkel && d.count <= snorkelLead(d.snorkel) ? 'Lift head · release snorkel' : 'Surface preparation'
    hint = d.strokes?.queued ? 'First stroke queued' : 'Breathe normally. Only your diver holds their breath.'
  } else if (protocol) {
    title = d.rules.name + ' · Surface protocol'
    hint = d.rules.handOnly ? 'Show ' + (d.opts.mode === 'Training' ? 'your safety buddy' : 'the judge') + ' the OK hand signal.' :
      [d.gear.clip ? (d.clipAt == null ? 'Remove the nose clip.' : 'Lift off the goggles.') : 'Remove your diver’s mask.',
        'Give the OK hand signal.', 'Confirm with “I’m OK”.'][d.protocol]
    $('#surfaceSignals').toggleAttribute('hidden', false)
    if (!$('#signalTime'))
      $('#surfaceSignals').innerHTML =
        '<strong id="signalTime"></strong><div class="signalButtons">' +
        (d.rules.handOnly ? ['Show OK'] : [d.gear.clip ? '<span id="faceAction">Nose clip</span>' : 'Remove mask', 'Show OK', 'Say “I’m OK”'])
          .map((x, i) => btn('signal.' + i, keycap(i + 1) + x, 'secondary'))
          .join('') +
        '</div>'
    if (d.gear.clip && !d.rules.handOnly) setText('faceAction', d.clipAt == null ? 'Nose clip' : 'Goggles')
    setText('signalTime', Math.max(0, d.deadline).toFixed(1) + ' s')
    $('#surfaceSignals')
      .querySelectorAll('button')
      .forEach((b, i) => {
        b.toggleAttribute('disabled', i < d.protocol)
        b.classList.toggle('alert', d.protocol === i)
      })
  } else if (d.tagQueued || (d.canQueueTag && !eqWarn)) {
    title = d.tagQueued ? 'Turn queued' : 'Plate in reach'
    hint = d.tagQueued ? 'Hold Kick to drive out of the turn.' :
      touchHints.matches ? 'Tap Tag & turn now for a smooth exit.' : 'Press T to turn on contact.'
  } else if (plate) {
    const late = d.plateDelay > 1
    title = d.plateRemaining < 4 ? 'Safety team alerted' : late ? 'Turn overdue' : 'Take the tag'
    hint = (touchHints.matches ? 'Tap Tag & turn.' : 'Press T to turn and ascend.') +
      (late ? ' Waiting costs extra reserve.' : braced && level > .25 ? ' Holding the line costs reserve.' : '')
  } else if (wall) {
    if (d.raceEffort) {
      const cost = Math.round(d.raceEffort.lastCost)
      title = '50 m in ' + d.raceEffort.lastLength.toFixed(2) + ' s'
      hint = 'Spent ' + cost + ' pts last length · ' + Math.ceil(d.energy) + ' now · Wall ' +
        Math.max(0, d.t - d.wallTouch).toFixed(1) + ' s. Press T to push off.'
    } else {
      title = 'Wall turn'
      hint = 'Press T for the next length.'
    }
  } else if (launching || (d.blockStart && d.emerging != null)) {
    title = d.emerging != null ? 'Surfacing after entry' : d.t < block.entry ? 'Go · Block start' : 'Streamline'
    hint = d.emerging != null ? '' : 'Hold Space to sprint.'
  } else if (phase === 'swim' && d.pushTime < .86) {
    title = d.pushTime < 0 ? (d.laps && !d.sprint ? 'Tuck and pivot' : 'Set at the wall')
      : d.pushTime < .4 ? 'Push off' : 'Glide'
    hint = d.sprint ? 'Hold Space to sprint.' :
      held || d.strokes?.until > d.cycle ? 'First stroke queued' : 'Let the push carry you into the lane.'
  } else if (d.lineReleased) {
    title = d.energy < 16 ? 'Low reserve' : 'Line released'
    hint = lift <= 0 ? 'Coasting on momentum. Safety team standing by.'
      : 'Gliding to the buoy. ' + d.rules.name + ' surface protocol next.'
  } else if (d.up && d.gaveInAt != null && d.t - d.turnAt < 3) {
    title = 'Your diver turned to breathe'
    hint = advice.swim(d, ' all the way up')
  } else if (d.earlyTurn && !d.sled && turnAge(d) < 1.12) {
    title = 'Turning on the line'
    hint = held || d.strokes?.queued || d.strokes?.until > d.cycle ? 'First stroke queued' :
      'Tap ' + e.action + ' to queue the first ascent stroke.'
  } else if (turning && d.energy >= 16) {
    title = d.code === 'FIM' ? 'Turning to the line' : 'Turning at the plate'
    const action = e.action.toLowerCase()
    hint = d.strokes?.until > d.cycle && d.strokes.leg === 'up' ? 'First ' + action + ' queued' :
      held ? 'Driving out of the turn' : 'Tap ' + e.action + ' to begin the ascent.'
  } else if (stopSwim && !(d.check > 0)) {
    title = titleOf(stopSwim === 2 ? call.surfaceNow : call.surfaceSoon)
    hint = stopSwim === 2 ? 'Press S to surface.' + (d.beginner && !d.pushedOn ? ' Your diver can’t hold on.' : '') :
      'The reserve won’t last to ' + pretty(d.code, d.target) + '. Surface soon.'
  } else if (sta) {
    title =
      d.check > 0
        ? 'Judge check · ' + Math.ceil((d.check / Math.max(1, simRate)) * 10) / 10 + ' s'
        : 'Keep focus in the middle'
    hint =
      d.check > 0
        ? 'Press E to respond.'
        : d.focus < 0.42
          ? 'Hold Space to raise focus.'
          : d.focus > 0.58
            ? 'Release Space to settle.'
            : 'Keep using short presses.'
  } else if (locked) {
    const left = Math.max(1, Math.ceil((4.5 - d.stress) / simRate))
    title = d.fillEmpty ? 'Mouthfill empty' : 'Mouthfill missed'
    hint = (touchHints.matches ? 'Tap Turn early.' : 'Press T to turn early.') +
      ' Automatic turn in ' + left + ' s.'
  } else if (turnWarning) {
    const late = d.energy < d.returnCost
    title = titleOf(late ? call.tooLate : call.turnNow)
    hint = late ? 'Press T to turn early. The way back already takes more than you have.' :
      d.beginner && !d.pushedOn && !d.automatic ? 'Press T, or the urge to breathe will turn your diver.' :
        'Press T to turn early. There is just enough to get back.'
  } else if (gauge) {
    ({ title, hint } = gauge)
  } else if (ears && d.returnCue) {
    title = titleOf(d.target > (d.fitness?.familiar ?? Infinity) ? call.breathe : call.turnSoon)
    hint = 'Turn soon. The way up will need most of your reserve.'
  } else if (cue === 'early' && d.opts.mode === 'Training') {
    title = 'Mouthfill unlocked'
    hint = 'Save your charge until the button lights up. Taken now, it runs out sooner.'
  } else if (ears && d.fillTime != null && d.t - d.fillTime < (d.fillShort > 1 ? 3 : 1.4)) {
    ({ title, hint } = chargedHint(d))
  } else if (ears && d.fillTime != null && d.mouthfill <= 0.2) {
    title = 'Mouthfill low'
    hint = 'At zero, equalization locks and descent stops.'
  } else if (d.nearingPlate) {
    title = 'Plate ahead'
    // With positive lift, letting go here can send the diver back up before
    // Tag & turn becomes available. Leave warnings and the first lesson alone.
    const pullThrough = d.code === 'FIM' && lift > 0 && d.stalled <= 2.5 &&
      !d.warned?.length && !d.returnCue && d.energy >= 16 && (d.assist || !eqWarn)
    hint = pullThrough ? 'Keep pulling until Tag & turn appears.' : 'Wait for the tag prompt.'
  } else if (d.drifted) {
    title = 'Floating back up'
    hint = 'The descent lost momentum. Your diver is returning to the buoy.'
  } else if (d.atBottomStop) {
    title = d.stopLabel
    hint = 'Hold Space to ' + e.action.toLowerCase() + '. Safety intervention in ' +
      Math.max(1, Math.ceil(d.stopRemaining / simRate)) + ' s.'
  } else if (d.sinking) {
    title = 'Sinking after the turn'
    hint = 'Hold Space to ' + e.action.toLowerCase() +
      (d.tag ? ' and regain upward speed.' : ' before you sink back to the turn depth.')
  } else if (d.up && d.fillStop && turnAge(d) < 3) {
    title = d.fillStop === 'empty' ? 'Early turn · Mouthfill empty' : 'Early turn · No mouthfill'
    hint = advice.swim(d, ' back to the surface')
  } else if (d.stalled > 2.5) {
    title = d.up ? 'Ascent stalled' : 'Descent stalled'
    hint = 'Full effort with no progress. Safety team standing by.'
  } else if (d.energy < 16) {
    title = 'Low reserve'
    hint = pool ? 'Press S to surface.' : !d.up ? 'Press T to turn early.' : advice.next(d,held).hint
  } else if (d.code === 'SKA' && d.up && d.d > 2.6) {
    title = d.d < 4.5 ? 'Leaving the stone' : turnAge(d) < 2.4 ? 'Catching the rope' : 'Team haul'
    hint = held ? 'Your teammate is pulling the line.' : 'Hold Space to haul the line from the surface.'
  } else if (d.up && (d.opts.mode === 'Training' || d.hauled)) {
    ({ title, hint } = advice.next(d,held))
  } else if (pull?.due && !held) {
    // The next distance mark can lie beyond the catch window.
    title = pull.label
    hint = 'Tap Space to pull once, then glide.'
  } else if (!held && !stroking && !d.automatic && !rising && (d.up ? -d.v : d.v) < 0.3) {
    title = (d.code === 'FIM' ? 'Tap' : 'Hold') + ' Space to ' + e.action.toLowerCase()
    hint = pool
      ? 'Reach the end of the lane.'
      : d.up
        ? 'Return to the surface.'
        : 'Follow the competition line.'
  } else if (d.opts.mode === 'Training') {
    if (d.canTrimKick || d.trimKick) {
      title = d.trimKick ? 'Short kick' : 'Freefall'
      hint = d.trimKick ? 'Hold Stroke to resume full strokes.' : 'Tap Stroke for a short kick. Hold for full strokes.'
    } else if (!pull && d.strokes && d.strokes.distance > 0.05 &&
      (d.code !== 'FIM' || d.freefall > .27 || d.strokes.rest >= .5)) {
      // Distance includes the tail of the last draw. Wait through the
      // recovery so a distance goal cannot flash just before “Pull now”.
      const g = d.strokes
      title = pool ? 'Gliding' :
        d.b > 0.08 && !d.lineGlide ? 'Freefall' : 'Gliding down'
      hint = g.level === 3 ? 'All three glide marks reached' : 'Next glide mark at ' + g.marks[g.level] + ' m'
    } else if (ears && d.b > 0.14 && !d.automatic) {
      title = d.drive < 0.18 ? 'Freefall' : 'Release to glide'
      hint = 'Let the water carry you down.'
    } else if (d.strokes && held && !stroking && d.drive > 0.8 && d.v > 0.9 && (pool || d.b > -0.1)) {
      title = 'Release to glide'
      hint = 'Keep your momentum between strokes.'
    } else if (pool) {
      title = d.sprint ? 'Race the clock' : 'Swim the lane'
      hint = d.target <= (d.laps + 1) * 50
        ? d.raceLimit ? 'Touch the pad to finish.' : 'The surface signals come next.'
        : d.sprint > 2 ? 'Release Sprint to glide. Save reserve for the next length.' : 'Press T only at the wall.'
    }
  }
  if (d.raceLimit && (wall || phase === 'swim') && d.raceLimit - d.t <= 15)
    title = (d.raceLimit - d.t).toFixed(1) + ' s to touch the pad'
  if (touchHints.matches) {
    const touchText = (v) =>
      v
        .replace('Hold Space to lift faster.', 'Hold Lift for a faster ascent.')
        .replace(/(Hold|Tap) Space to (kick|pull|stroke|sprint|swim|lift|haul)/i, '$1 ' + e.action)
        .replace('Hold Space to raise focus', 'Hold Focus to raise the gauge')
        .replace('Release Space', 'Release Focus')
        .replace('Tap E to equalize.', 'Equalize when the gauge turns gold.')
        .replace('Press E to respond.', 'Tap Respond.')
        .replace('Press T only at the wall.', 'Turn at the wall.')
        .replace('Press T to push off.', 'Tap Push off.')
        .replace('Press S to surface.', 'Tap Surface.')
        .replace('Press T to turn early.', 'Tap Turn early.')
        .replace(/(Tap|Press) E\b/g, sta ? 'Tap Respond' : 'Tap Equalize')
        .replace(
          /Press T\b/g,
          plate
            ? 'Tap Tag & turn'
            : wall
              ? 'Tap ' + (d.sprint ? 'Push off' : 'Turn')
              : pool
                ? 'Tap Surface'
                : 'Tap Turn early',
        )
    title = touchText(title)
    hint = touchText(hint)
    if (ready && pool && !sta)
      hint =
        (d.sprint ? 'Hold Sprint to swim.' : 'After the countdown, tap or hold to swim.') +
        (d.sprint ? ' Recover, then tap Push off.' : d.target > 50 ? ' Tap Turn at the wall.' : '')
  }
  if (ready && !away) {
    if (d.raceLimit) hint = 'Your diver starts on the horn. Touch the final pad by ' + clock(d.raceLimit) + '.'
    // A full-rest practice goal is misleading during a short surface
    // interval, especially after switching to another event at the buoy.
    if (d.energy < 100) {
      hint = tired ? tired.hint : d.energy < 35 ? 'Low reserve · Your diver is still recovering.' :
        'Recovering · Starting now uses the reserve shown above.'
    } else if (d.fitness?.best && !d.sprint && d.target >= d.fitness.best) {
      hint = goalLine(d, trainingGoal(state.training, d.code, d.site))
    }
  }
  if (away) {
    const steve = away.nearSteve && away.logDistance < 1.84
    const steer = touchHints.matches ? 'Drag' : 'Drag or use A and D'
    const towardLog = away.logAhead && away.age < 7
    const reef = scene.residents && reefGuide(away, scene.residents.sights, d.snorkeling && scene.camera)
    const toward = (o: NonNullable<typeof reef>) => o.next + ' ' + o.way + '.'
    const lead = towardLog ? 'Look for Steve on the log ahead.' : steer + ' to steer.'
    if (away.returning) {
      title = away.distance < 0.35 ? (pool ? 'At the start' : 'At the buoy') :
        away.distance.toFixed(1) + (pool ? ' m to start' : ' m to buoy')
      hint = ''
    } else if (reef?.found) {
      title = reef.found.name
      hint = reef.next ? reef.found.note + ' ' + toward(reef) : (reef.way && reef.way + '. ') + reef.found.note
    } else if (away.cruise) {
      title = away.guiding && pool ? 'Turning' : 'Cruising'
      hint = pool ? 'Automatic turns at both walls.' : steer + ' to change course.'
    } else if (away.atLaneLine || away.atWall || away.guiding) {
      title = away.atLaneLine ? 'Lane line' : pool ? 'Pool wall' :
        away.reef && away.z > 3 ? 'Following the reef' : away.guiding ? 'Following the edge' : 'Edge of swim area'
      hint = reef?.next && d.snorkeling ? toward(reef) : pool ? 'Turn or tap Cruise to follow the lane.' : steer + ' to turn back toward the buoy.'
    } else if (steve || away.atLog || away.atBank) {
      title = steve ? 'Steve is sleeping' : away.atLog ? 'Fallen tree' : 'Jungle edge'
      hint = 'Turn or tap Cruise to follow the shore.'
    } else {
      title = 'Free swim'
      if (reef && !d.snorkeling) hint = touchHints.matches ? 'Tap Snorkel to see the reef below.' : 'Press S to see the reef below.'
      else if (reef?.next && (reef.seen || away.age < 14))
        hint = (reef.seen ? '' : touchHints.matches ? 'Hold Swim. ' : 'Hold Space or W. ') + toward(reef)
      else hint = touchHints.matches && !towardLog ? 'Hold Swim and slide left or right to steer.' :
        (touchHints.matches ? 'Hold Swim. ' : 'Hold Space or W. ') + lead
    }
    const metres = away.distance.toFixed(1)
    setText('swimProgress', away.metres.toFixed(1) + ' m swum · ' + away.pace.toFixed(1) + ' m/s')
    setText('location', away.forest && !away.returning
      ? (away.logAhead || away.nearSteve ? 'Log ' + away.logDistance.toFixed(1) : 'Shore ' + away.shoreAhead.toFixed(1)) +
        ' m · Buoy ' + metres + ' m'
      : reef && !away.returning
        ? (reef.seen ? 'Seen ' + reef.seen + ' of ' + reef.total : 'Reef ' + reef.metres.toFixed(1) + ' m') + ' · Buoy ' + metres + ' m'
        : metres + (pool ? ' m from start' : ' m from buoy'))
  }
  if (ready && d.snorkeling && !away) hint = 'Floating face down. Your diver will sit up before the final breath.'
  const needed = ready ? reserveNeeded(state.logs, d.code, d.target, state.training) : 0
  if (ready && !away) {
    // No countdown here. This line is announced by screen readers.
    if (d.energy < needed && !tired) hint = 'Low reserve for ' + pretty(d.code, d.target) + '. Rest until it reaches ' + needed + '%.'
  }
  // A new player gets one line at a time instead, until it works out once.
  const rested = !ready || d.energy >= needed
  const coach = !away && !d.snorkeling && rested && (guidedRun || learning(state)) ? lesson(d, touchHints.matches) : null
  if (coach) {
    title = coach.title
    hint = coach.hint
  }
  if (d.up && !away) ({ title, hint } = advice.hold(d, { title, hint }, performance.now(),
    title === d.stopLabel || /^(Sinking|Low reserve|Ascent stalled)/.test(title)))
  if (guidedRun && ready && coach) {
    title = 'Dive to 10 m and bring back the tag.'
    hint = touchHints.matches ? 'Tap Equalize when the gauge turns gold.' : 'Press E to equalize when the gauge turns gold.'
  }
  if (guidedRun && ears && eqWarn && !eqStop && !turnWarning && !locked) {
    title = 'Equalize now'
    hint = touchHints.matches ? 'Tap Equalize while holding Kick.' : 'Press E while holding Space.'
  }
  const skip = coach && !protocol && !guidedRun ? ' ' + btn('skipLesson', 'Skip tips', 'lessonSkip') : ''
  const edit = !guidedRun && ready && !away?.returning && !d.changing
  // The plan opens with the discipline selector and all the fin choices.
  // Only duplicate those choices on the water in the expanded view.
  const planLabel = pool ? 'Dive & gear' : fullControls ? 'Depth & gear' : 'Dive setup'
  const direct = fullControls && edit && !pool && !away
  const codeLabel = direct && !d.sled ? '' : d.code + ' · '
  const settings = edit ? btn('surfacePlan',
    icon('sliders', 17) + '<span>' + planLabel + '</span><b>' + codeLabel + pretty(d.code, d.target) +
      '</b>' + icon('down', 16), 'planButton', 'aria-haspopup="dialog"' + (away ? '' : ' aria-keyshortcuts="D"')) : ''
  const plan = direct ? buoyControls(d.code, settings) : settings
  const risk = edit && !away && !d.snorkeling ? riskLine(d, state.training, btn) : ''
  const message = edit ? plan + (risk || '<small>' + (away ? title + ' · ' : '') + hint + skip + '</small>') :
    title ? '<b>' + title + '</b><small>' + hint + skip + '</small>' : ''
  if (message !== lastPrompt) {
    $('#trainer').innerHTML = message
    lastPrompt = message
  }
  $('#trainer').classList.toggle('urgent', locked || turnWarning || closing || (eqWarn && !chargeNow && !d.assist) || d.check > 0 ||
    (plate && d.plateDelay > 1) || d.sinking || d.atBottomStop)
  $('#hud').classList.toggle('protocol', protocol)
  $('#hud').classList.toggle('ready', ready)
  $('#hud').classList.toggle('count', count)
  $('#hud').classList.toggle('inAir', !pool && !ready && !count && !protocol && scene?.camera.position.y > 0)
  // The lens looks along its own -Z. Upwards it meets the sun on the water.
  $('#hud').classList.toggle('ownEyes', scene?.state.view === 2)
  $('#hud').classList.toggle('facingLight', scene?.state.view === 2 || scene?.camera.matrixWorld.elements[9] < -.2)
  game.classList.toggle('above', ready || count || protocol)
  if (!away && (ready || count || protocol))
    setText('location', d.site.id === 39 && innerWidth < 480 ? 'Avalon, Catalina Island' : d.site.place)
}
function absFocus(d) {
  return Math.abs(d.focus - 0.5) < 0.19
}
function pause(value = true, background = false) {
  if (!inplay || (!scene && !chart) || dive.finished || value === paused) return
  paused = value
  if (paused) deviceCheck?.suspend(background || document.hidden)
  scene?.budget.suspend()
  powerUp()
  cancelAnimationFrame(frame)
  if (paused) {
    playback.mute()
    if (background) return
    cameraControls?.close()
    show(
      'pause',
      'Paused',
      '<div class="stack"><p>' +
        dive.site.name +
        ' · ' +
        dive.code +
        ' · ' +
        pretty(dive.code, dive.target) +
        '</p>' +
        btn('resume', icon('play', 18) + 'Resume', 'primary') +
        displayPicker() +
        (guidedRun ? '' : btn(fullControls ? 'simpleView' : 'fullView',
          icon('sliders',18) + (fullControls ? 'Simple view' : 'Full controls') + ' & resume','secondary')) +
        btn('restart', icon('rotate', 18) + 'Restart dive', 'secondary') +
        btn('end', 'Return to dive sites', 'secondary') +
        (touchHints.matches && !guidedRun && scene && !dive.drift ? btn('airNow', icon('broadcast', 18) +
          (scene.state.view === 3 ? 'Return to ' + views[scene.previousView ?? 0] : 'Broadcast camera'), 'secondary') : '') +
        audioControls() +
        (deviceCheck?.report() ?? '') +
        (guidedRun ? '<p>Follow the line to 10 m. When the gauge turns gold, ' +
          (touchHints.matches ? 'tap Equalize' : 'press E to equalize') + '. Take the tag and return to the surface.</p>' : quickHelp(touchHints.matches, dive)) + safety +
        '</div>',
    )
    bindAudioControls()
    bindDisplayPicker()
  } else {
    if (!background) close()
    activateAudio(!background)
    lastFrame = performance.now()
    frame = requestAnimationFrame(loop)
  }
}
function logAbandoned() {
  unfinished.drop()
  saved.read(state)
  scoreSaved = true
  state.logs.unshift(abandonedLog(dive, state))
  save()
}
function leave(switchingSite = false) {
  guidedRun = false
  unfinished.drop()
  if (inplay && !scoreSaved && underWay(dive)) {
    if (dive.finished) recordDive()
    else logAbandoned()
  }
  saveRecovery()
  inplay = false
  focusBindings?.abort()
  cancelAnimationFrame(frame)
  powerUp()
  close()
  cameraControls?.close()
  cameraControls = onAir = null
  chart?.dispose()
  chart = null
  scene?.dispose()
  if (!switchingSite) returnToPage(['home', state.site])
  scene = null
  dive = null
  playback.mute()
  game.hidden = true
  game.classList.remove('above', 'awaitScenery')
  game.innerHTML = ''
  menu.hidden = false
  $('#world').hidden = false
  if (!switchingSite) menuView()
}
function gameAction(a, b?) {
  if (((!scene && !chart) || !dive) && modal !== 'results') return
  if (a === 'toggleDisplay') return chooseDisplay(!expertDisplay())
  if (a === 'pause') return pause()
  if (a === 'resume') return pause(false)
  if (a === 'airNow') {
    pause(false)
    return toggleBroadcast()
  }
  if (a === 'end') return leave()
  if (a === 'details' && modal === 'results') return showResult()
  if (a === 'restSwim') {
    leave()
    return exploration()
  }
  if (a === 'trainNext' && modal === 'results') {
    const log = state.logs[0]
    const goal = trainingGoal(state.training, log.code, sites[log.site])
    const mode = onward(log, state.tour < 0) ? state.mode : 'Training'
    leave(true)
    Object.assign(state, { target: goal, tour: -1, mode })
    save()
    return start()
  }
  if (a === 'restart') {
    const guided = guidedRun
    const instruments = !!chart
    leave(true)
    return start(false, false, guided, instruments)
  }
  if (a === 'next') {
    leave(true)
    return startStage(+b)
  }
  if (a === 'resultShop') {
    leave(true)
    return navigate('shop')
  }
  if (a === 'resultLog') {
    leave(true)
    return navigate('log')
  }
  if (paused || !dive || dive.finished) return
  if (a === 'buoyDiscipline') return editAtSurface(b)
  if (a === 'goalDepth') return editAtSurface(undefined, true)
  if (a === 'skipLesson') {
    learned(state)
    save()
    hudPrep = ''
    return drawHud()
  }
  if (a === 'surfacePlan') return editAtSurface()
  if (a === 'detach') return freeSwim()
  if (a === 'cruise' && dive.drift && !dive.drift.returning) {
    dive.drift.cruise = !dive.drift.cruise
    dive.drift.lane = 0
    drawHud()
    return
  }
  if (a === 'rest' && dive.phase === 'ready' && dive.pool) return notify('Your diver rests at the wall. The time also runs in menus and photo swims.')
  if (a === 'rest' && dive.phase === 'ready' && !dive.drift && !dive.pool) {
    dive.snorkeling = false
    dive.reclining = !dive.reclining
    drawHud()
    return
  }
  if (a === 'snorkel' && dive.phase === 'ready' && (!dive.pool || dive.drift) && !dive.drift?.returning) {
    dive.reclining = false
    dive.snorkeling = !dive.snorkeling
    drawHud()
    return
  }
  if (a === 'signal' && (!guidedRun || +b === dive.protocol) && !straySignal(dive, +b, simRate)) dive.signal(+b)
  if (a === 'turn') turnDive()
  if (a === 'eq' && dive.pool && !dive.sta) surfaceNow()
  else if (a === 'eq' && (!dive.assist || dive.sta)) dive.equalize()
  if (a === 'fill') dive.chargeFill()
  if (a === 'view') setCamera()
  if (a === 'firstView') setCamera(scene.state.view === 2 ? scene.outsideView : 2)
  if (a === 'rate') {
    const rates = dive.sta ? [1, 2, 3, 4, 8, 12] : [1, 2, 3, 4]
    simRate = !fullControls && simRate > 1 ? 1 : rates[(rates.indexOf(simRate) + 1) % rates.length]
  }
  if (a === 'audioGame') speakerTap()
}
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const k = e.code
  if (reviewing) {
    if (k === 'KeyM' && !e.repeat && !document.querySelector('dialog[open]')) {
      if (state.sound) audioSwitch()
      else $('#playSound')?.click()
    }
    return
  }
  if (!inplay) {
    if (k === 'Escape' && !sheet.open && screen !== 'home') menuView()
    if (k === 'Space' && !sheet.open && screen === 'home' && e.target === document.body && !e.repeat) {
      e.preventDefault()
      if (welcoming) return void beginLesson()
      start()
    }
    return
  }
  if ((!scene && !chart) || dive.finished || modal === 'surfacePlan' || dive.changing) return
  if (k === 'Space' && (e.target as Element).matches?.('.planButton:focus-visible, .quickDepth button:focus-visible, .firstView:focus-visible, #displayToggle:focus-visible')) return
  if (!paused && cameraControls?.key(e)) return
  if (k === 'KeyP' || k === 'Escape') {
    e.preventDefault()
    if (!e.repeat) pause(!paused)
    return
  }
  if (paused) return
  if (k === 'KeyI' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault()
    if (!e.repeat) gameAction('toggleDisplay')
    return
  }
  if (['Space', 'KeyE', 'KeyQ', 'KeyT', 'KeyC', 'KeyV', 'Digit1', 'Digit2', 'Digit3', 'KeyM'].includes(k)) e.preventDefault()
  if (dive.drift && ['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(k)) {
    e.preventDefault()
    input.keys.add(k)
    dive.drift.turn = input.turn
    return
  }
  if (k === 'Space' || (k === 'KeyW' && dive.drift) || (k === 'Enter' && (e.target as Element).id === 'thrust')) {
    e.preventDefault()
    if ((e.repeat && !dive.drift) || dive.drift?.returning || input.keys.has(k)) return
    input.keys.add(k)
    powerDown()
    return
  }
  if (e.repeat) return
  if (guidedRun && !['KeyE', 'KeyT', 'KeyM', 'Digit1', 'Digit2', 'Digit3'].includes(k)) return
  if (k === 'KeyD' && !dive.drift) editAtSurface()
  if (k === 'KeyG' && dive.drift) gameAction('cruise')
  if (k === 'KeyE' && (!dive.pool || dive.sta)) gameAction('eq')
  if (k === 'KeyQ') gameAction('fill')
  if (k === 'KeyS') dive.phase === 'swim' || dive.phase === 'static' ? surfaceNow() : gameAction('snorkel')
  if (k === 'KeyR') gameAction('rest')
  if (k === 'KeyT') turnDive()
  if (k === 'KeyC') setCamera()
  if (k === 'KeyV') gameAction('firstView')
  if (k === 'KeyB') toggleBroadcast()
  if (k === 'KeyM') audioSwitch()
  if (/^Digit[123]$/.test(k)) gameAction('signal', Number(k.slice(-1)) - 1)
})
document.addEventListener('keyup', (e) => {
  if (!input.keys.delete(e.code)) return
  if (dive?.drift) dive.drift.turn = input.turn
  if (!input.forward) setHold(false)
  if (inplay) e.preventDefault()
})

const tabs = (a, opts, cur) =>
  '<div class="tabs">' +
  opts.map((x) => btn(a + '.' + x, x, String(cur) === x ? 'selected' : '')).join('') +
  '</div>'
const pageTop = (title, right = '') => '<div class="spread"><h2>' + title + '</h2>' + right + '</div>'
const upper = (s) => s[0].toUpperCase() + s.slice(1)
const cardName = (l) => l.abandoned ? 'Abandoned' : upper(l.card) + ' card'
const badge = (l) => '<span class="cardBadge ' + (l.abandoned ? 'abandoned' : l.card) + '">' + cardName(l) + '</span>'
const date = (format) =>
  new Date(format).toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' })
function recordDive() {
  // Let the result chord finish, then fade out the water behind the scorecard.
  if (state.sound && !dive.blackout) playback.mute(1.4)
  scoreSaved = true
  saved.read(state)
  const d = dive,
    achievement = d.sta ? Math.floor(d.t) : Math.floor(d.progress * 10) / 10,
    ok = d.card === 'white'
  const prior = state.logs.filter((l) => l.code === d.code && l.card === 'white')
  const pb =
    ok &&
    (!prior.length ||
      (d.sprint
        ? Math.round(d.t * 100) / 100 < Math.min(...prior.map((l) => l.time))
        : achievement > Math.max(...prior.map((l) => l.result))))
  const stage = state.tour >= 0 ? tour[state.tour] : null
  const bonus = stage && ok && !state.completed.includes(stage.id) ? stage.bonus : 0
  if (bonus) state.completed.push(stage.id)
  const race = d.race?.score(d)
  const firstPool = poolAward(state.logs, d.site, ok)
  const coast = d.strokes?.result(d)
  const afterDark = nightAward(state.logs, d.site, ok, state.lighting)
  const share = ok ? payShare(state.training, d.code, d.target) : 1
  const credits =
    firstPool +
    afterDark +
    Math.round(share * (d.coins * (1 + (d.gear.pace || 0)) + (coast?.bonus || 0))) +
    bonus +
    (race?.bonus || 0)
  state.credits += credits
  const logData = {
    race,
    firstPool,
    afterDark: afterDark || undefined,
    lighting: state.lighting,
    headTorch: state.headTorch,
    film: film.frames,
    warned: d.warned,
    rest: d.rest || undefined,
    snorkel: d.snorkel || undefined,
    company: d.company,
    lens: d.lens && { waited: Number(d.lens.waited.toFixed(1)), luck: Number(d.lens.luck.toFixed(3)) },
    weather: d.site.weather,
    surface:
      !d.raceLimit && film.frames.at(-1)?.[6] === 6
        ? {
            clip: d.clipAt,
            mask: d.maskAt,
            hand: d.signalAt,
            voice: d.protocol === 3 ? d.deadline : null,
            end: d.deadline,
          }
        : null,
    kit: d.gear,
    breath: { ...d.breath, peakUrge: d.peakUrge, minimum: d.startLitres /
      d.pressureAt(d.pool ? d.depth : d.peakDepth) },
    peakDepth: d.peakDepth,
    turnForm: d.turnForm,
    code: d.code,
    system: d.rules.name,
    target: d.target,
    site: d.site.id,
    card: d.card,
    points: d.points,
    score: d.score,
    credits,
    share: share < 1 ? share : undefined,
    result: achievement,
    when: Date.now(),
    entryReserve: d.entryReserve,
    entryLoad: Math.round(100 * d.entryLoad),
    time: Math.round(d.t * 100) / 100,
    energy: Math.round(d.energy),
    glide: Math.floor(d.glide),
    ...(d.sled && { rideSeconds: Math.round(d.rideSeconds*10)/10, assistedSeconds: Math.round(d.assistedSeconds*10)/10 }),
    coast,
    eq: d.eqCount,
    blackout: d.blackout,
    intervention: d.intervention,
    mouthfill: d.fillTime,
    fillDepth: d.fillDepth,
    fillStop: d.fillStop,
    fillFrom: d.fillFrom,
    fillLeft: d.fillTime == null ? undefined : d.fillPercent,
    fillShort: d.fillShort || undefined,
    turned: d.turned,
    trace: d.trace,
    cost: { time: d.timeCost, sustained: d.sustainedCost, recovered: d.wallCredit,
      depth: d.depthCost, range: d.rangeCost, work: d.strokeCost, strain: d.strainCost, blocked: d.blockedTime,
      deep: d.deepCost, delay: d.deepDelay, grip: d.braceCost, atPlate: d.atPlateTime },
    splits: d.splits,
    touches: d.raceEffort?.touches,
    reason: d.reason,
    mode: state.mode,
    pb,
    bonus,
    assist: d.assist,
  }
  const l: typeof logData & {
    legs?: ReturnType<typeof legTimes>, stamp?: boolean, training?: ReturnType<typeof settleTraining>
  } = logData
  l.legs = legTimes(l) || undefined
  if (ok && !d.pool && !passport().has(d.site.parent ?? d.site.id)) l.stamp = true
  l.training = settleTraining(state.training, l, range(l.code, d.site.limit))
  if (ok) learned(state)
  state.logs.unshift(l)
  cupReward(state, l)
  save()
  if (guidedRun) showLessonResult()
  else showResult()
}
function showLessonResult() {
  const l = state.logs[0]
  const success = l.card === 'white'
  show('results', success ? 'First dive complete' : 'First dive · ' + l.card + ' card',
    '<div class="stack welcomeResult">' +
    label('Dean’s Blue Hole · Guided dive') +
    '<p>' + (success ? 'You brought back the tag and completed the surface signals.' : tiredStart(l) + esc(l.reason)) + '</p>' +
    '<div class="readings"><div><h3>' + pretty(l.code, l.result) + '</h3><small>Result</small></div>' +
    '<div><h3>' + (splitClock(l) ?? clock(l.time)) + '</h3><small>Dive time</small></div>' +
    '<div><h3>+' + n(l.credits) + '</h3><small>Credits</small></div></div>' +
    '<p class="sub">Your diver is recovering. In the full simulator you can choose your depth, discipline and gear.</p>' +
    btn('end', 'Full simulator', 'primary full') +
    btn('details', 'Dive details', 'secondary full') + '</div>', false, true)
}
function showResult() {
  const l = state.logs[0]
  const stage = state.tour >= 0 ? tour[state.tour] : null
  const [go, actionLabel] = nextDive(l, !stage)
  show(
    'results',
    upper(l.card) + ' card',
    resultBody(state.logs[0], true) +
      (deviceCheck?.report() ?? '') +
      '<div class="resultButtons">' +
      (stage && l.card === 'white' && tour[stage.id + 1]
        ? btn('next.' + (stage.id + 1), 'Next stage', 'primary')
        : btn(go, (go === 'restart' ? icon('rotate', 16) : '') + actionLabel, 'primary')) +
      (state.logs[0].film?.length ? btn('replay.0', icon('play', 16) + 'Replay', 'secondary') : '') +
      btn('end', 'Sites', 'secondary', 'aria-label="Dive sites"') +
      '</div>',
    false,
    true,
  )
  connectProfile(state.logs[0])
  resultRecovery()
}
function connectProfile(l) {
  bindProfile(sheet, l, cueAt => review({ ...l, cueAt }))
}
function graph(l) {
  if (!l.trace?.length) return ''
  return '<div class="graph">' + profileChart(l) + reserveBreakdown(l.code, l.cost) + '</div>'
}
function protocolSummary(l) {
  if (!l.surface) return ''
  const rules = rulesFor(l.system)
  const parts = rules.handOnly ? [['Hand OK', l.surface.hand]] : [
    ...(l.surface.clip != null ? [['Clip off', l.surface.clip], ['Goggles off', l.surface.mask]] :
      [[l.kit?.clip || events[l.code]?.pool ? 'Face clear' : 'Mask off', l.surface.mask]]),
    ['Hand OK', l.surface.hand],
    ['“I’m OK”', l.surface.voice],
  ]
  return (
    '<div class="surfaceRecap"><div class="spread"><b>Surface protocol</b><small>' +
    rules.name + ' style · ' + rules.seconds + ' s</small></div><ol>' +
    parts
      .map(
        ([name, left]) =>
          '<li><span>' +
          name +
          '</span><b>' +
          (Number.isFinite(left) ? (rules.seconds - left).toFixed(2) + ' s' : '—') +
          '</b></li>',
      )
      .join('') +
    '</ol></div>'
  )
}
function glideResult(l) {
  const g = l.coast
  if (!g || l.mode !== 'Training') return ''
  const again = g.metres >= 0.5 && l.film?.length
  return (
    '<div class="glideResult"><div class="spread"><b>Longest glide · ' +
    g.metres.toFixed(2) +
    ' m</b>' +
    (g.bonus ? '<span class="gold">+' + g.bonus + ' credits</span>' : '') +
    '</div>' +
    '<div class="glideSteps">' +
    g.marks
      .map(
        (m, i) =>
          '<span class="' +
          (i < g.level ? 'earned' : '') +
          '">' +
          (i < g.level ? icon('check', 14) : '') +
          m +
          ' m</span>',
      )
      .join('') +
    '</div>' +
    (g.timed == null ? '' : '<small>' + (g.timed ? 'Well-timed pulls · ' + g.timed + '. Each took up to ' + Math.round(100 * easier) + '% less effort.' :
      'Let go of Pull, glide, and pull again while you still move. That pull takes less effort.') + '</small>') +
    (again
      ? btn('glideReplay.' + state.logs.indexOf(l), icon('play', 15) + 'Replay glide', 'secondary full')
      : '<small>Build speed and release the swim control. Coast without a stroke to reach the first mark.</small>') +
    '</div>'
  )
}
function resultHighlight(log) {
  const m = diveMoment(state.logs, log)
  if (!m) return ''
  const action = 'momentReplay.' + state.logs.indexOf(log)
  if (m.pair) {
    const pair = m.pair
    const play = (previous: boolean) => {
      const title = previous ? 'Previous' : 'This dive'
      const part = previous ? pair.previous : pair.current
      const stats = part.points.toFixed(1) + ' pts · ' + part.seconds.toFixed(1) + ' s'
      return btn(action + (previous ? '-1' : ''), '<span>' + icon('play', 13) + title +
        '</span><small>' + stats + '</small>', '', 'aria-label="Replay ' + title + ' · ' + esc(pair.label) + ' · ' + stats + '"')
    }
    return '<section class="diveMoment pairedMoment"><b>' + esc(m.title) + '</b><small>' + esc(m.note) +
      '</small><div class="sectionLabel">Compare · ' + esc(pair.label) + '</div><div class="sectionPlays">' +
      play(false) + play(true) + '</div></section>'
  }
  const stamp = clock(m.at)
  return btn(action, '<span><b>' + esc(m.title) + '</b><small>' + esc(m.note) +
    '</small></span><span class="momentPlay">' + icon('play', 16) + stamp + '</span>',
    'diveMoment', 'aria-label="Replay from ' + stamp + ' · ' + esc(m.title) + '"')
}
function resultBody(l, just = false) {
  const simulated = !just && l.company && l.weather?.vis == null
    ? waterDay(sites[l.site], l.company.visit)?.visibility : undefined
  return (
    '<div class="stack"><div class="row wrapRow">' +
    label(l.code + ' · ' + sites[l.site].name) +
    (l.pb ? '<b class="gold">Personal best</b>' : '') +
    '</div>' +
    '<p>' +
    tiredStart(l) + l.reason +
    '</p>' +
    (just ? '<p class="nextLine">' + nextLine(l, state.tour < 0, state.logs) + '</p>' : '') +
    '<div class="readings">' +
    [
      ['Result', pretty(l.code, l.result)],
      ['Dive time', l.race || events[l.code].speedEvent ? raceClock(l.time) : splitClock(l) ?? clock(l.time)],
      ['Reserve left', l.energy + '%'],
      ['Credits', '+' + n(l.credits)],
    ]
      .map(([t, x]) => '<div><h3>' + x + '</h3><small>' + t + '</small></div>')
      .join('') +
    '</div>' +
    scoreTable(l) +
    (l.share ? '<small>An easy dive for your diver, so it paid ' + Math.round(100 * l.share) + '%. From half of your best on, a dive pays in full.</small>' : '') +
    resultHighlight(l) +
    (just ? '<div class="nextAttempt"><div class="spread"><b>Next dive</b>' +
      btn('resultShop', icon('bag', 15) + 'Gear shop', 'resultGear') + '</div>' +
      restGauge('resultReserve') + '<small id="repeatStatus"></small>' +
      btn('restSwim', icon('camera', 16) + 'Photo swim while you rest', 'secondary full', 'hidden') + '</div>' : '') +
    (l.entryReserve < 100 && !startTold(l) ? '<small>Started this dive with ' + l.entryReserve + '% reserve' +
      (l.entryLoad ? ' and ' + l.entryLoad + '% effort' : '') + '.</small>' : '') +
    splitCard(state.logs, l, icon('play', 13)) +
    raceCard(l) +
    competitionPace(l) +
    // Without a kick there is nothing to say about technique or glides.
    (l.turned?.by === 'drift' ? '' : trainingResult(l, just, btn, state.tour < 0)) +
    (l.peakDepth > l.target + .05 ? '<small class="row gold">After the turn · Sank to ' +
      l.peakDepth.toFixed(1) + ' m · Scored depth capped at the tag</small>' : '') +
    (l.breath ? '<small class="breathLog">' + icon('lungs', 17) +
      '<span>Final breath ' + litres(l.breath.start) + ' of ' + l.breath.capacity.toFixed(1) + ' L' +
      (events[l.code].pool ? '' : ' · At depth ' + litres(l.breath.minimum)) +
      '<br>Peak CO₂ urge · ' + urgeLabel(l.breath.peakUrge) + '</span></small>' : '') +
    (l.medal ? '<b class="row gold">' + icon('trophy', 18) + esc(l.medal) + '</b>' : '') +
    (l.firstPool ? '<b class="gold">Indoor passport · +' + n(l.firstPool) + ' credits</b>' : '') +
    (l.afterDark ? '<b class="gold">Night at ' + esc(sites[l.site].name.split(' · ')[0]) + ' · +' + n(l.afterDark) + ' credits</b>' : '') +
    (l.stamp
      ? '<small class="row aqua">' +
        icon('globe', 16) +
        'Passport stamp · ' +
        esc(sites[l.site].name) +
        '</small>'
      : '') +
    (l.kit?.suitMm ? '<small class="row">' + icon('sliders',16) + esc(kitLabel(l.kit, events[l.code])) + '</small>' : '') +
    (l.mouthfill != null ? '<small class="row aqua">Mouthfill ' +
      (Number.isFinite(l.fillDepth) ? 'charged at ' + l.fillDepth.toFixed(1) + ' m' : 'used') +
      ' · ' + clock(l.mouthfill) + ' into the dive' + chargeLine(l) + '</small>' :
      l.fillStop === 'missed' ? '<small class="row gold">Mouthfill missed · Descent stopped</small>' : '') +
    (l.weather ? '<small class="row">'+icon('weather',16)+
       esc([l.weather.manual ? 'Player estimate' : 'Regional conditions',
          l.weather.water != null ? l.weather.water+' °C' : '',
          l.weather.vis != null ? l.weather.vis+' m visibility' : '',
          l.weather.height != null ? l.weather.height+' m waves' : ''].filter(Boolean).join(' · '))+'</small>' : '') +
    (simulated != null ? '<small class="row">' + icon('eye',16) + simulated + ' m simulated visibility</small>' : '') +
    protocolSummary(l) +
    (l.turned?.by === 'drift' ? '' : glideResult(l)) +
    graph(l) +
    (!just && l.film?.length
      ? btn('replay.' + state.logs.indexOf(l), icon('play', 17) + 'Watch 3D replay', 'secondary full')
      : '') +
    '<small>' +
    [
      l.mode,
      rulesFor(l.system).name,
      l.score ? '' : l.points + ' points',
      l.eq ? l.eq + ' EQs' + (l.assist ? ' (auto)' : '') : '',
      l.rideSeconds ? l.rideSeconds + ' s ' + (l.code === 'SKA' ? 'stone' : 'sled') : '',
      l.assistedSeconds ? l.assistedSeconds + ' s ' + (l.code === 'SKA' ? 'team haul' : 'lift bag') : '',
      // Older sled logs counted the whole ride as gliding.
      l.glide && (l.rideSeconds != null || !events[l.code]?.show) ? l.glide + ' s glide' : '',
      l.bonus ? l.bonus + ' tour bonus' : '',
    ]
      .filter(Boolean)
      .join(' · ') +
    '</small>' +
    (l.race
      ? '<p class="sub">' +
        l.race.name +
        ' · ' +
        raceClock(l.race.time) +
        ' · ' +
        (l.card === 'white'
          ? l.race.diff === 0
            ? 'Tie'
            : Math.abs(l.race.diff).toFixed(2) +
              ' s ' +
              (l.race.diff > 0 ? 'ahead · +' + l.race.bonus + ' credits' : 'behind')
          : 'No race bonus') +
        '</p>'
      : '') +
    (l.splits?.length && !raceLengths(l) ? '<small>Push-offs &nbsp; ' + l.splits.map(raceClock).join(' · ') + '</small>' : '') +
    (just && l.card === 'white' ? '<p class="sub">' + diveQuip(l) + '</p>' : '') +
    homeLink +
    '</div>'
  )
}
// Where the points come from. A clean dive needs one line only.
function scoreTable(l) {
  const lines = scoreLines(l)
  if (!lines.length) return ''
  const total = lines.at(-1), rows = lines.length > 2 ? lines : [['Points · ' + lines[0][0], total[1]]]
  return '<dl class="scoreTable">' + rows.map(([text, points]) => '<div><dt>' + text + '</dt><dd>' +
    String(points).replace('-', '−') + '</dd></div>').join('') + '</dl>'
}
function diveQuip(l) {
  const pool = events[l.code].pool
  const tags = [l.code, pool ? 'pool' : 'line']
  if (!pool) tags.push(l.kit?.clip ? 'clip' : 'mask')
  if (l.site === 1 || l.site === 9) tags.push('dahab')
  const choices = tags.flatMap(tag => wisdom.filter(([, , contexts]) => contexts?.includes(tag)))
    .concat(wisdom.filter(([, , contexts]) => !contexts))
  const index = state.logs.filter(row => row.code === l.code && row.card === 'white').length - 1
  return choices[Math.max(0, index) % choices.length][1]
}
function startStage(id) {
  const a = tour[id]
  Object.assign(state, { code: a.code, site: a.site, target: a.target, tour: id, mode: 'World tour' })
  close()
  menuView()
  start()
}
function logbook(which) {
  tab = which || 'Recent'
  if (tab === 'Photo album') return exploration('Photo album')
  let html =
    pageTop('Logbook', btn('start', icon('play', 18) + 'Start dive', 'primary')) +
    tabs('log', ['Recent', 'Training', 'Personal bests', 'Cups', 'World tour', 'Passport', 'Photo album'], tab)
  const white = state.logs.filter((l) => l.card === 'white')
  if (tab === 'Training') html += trainingBoard(state, btn)
  else if (tab === 'Passport') html += passportBoard()
  else if (tab === 'Cups') html += cupBoard()
  else if (tab === 'World tour') {
    html +=
      '<p class="sub">Earn a white card at each stop. Each first win earns bonus credits and 1% efficiency in all events. The circuit is fictional.</p><div class="spread tourHead"><h3>' +
      state.completed.length +
      ' of ' +
      tour.length +
      ' stages complete</h3></div><div class="grid">' +
      tour
        .map((a) => {
          const s = sites[a.site],
            goal = trainingGoal(state.training, a.code, s),
            done = state.completed.includes(a.id)
          return (
            '<article class="panel tourStage"><div class="miniPhoto" style="' +
            bg(s) +
            '"></div><div class="stack"><div class="spread">' +
            label(a.code + ' · ' + pretty(a.code, a.target)) +
            '<span class="gold">' +
            (done ? 'Completed' : coins(a.bonus)) +
            '</span></div><h3>' +
            a.title +
            '</h3><small>' +
            s.name +
            ' · ' +
            s.place +
            '</small><p>' +
            a.brief +
            '</p>' +
            (a.target > goal ? '<small class="gold">Above your ' + pretty(a.code, goal) + ' training goal</small>' : '') +
            btn('stage.' + a.id, done ? 'Replay stage' : 'Enter stage', 'secondary') +
            '</div></article>'
          )
        })
        .join('') +
      '</div>'
  } else {
    const deepest = Math.max(0, ...white.filter((l) => !events[l.code].pool).map((l) => l.result))
    const bests = Object.keys(events)
      .map(
        (code) =>
          white
            .filter((l) => l.code === code)
            .sort((a, b) => (events[code].speedEvent ? a.time - b.time : b.result - a.result))[0],
      )
      .filter(Boolean)
    const items = tab === 'Recent' ? state.logs : bests
    html +=
      '<div class="panel readings">' +
      [
        ['Attempts', state.logs.length],
        ['White cards', white.length],
        ['Best depth', deepest + ' m'],
        ['Credits', n(state.credits)],
      ]
        .map(([t, x]) => '<div><h3>' + x + '</h3><small>' + t + '</small></div>')
        .join('') +
      '</div>'
    html += items.length
      ? '<div class="rows">' +
        items
          .map((l) =>
            btn(
              'entry.' + state.logs.indexOf(l),
              '<span>' +
                badge(l) +
                '</span><span><b>' +
                l.code +
                ' · ' +
                pretty(l.code, l.result) +
                (l.code === 'VWT' ? ' · ' + returnBlade(l.kit) : '') +
                '</b><small>' +
                sites[l.site].name +
                ' · ' +
                date(l.when) +
                '</small></span><span>' +
                (events[l.code].speedEvent ? raceClock : clock)(l.time) +
                '</span><span class="gold">+' +
                coins(l.credits) +
                '</span>',
              'logRow',
            ),
          )
          .join('') +
        '</div><p class="sub">This browser keeps up to 15 replays and 100 dive profiles, depending on available storage.</p>'
      : '<div class="blank">' +
        icon('book', 44) +
        '<h3>' +
        (tab === 'Recent' ? 'Your logbook is ready' : 'No white cards yet') +
        '</h3><p>Complete a dive to see the profile, score and judge’s card here.</p>' +
        btn('log.Training', icon('water', 19) + 'See training goals', 'secondary') +
        '</div>'
  }
  pageOf('log', html,tab)
}
const modelled = g => studioTiles.includes(g.id) || extraTiles.includes(g.id)
// The studio sheet has a fixed grid. Later models bring a picture along.
const ownTile = { [sphera]: spheraTile }
const inspected = g => modelled(g) || !!ownTile[g.id]
const productPhoto = (g) => {
  if (ownTile[g.id])
    return '<div class="productPhoto" style="background:#8fa7b3 url(' + ownTile[g.id] + ') center/cover"></div>'
  if (modelled(g)) {
    const extra = extraTiles.includes(g.id)
    const sheet = extra ? extraTiles : studioTiles, columns = extra ? 6 : 4
    const tile = sheet.indexOf(g.id), rows = sheet.length / columns
    return '<div class="productPhoto finTile' + (extra ? ' extraTile' : '') + '" data-fin="' + g.id +
      '" style="background-size:' + columns * 100 + '% ' + rows * 100 + '%;background-position:' +
      (tile % columns) * 100 / (columns - 1) + '% ' + Math.floor(tile / columns) * 100 / (rows - 1) + '%"></div>'
  }
  const i = g.model
  const file = g.s > 8 ? 'expedition' : ['shop', 'sport', 'pro', 'elite', 'shop', 'sport', 'elite', 'pro'][i]
  const hue = g.s > 8 ? 0 : [0, 0, 0, 0, 41, 71, -13, -18][i] + Math.floor(+g.id.split('-')[1] / 8) * 23
  return (
    '<div class="productPhoto" style="background-image:url(' +
    asset('assets/' + file + '.webp') +
    ');background-position:' +
    (g.art % 3) * 50 +
    '% ' +
    Math.floor(g.art / 3) * 50 +
    '%;filter:hue-rotate(' +
    hue +
    'deg);transform:scaleX(' +
    (i > 3 ? -1 : 1) +
    ')"></div>'
  )
}
const description = (g) =>
  g.val
    ? [{ stat: g.stat, val: gain(state, g) }, g.extra]
        .filter(Boolean)
        .map((p) => '+' + p.val + '% ' + bonus[p.stat])
        .join(' · ')
    : 'Standard issue'
const locked = (g) => !state.owned.includes(g.id) && fitness(state.training, state.code).level < needs(g)
const shopBrands = [...new Set(gear.map(g => g.brand))].sort((a, b) => a.localeCompare(b))
let shopBrand = '',
  shopQuery = '',
  shopFilter = 'All items'
const kitEffects = (perks, compare = null) =>
  Object.keys(bonus)
    .map((k) => {
      const a = Math.round(100 * (perks[k] || 0)),
        b = compare ? Math.round(100 * (compare[k] || 0)) : 0
      return a === b
        ? ''
        : '<span class="' +
            (a > b ? 'aqua' : 'loss') +
            '">' +
            (a > b ? '+' : '') +
            (a - b) +
            '% ' +
            bonus[k] +
            '</span>'
    })
    .filter(Boolean)
    .join(' · ')
function shop(s = shopSlot, query = '', filter = 'All items', brand = '') {
  shopSlot = s
  shopBrand = brand
  shopQuery = query
  shopFilter = filter
  const event = fittedEvent(events[state.code], state.tune)
  const { set: kit, perks } = loadout(state, event)
  let html =
    pageTop('Gear shop', btn('workshop', icon('sliders', 18) + 'Tune kit', 'primary')) +
    '<div class="tabs shopTabs">' +
    btn('slot.-1', 'Equipped', s === -1 ? 'selected' : '') +
    btn('slot.-2', 'All gear', s === -2 ? 'selected' : '') +
    btn('guide.Brands', icon('book', 16) + 'Brands') +
    btn('guide.Communities', icon('pin', 16) + 'Dive shops') +
    slots.map(([name], i) => btn('slot.' + i, name, s === i ? 'selected' : '')).join('') +
    '</div>' +
    '<div class="spread wrapRow gearInfo"><p class="sub">' +
    (s === -1
      ? state.code + ' · ' + (kitEffects(perks) || 'Standard kit') + '<br>' + kitLabel(perks, events[state.code]) +
        '<br>' + (events[state.code].pool && !lensStyle(kit[2].id) ? 'Swim goggles' : esc(kit[2].name)) +
        (perks.clip ? ' · ' + esc(kit[6].name) : ' · Clip stowed')
      : s === -2
        ? 'Shop all 12 equipment categories.'
        : slots[s][4] + ' · Equipped with ' + kit[s].brand + ' ' + kit[s].name) +
    '</p>' + (s === -1 ? '' : '<b class="aqua" id="gearCount"></b>') + '<span class="row gold">' +
    coins(state.credits) +
    ' credits</span></div>' +
    (s === -1
      ? ''
      : '<div class="filters shopFilters"><input type="search" aria-label="Find gear" maxlength="96" id="gearQuery" placeholder="Search all gear by brand or model" value="' +
        esc(query) +
        '">' +
        select('gearBrand', [['', 'All brands'], ...shopBrands], brand, 'Filter by brand') +
        select(
          'gearFilter',
          ['All items', 'Affordable', 'Owned', 'For ' + state.code],
          filter,
          'Shop filter',
        ) +
        '</div>') +
    '<div class="shopGrid"></div><p class="sub">Credits only. Prices use a December 2026 snapshot of product listings, including past models and sale prices. Estimates use comparable gear. Artwork and bonuses are illustrative. No endorsements.</p>'
  pageOf('shop', html,s)
  function refresh() {
    const q = folded(shopQuery).trim(),
      all = s === -2 || q
    const list =
      s === -1
        ? kit
        : gear
            .filter((g) => {
              if (!all && g.s !== s) return false
              if (shopBrand && g.brand !== shopBrand) return false
              if (shopFilter === 'Affordable' && (g.price > state.credits || state.owned.includes(g.id) || locked(g)))
                return false
              if (shopFilter === 'Owned' && !state.owned.includes(g.id)) return false
              if (shopFilter.startsWith('For ') && !applies(g.s, event) &&
                g.s !== 6 && !lensStyle(g.id)) return false
              return folded([g.slot, g.brand, g.name, description(g)].join(' ')).includes(q)
            })
            .sort((a, b) => a.s - b.s || a.price - b.price)
    if (s !== -1) {
      filtered = shopAddress(s, shopBrand, shopQuery)
      setAddress(filtered, true)
      $('.gearInfo p').textContent = all
        ? 'Shop all 12 equipment categories.'
        : slots[s][4] + ' · Equipped with ' + kit[s].brand + ' ' + kit[s].name
      setText('gearCount', list.length + (list.length === 1 ? ' item' : ' items'))
      document
        .querySelectorAll<HTMLButtonElement>('.shopTabs button')
        .forEach((b) => b.classList.toggle('selected', b.dataset.do === 'slot.' + (all ? -2 : s)))
    }
    $('.shopGrid').innerHTML =
      list
        .map((g) => {
          const equipped = kit[g.s] === g
          return btn(
            s === -1 ? 'slot.' + g.s : 'item.' + g.id,
            productPhoto(g) +
              '<div class="productText">' +
              label(g.brand) +
              '<h3>' +
              g.name +
              '</h3><small>' +
              description(g) +
              '</small><div class="spread"><span class="' +
              (equipped ? 'aqua' : 'gold') +
              '">' +
              (s === -1
                ? g.slot
                : equipped
                  ? icon('check', 17) + ' Equipped'
                  : state.owned.includes(g.id)
                    ? 'Owned'
                    : coins(g.price) + (locked(g) ? ' · Level ' + needs(g) : '')) +
              '</span><span>' +
              (s === -1 ? 'Change' : 'Details') +
              '</span></div></div>',
            'product ' + (equipped ? 'equipped' : ''),
          )
        })
        .join('') || '<p class="blank">No matching gear. Try another filter.</p>'
  }
  if (s !== -1) {
    $('#gearBrand').onchange = (ev) => {
      shopBrand = ev.target.value
      refresh()
    }
    $('#gearQuery').oninput = (ev) => {
      shopQuery = ev.target.value
      refresh()
    }
    $('#gearFilter').onchange = (ev) => {
      shopFilter = ev.target.value
      refresh()
    }
  }
  refresh()
}
function priceReference({ listing, ref, price }) {
  if (!listing) return ''
  const { amount, currency, source, estimated, note } = listing
  const value = amount.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 })
  const basis = estimated ? 'Comparable' : 'Reference'
  const text = [ref?.note, note].filter(Boolean).map(esc).join(' ')
  const spec = ref && ref.source !== source ? ' ' + link(ref.source, 'Model details') : ''
  return '<div class="priceBasis"><div class="spread wrapRow"><span class="gold">' +
    coins(price) + ' credits</span>' + link(source, basis + ' · ' + currency + ' ' + value) +
    '</div>' + (text || spec ? '<small>' + text + spec + '</small>' : '') + '</div>'
}
function withItem(g) {
  const test = { ...state, equipped: [...state.equipped], owned: [...state.owned, g.id] }
  test.equipped[g.s] = g.id
  return test
}
const gearInspector = (buoy, fins) => `<div class="finShowroom"><div id="finStage" class="finStage"><small>In-game model · Drag to rotate</small></div>
  <div class="finAngles" role="group" aria-label="Equipment views">
   <button data-angle="front" aria-pressed="true">${buoy ? 'Top' : 'Front'}</button>
   <button data-angle="side" aria-pressed="false">Side</button>
   <button data-angle="back" aria-pressed="false">${buoy ? 'Base' : 'Back'}</button>
   ${fins ? '<button data-flex aria-pressed="false">Flex</button>' : ''}
  </div></div>`
async function product(id) {
  share('gear',id)
  const g = gear.find((a) => a.id === id),
    owned = state.owned.includes(id),
    equipped = state.equipped[g.s] === id
  const current = gear.find((x) => x.id === state.equipped[g.s])
  const test = withItem(g)
  const fins = g.s < 2
  const buoy = g.s === 10 && modelled(g)
  const model = inspected(g)
  const ev = fittedEvent(events[state.code], state.tune)
  const proposed = loadout(test, ev).perks
  const diff = kitEffects(proposed, loadout(state, ev).perks)
  const inactive = (g.s === 7 && !proposed.beltKg) || (g.s === 8 && !proposed.neckKg)
  const compare = !applies(g.s, ev) ? (state.code === 'VWT' && g.s < 2
    ? 'Choose ' + (g.s === 1 ? 'Monofin' : 'Bifins') + ' for the ascent in Dive setup.' : 'No bonus in this event') : inactive
    ? 'Set a weight in Tune kit to use this item' : diff || 'No change in stats'
  show(
    'item',
    g.name,
    (model ? '<div class="finDetail">' + gearInspector(buoy, fins) : '') +
      '<div class="stack productInfo">' +
      (model ? '' : productPhoto(g)) +
      '<div class="spread productBrand">'+label(esc(g.brand))+copyAction()+'</div>' +
      '<div class="spread wrapRow productGain"><h3>' + description(g) + '</h3>' +
      (g.price ? '<span class="gold">' + coins(g.price) + '</span>' : '') + '</div>' +
      (equipped
        ? btn('close', icon('check', 19) + 'Equipped', 'secondary')
        : owned
          ? btn('buy.' + id, 'Equip', 'primary')
          : locked(g) ? btn('close', 'Opens at level ' + needs(g) + '. You are level ' + fitness(state.training, state.code).level, 'secondary')
          : state.credits >= g.price
            ? btn('buy.' + id, 'Buy & equip  ' + coins(g.price), 'primary')
            : btn('close', 'Earn ' + n(g.price - state.credits) + ' more credits', 'secondary')) +
      (fins || buoy ? btn('tryGear.' + g.id, icon('play', 18) + (buoy ? 'See it on the water' : 'Watch a dive'), 'secondary') : '') +
      '<details class="productSpecs"' + (fullControls ? ' open' : '') +
        '><summary>Specs & comparison</summary><div class="stack">' +
      '<p>' + esc(g.slot) + ' · ' + esc(slots[g.s][4]) + '</p>' +
      (equipped
        ? ''
        : '<p class="sub">Replacing ' +
          current.brand +
          ' ' +
          current.name +
          '<br>' +
          state.code +
          ' · ' +
          compare +
          '</p>') +
      priceReference(g) +
      (g.s === 2 && !lensStyle(g.id) && g.id !== sphera
        ? '<p>The game uses a shared low-volume mask shape. Lens and skirt details vary on the real equipment.</p>'
        : fins ? '<p>Shown in stock colors. Your dive uses the accents and flex selected in Tune kit.</p>' : '') +
      (g.s === 6 ? '<p>Fitted automatically in the pool. For depth, choose Club fluid goggles under Face gear at the buoy. Keep using Equalize.</p>' :
        lensStyle(g.id) ? '<p>Your diver wears these with the selected nose clip. Both hands stay free when you tap Equalize.</p>' :
        g.s === 2 ? '<p>This mask covers the nose. Select goggles to use a clip instead.</p>' : '') +
      (brandDetails[g.brand]
        ? '<details class="gearFacts"><summary>More about ' +
          esc(g.brand) +
          '</summary>' +
          detailNote(g.brand) +
          '</details>'
        : '') +
      '<p class="sub">' +
      'Balance ' + n(state.credits) +
      ' credits' +
      (owned || state.credits < g.price ? '' : ' · After purchase ' + n(state.credits - g.price)) +
      '</p></div></details></div>' +
      (model ? '</div>' : ''),
    model,
  )
  if (model) {
    const host = $('#finStage')
    try {
      const { inspectFin } = await import('./fin-view.ts')
      if (!host.isConnected || !sheet.open) return
      // The shop shows stock finishes. Only apply the diver's stiffness
      // here. The dive preview and equipped rig wear their chosen accents.
      studioView = inspectFin(host, { ...studioKit(g), flex: state.tune?.flex })
    } catch (err) {
      if (!host.isConnected || !sheet.open) return
      const retry = document.createElement('button')
      retry.className = 'secondary'
      retry.textContent = 'Reload preview'
      retry.onclick = () => location.reload()
      host.replaceChildren(document.createTextNode('3D preview unavailable.'), retry)
      host.classList.add('previewUnavailable')
      host.nextElementSibling.hidden = true
      console.error(err)
    }
  }
}
function navigate(a, b?) {
  if (a === 'shop') return shop(b===undefined?-2:b)
  if (a === 'log' || a === 'tour') return logbook(a === 'tour' ? 'World tour' : b)
  if (a === 'records' && (b === 'Leaders' || b === 'Recent')) return resultsPage('Athletes', { group: b })
  if (a === 'records') return resultsPage(b || 'Leading marks')
  if (a === 'guide') return field(b || 'Play')
}
function more(a, b) {
  if (a === 'technique') return review(null, false, state.site, null, { technique: b })
  if (a === 'lungSize') {
    const keep = page.scrollTop
    state.training.lungs = lungSize(Number(b) / 10)
    save()
    logbook('Training')
    page.scrollTop = keep
    page.querySelector('.lungChoices [aria-pressed=true]')?.focus({ preventScroll: true })
    return
  }
  if (a === 'workshop') return workshop()
  if (a === 'stage') startStage(+b)
  if (a === 'entry') {
    const l = state.logs[+b]
    if (!l) return
    show('entry', cardName(l), resultBody(l))
    connectProfile(l)
  }
  if (a === 'slot') shop(+b, '', 'All items', +b === -1 ? '' : shopBrand)
  if (a === 'brand') {
    close()
    return shop(-2, '', 'All items', brands[+b].name)
  }
  if (a === 'item') product(b)
  if (a === 'tryGear')
    return review(
      null,
      false,
      0,
      gear.find((g) => g.id === b),
    )
  if (a === 'buy') {
    const keep = page.scrollTop
    // The other tab may have spent the credits this page still shows.
    saved.read(state)
    const item = gear.find(g => g.id === b), level = needs(item)
    if (!state.owned.includes(b) && fitness(state.training, state.code).level < level) return notify('Opens at level ' + level)
    if (!buy(state, b)) return notify('Not enough credits')
    save()
    close()
    returnToPage()
    shop(shopSlot, shopQuery, shopFilter, shopBrand)
    page.scrollTop = keep
    if (state.owned.includes(b)) notify(gear.find((g) => g.id === b).name + ' equipped')
  }
  if (a === 'joke') {
    joke = (joke + 1) % wisdom.length
    showJoke()
  }
  if (a === 'discipline' || a === 'cup' || a === 'practice') {
    const site = events[b].pool ? 4 : sites[state.site].pool ? 0 : state.site
    config = {
      code: b,
      system: state.system,
      site,
      target: trainingGoal(state.training, b, sites[site]),
      mode: a === 'cup' ? 'Competition' : 'Training',
      race: state.race,
      assist: state.assist,
      lighting: state.lighting,
      headTorch: state.headTorch,
    }
    setup(false)
  }
  if (a === 'load') loadMore()
}

const directory = atlas({ $, link, btn, esc, label, bg, show, select, passport, copyAction })
let joke = Math.floor(Math.random() * wisdom.length),
  loadMore = () => {}
function folded(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}
function resultsPage(t, filters?) {
  listing = t
  pageOf(
    'records',
    pageTop('Records', btn('guide.Disciplines', 'Discipline guide', 'secondary')) +
      tabs('records', ['Leading marks', 'Record history', 'Athletes', 'Portraits'], t) +
      '<div id="catalog"></div>',t,
  )
  catalog(t === 'Athletes' || t === 'Portraits' ? 'athlete' : 'record', filters)
}
function identity(p, name, details) {
  return btn(
    'person.' + p.idx,
    likeness(p, esc) + '<span><b>' + esc(name) + '</b> ' +
      (p.memorial ? '<small>' + esc(p.memorial.years) + '</small> ' : '') + details + '</span>',
    'athleteLink',
  )
}
function openResult(r) {
  if (!r) return
  const changing = modal === 'progress'
  const point = changing && document.activeElement?.classList.contains('resultPoint')
  share('progress', resultId(r), changing)
  show('progress', esc(r.disc) + ' · Records', resultPanel(r, {
    btn, esc, link, copyAction,
    identity: (m) => identity(profileOf(m.name), m.name, '<small>' + esc(m.country) + '</small>'),
  }))
  if (changing) {
    const focus = point ? '.resultPoint[aria-pressed="true"]' : '.resultSwitch .selected'
    sheet.querySelector(focus)?.focus({preventScroll: true})
  }
}
function detailNote(brand) {
  const [info, url] = brandDetails[brand]
  return '<p>' + esc(info) + ' ' + link(url, 'Source') + '</p>'
}
function catalog(type, filters={}) {
  const isBrand = type === 'brand',
    isAthlete = type === 'athlete',
    gallery = isAthlete && listing === 'Portraits',
    isRecord = type === 'record'
  const data = isRecord
    ? records
        .filter((r) => !!r.history === (listing === 'Record history'))
        .sort((a, b) => b.date.localeCompare(a.date))
    : gallery
      ? Array.from(portraits.keys(), profileOf)
      : isBrand ? brands : roster
  const categories = [
    ...new Set(data.flatMap((r) => (isBrand ? r.categories : isAthlete ? r.disc.split(', ') : r.disc))),
  ].sort()
  const description = gallery
    ? 'Open a portrait for credits and results. In the athlete list, a camera beside initials means a photo is linked in the profile.'
    : isBrand ? brandNotes : isAthlete ? athleteNotes : recordNotes
  const placeholder = gallery
    ? 'Find athlete'
    : isBrand ? 'Find a brand or product' : 'Find an athlete, country or event'
  $('#catalog').classList.toggle('portraitCatalog', gallery)
  $('#catalog').innerHTML =
    '<div class="filters"><input id="query" type="search" placeholder="' +
    placeholder +
    '" aria-label="Search" maxlength="96">' +
    select('cat', [isBrand ? 'All categories' : 'All disciplines', ...categories], null, 'Category') +
    (isAthlete && !gallery
      ? select('scope', ['All athletes', ['Leaders', 'Leading marks'], ['Recent', '2025–26 marks'],
          'Record archive', 'C-41 showcase'], null, 'Athlete group')
      : '') +
    (isRecord
      ? select('fed', ['Both federations', 'AIDA', 'CMAS'], null, 'Federation') +
        select(
          'gender',
          [
            ['all', 'All divisions'],
            ['F', 'Women'],
            ['M', 'Men'],
          ],
          'all',
          'Division',
        )
      : '') +
    '</div>' +
    '<div class="spread catalogNotes"><small>' +
    esc(description) +
    '</small><div class="catalogCount"><b class="aqua" id="total"></b>' +
    (isRecord && listing === 'Leading marks' ? btn('records.Leaders', 'All leaders', 'chip') : '') +
    (gallery || listing === 'Record history' ? btn('records.Recent', '2025–26 athletes', 'chip') : '') +
    (isBrand ? '' : copyAction()) + '</div></div><div id="items" class="' +
    (isBrand ? 'grid' : gallery ? 'portraitGrid' : 'rows') +
    '"></div><div id="more"></div>'
  let items = [],
    displayed = 0
  let byMark
  function render(r) {
    if (isBrand)
      return (
        '<article class="panel stack maker"><div class="spread"><h3>' +
        esc(r.name) +
        '</h3>' +
        link(r.source) +
        '</div><small class="aqua">' +
        r.categories.join(' · ') +
        '</small><p>' +
        esc(r.note) +
        '</p>' +
        detailNote(r.name) +
        '<small>In the shop · ' +
        gear
          .filter((g) => g.brand === r.name)
          .map((g) => esc(g.name))
          .join(' · ') +
        '</small>' +
        btn('brand.' + brands.indexOf(r), 'View gear', 'secondary') +
        '</article>'
      )
    if (gallery)
      return btn(
        'person.' + r.idx,
        likeness(r, esc) + '<span class="portraitTitle"><small>' +
          esc(r.country + (r.memorial ? ' · ' + r.memorial.years : '')) + '</small><b>' + esc(r.name) + '</b></span>',
        'portraitCard',
      )
    if (isAthlete)
      return (
        '<div class="person">' +
        identity(r, r.name, '<small>' + esc(r.country) + '</small><small class="aqua">' + esc(r.disc) + '</small>') +
        '<p>' +
        (byMark ? byMark.get(r).map(m => esc(m.disc + ' ' + m.mark + ' · ' + m.org +
          ' · ' + m.date + (m.pending ? ' · Provisional' : ''))).join('<br>') : esc(r.note)) +
        '</p>' +
        btn('person.' + r.idx, 'Profile', 'chip', 'aria-label="Profile for ' + esc(r.name) + '"') +
        '</div>'
      )
    return (
      '<div class="mark"><div><strong>' +
      esc(r.disc) +
      '</strong><small>' +
      r.org +
      ' · ' +
      (r.sex === 'F' ? 'Women' : 'Men') +
      '</small></div><div>' +
      identity(profileOf(r.name), r.name, '<small>' + esc(r.country) + '</small>') +
      '</div><div><strong class="aqua">' +
      esc(r.mark) +
      '</strong>' +
      (r.pending ? '<small class="gold">Provisional</small>' : '') +
      '</div><div><span>' +
      r.date +
      '</span><small>' +
      esc(r.place) +
      '</small></div><div class="markActions">' +
      btn('progress.' + resultId(r), progression(r).length > 1 ? 'Compare' : 'Details', 'chip',
        'aria-label="View ' + esc(r.name + ' · ' + r.org + ' ' + r.disc + ' · ' + r.date) + '"') +
      link(r.source) +
      '</div></div>'
    )
  }
  loadMore = () => {
    const next = items.slice(displayed, displayed + (gallery ? 48 : 40))
    $('#items').insertAdjacentHTML('beforeend', next.map(render).join(''))
    displayed += next.length
    $('#more').innerHTML = displayed < items.length ? btn('load', 'Show more', 'secondary') : ''
  }
  const fields = {query:'q',cat:'discipline',fed:'federation',gender:'division',scope:'group'}
  const inputs=[...document.querySelectorAll<HTMLSelectElement | HTMLInputElement>('#catalog .filters input,#catalog .filters select')]
  if(!isBrand)for(const el of inputs){
    const value=filters[fields[el.id]]
    if(value==null)continue
    if(el instanceof HTMLInputElement)el.value=value
    else {
      const choice=[...el.options].find(o=>folded(o.value)===folded(value))
      if(choice)el.value=choice.value
    }
  }
  function filter() {
    if (!isBrand) {
      const active=Object.fromEntries(inputs.filter(el=>el instanceof HTMLInputElement||el.selectedIndex>0)
        .map(el=>[fields[el.id],el.value]))
      filtered=recordAddress(listing,active)
      setAddress(filtered,true)
      const manual=$('#catalog .manualLink')
      if(manual) manual.remove()
    }
    const keyword = folded($('#query').value)
        .trim()
        .replace(/(\d)x50/g, '$1×50'),
      cat = $('#cat')
    const scope = $('#scope')?.value
    byMark = scope === 'Leaders' || scope === 'Recent'
      ? recordHolders(scope, cat.selectedIndex ? cat.value : '') : null
    items = (byMark ? [...byMark.keys()] : data).filter((r) => {
      if (scope === 'Record archive' && !r.marks.length) return false
      if (scope === 'C-41 showcase' && !r.appearance) return false
      const searchFields = [r.name, r.country, r.alias]
      if (byMark) searchFields.push(...byMark.get(r).flatMap(m => [m.name, m.disc, m.place, m.mark, m.date, m.org]))
      else searchFields.push(r.disc)
      if (!gallery && !byMark) {
        searchFields.push(r.note, r.place, r.org, r.date, r.mark, r.categories)
        if (isBrand)
          searchFields.push(brandDetails[r.name][0], ...gear.filter((g) => g.brand === r.name).map((g) => g.name))
        else if (isAthlete)
          searchFields.push(r.story?.[0], ...r.marks.flatMap((m) => [m.name, m.place, m.mark, m.date, m.org]))
        else searchFields.push(profileOf(r.name).name)
      }
      const haystack = folded(searchFields.join(' '))
      if (!keyword.split(/\s+/).every((q) => haystack.includes(q))) return false
      if (
        cat.selectedIndex && !byMark &&
        !(isBrand ? r.categories : isAthlete ? r.disc.split(', ') : [r.disc]).includes(cat.value)
      )
        return false
      if (
        isRecord &&
        (($('#fed').selectedIndex && r.org !== $('#fed').value) ||
          ($('#gender').selectedIndex && r.sex !== $('#gender').value))
      )
        return false
      return true
    })
    displayed = 0
    $('#total').textContent =
      items.length +
      ' ' +
      (isBrand ? 'brand' : isAthlete ? 'athlete' : 'mark') +
      (items.length === 1 ? '' : 's')
    $('#items').innerHTML = items.length
      ? ''
      : '<p class="blank">No matches. Try a different name or discipline.</p>'
    loadMore()
  }
  inputs.forEach((c) => (c.oninput = filter))
  filter()
}
function showJoke() {
  const [title, phrase] = wisdom[joke]
  $('#jokes').innerHTML =
    '<div class="memeText"><div class="label">On the platform</div><h2>' +
    title +
    '</h2><p>' +
    phrase +
    '</p>' +
    btn('joke', icon('rotate', 17) + 'Another one', 'primary') +
    '</div>'
}
function field(t) {
  guideTab = t
  let html =
    pageTop('Field guide', btn('tour', icon('trophy', 18) + 'World tour', 'secondary')) +
    tabs(
      'guide',
      [
        'Play',
        'Disciplines',
        'Competition',
        'Dive sites',
        'Deep pools',
        'Brands',
        'Communities',
        'Surface interval',
        'Sources',
      ],
      t,
    )
  if (t === 'Play')
    html +=
      '<div class="playGrid"><div class="panel stack"><h3>Controls</h3>' +
      howToPlay(touchHints.matches, btn, icon('camera', 17)) + safety +
      '</div><div class="stack"><article class="panel stack"><h3>First white card</h3><p>Start a 10 m bifins dive. Hold the kick control to gain speed. Tap Equalize as the gauge fills. Follow the rope, take a tag at the bottom and swim back. Complete the surface prompts for your selected system. A white card builds endurance and bifins technique.</p>' +
      '<p>Tap a split to replay a pool length, descent, plate turn or ascent. In Training, repeat the same target, site, discipline and rules. For depth dives, match the EQ setting too. The gold marker follows your last matching white card while the replay is saved.</p>' +
      btn('log.Training', icon('water', 19) + 'My training goals', 'secondary') +
      '</article><article class="panel stack"><h3>Build a kit</h3><p>White cards and world tour stages earn credits. Bifins and monofins occupy separate slots. The game selects compatible equipment for each event. In Tune kit, test suit thickness and belt weight at three depth sites. In the pool, split the load between the waist and neck to change trim. You can also adjust your setup at the surface before a dive. Positive buoyancy lifts your diver. Negative buoyancy pulls them down.</p>' +
      btn('shop', 'Gear shop', 'secondary') +
      '</article><article class="panel stack"><h3>Underwater photography</h3><p>Explore the Catalina kelp forest, three tropical reefs or the sand flats at La Jolla Shores. Track a subject, swim near, then coast until it is calm and turns side on, with the light on it. Three stars earn 130 credits. Visit the album to save a photo.</p>' +
      '<p>For the field journal, stop kicking and keep the animal in frame until the ring fills. Take a photo to log your sighting. Look for a new daily subject in Explore.</p>' +
      btn('explore', 'Explore wildlife', 'secondary') +
      '</article><article class="panel stack"><h3>Chase a medal</h3><p>Each cup combines four events. Open any event in the standings, set your target and improve your best white card.</p>' +
      btn('log.Cups', 'Cup standings', 'secondary') +
      '</article></div></div>'
  if (t === 'Disciplines')
    html +=
      '<div class="grid">' +
      Object.entries(events)
        .map(
          ([code, e]) =>
            '<article class="panel stack">' +
            label((e.show ? 'Exhibition' : e.pool ? 'Pool' : 'Depth') + ' · ' + code) +
            '<h3>' +
            esc(e.name) +
            '</h3><p>' +
            e.desc +
            '</p>' +
            btn('discipline.' + code, 'Set up ' + code, 'secondary') +
            '</article>',
        )
        .join('') +
      '</div>'
  if (t === 'Competition')
    html +=
      '<div class="grid">' +
      guide
        .map(([h, b]) => '<article class="panel stack"><h3>' + h + '</h3><p>' + b + '</p></article>')
        .join('') +
      '</div>'
  if (t === 'Dive sites' || t === 'Deep pools') html += '<div id="atlas"></div>'
  if (t === 'Communities') html += '<div class="filters"><input type="search" id="communityQuery" aria-label="Find a community" placeholder="Find a shop, group or city">' +
    select('communityKind',['All groups','Shop','School','Training','Community','Rentals','Tours'],'All groups','Type of group') +
    '<b class="aqua" id="communityCount" aria-live="polite"></b></div>' +
    '<p class="sub">Independent shops, schools and groups. Site buttons open a nearby game scene. They do not indicate an affiliation or a group’s itinerary.</p><div id="groups" class="grid"></div>'
  if (t === 'Brands') html += '<div id="catalog"></div>'
  if (t === 'Surface interval') html += '<div id="jokes"></div>'
  if (t === 'Sources')
    html +=
      '<div class="grid"><article class="panel stack"><h3>Sport and venues</h3>' +
      links.map(([t, u]) => link(u, t)).join('') +
      '</article><article class="panel stack"><h3>About One Breath</h3><p>A Three.js simulation with a fictional diver and an original world tour. The visuals combine 3D models, animated lighting and generated scenery. Each directory entry links to a public reference. Coverage is selective and does not update live.</p>' +
      safety +
      '</article><article class="panel stack"><h3>Credits and storage</h3><p>Results, upgrades and settings stay in this browser on this device. Equipment artwork is illustrative. The brands and federations named here do not sponsor this game.</p>' +
      link('assets/three.LICENSE.txt', 'Three.js license') +
      link('assets/OFL.txt', 'Manrope font license') +
      '</article></div>'
  pageOf('guide', html,t)
  if (t === 'Deep pools' || t === 'Dive sites') directory.cards(t === 'Deep pools')
  if (t === 'Communities') {
    const refresh = () => {
      const q = folded($('#communityQuery').value.trim())
      const type = $('#communityKind').value
      const results = communities.filter(([title,place,kind,id,desc]) =>
        (type === 'All groups' || kind.includes(type)) && folded([title,place,kind,desc,sites[id].name].join(' ')).includes(q))
      $('#communityCount').textContent = results.length+' / '+communities.length
      $('#groups').innerHTML = results.map(([name,city,kind,id,desc,url]) =>
        '<article class="panel stack community">' + label(kind) + '<h3>'+esc(name)+'</h3><b>'+esc(city)+'</b><p>'+esc(desc)+'</p><div class="row wrapRow">'+
        link(url,'Official site')+btn('siteInfo.'+id,icon('pin',15)+esc(sites[id].name),'chip')+'</div></article>').join('') || '<p>No matches. Try a city or clear the filters.</p>'
    }
    $('#communityQuery').oninput = $('#communityKind').onchange = refresh
    refresh()
  }
  if (t === 'Brands') catalog('brand')
  if (t === 'Surface interval') showJoke()
}

async function review(log, previewSite: boolean | string = false, siteId = state.site, fin = null,
  { broadcast = false, sharedDive = undefined, technique = undefined, fromEntry = -1 } = {}) {
  const finishPreview = previewSite === 'finish'
  const returnToDetail = previewSite && modal === 'siteInfo'
  const returnToResult = log && modal === 'results' && state.logs[0]
  const returnEntry = state.logs[fromEntry]
  const sheetScroll = sheet.scrollTop
  if (reviewing) return
  if (inplay) leave(true)
  else close()
  retryView = () => review(log, previewSite, siteId, fin, { broadcast, sharedDive, technique, fromEntry })
  if (technique) share('technique', technique)
  if (broadcast || previewSite) share(broadcast ? 'broadcast' : previewSite, sharedDive || siteId)
  const returnTo = screen,
    scroll = page.scrollTop
  reviewing = true
  game.hidden = false
  menu.hidden = true
  $('#world').hidden = true
  game.innerHTML = ''
  function back(switching = false) {
    playback.mute()
    reviewing = false
    retryView = null
    stopBroadcast = null
    game.hidden = true
    menu.hidden = false
    $('#world').hidden = false
    if (switching) return
    if (returnToResult && returnToResult === state.logs[0]) {
      showResult()
      sheet.scrollTop = sheetScroll
    } else if (fin) {
      page.scrollTop = scroll
      product(fin.id)
    } else if (technique) {
      returnToPage(['log', 'Training'])
      logbook('Training')
      page.scrollTop = scroll
      page.querySelector('[data-do="technique.' + technique + '"]')?.focus({ preventScroll: true })
    } else if (log) {
      returnToPage(['log', returnTo === 'log' ? tab : 'Recent'])
      logbook(returnTo === 'log' ? tab : 'Recent')
      page.scrollTop = scroll
      if (returnEntry && returnEntry === state.logs[fromEntry]) {
        more('entry', fromEntry)
        sheet.scrollTop = sheetScroll
      }
    } else if (previewSite) {
      page.scrollTop = scroll
      returnToPage(returnToDetail ? ['info', siteId] : currentPage)
      if (returnToDetail) {
        directory.info(siteId)
      }
    } else {
      returnToPage(['home', state.site])
      menuView()
    }
  }
  try {
    if (!sharedDive?.paused) activateAudio()
    const { playFilm, demo, publicDemo, techniqueDemo } = await import('./film.ts')
    if (technique) {
      stopBroadcast = playFilm(game, state, techniqueDemo(technique, state.training), back, bindSound)
      return
    }
    if (sharedDive) {
      // Only public demos are reproducible in another browser. Keep
      // personal log entries and training data out of the fragment.
      stopBroadcast = playFilm(game, state, publicDemo(sharedDive), back, bindSound, (cueAt, camera, paused, graph) =>
        share(previewSite, { ...sharedDive, cueAt, camera, paused, graph }, true))
      return
    }
    const place = sites[siteId]
    const loaner = broadcast || finishPreview
    const code = loaner
      ? place.pool
        ? 'DYN'
        : 'CWT'
      : fin
        ? fin.s === 0 ? 'CWTB' : 'CWT'
        : previewSite
          ? place.pool
            ? 'DYNB'
            : 'CWTB'
          : state.code
    const target = loaner
      ? place.pool
        ? 100
        : Math.min(40, previewTarget(place))
      : fin
        ? 25
        : previewSite
          ? previewTarget(place)
          : state.target
    const kit = loaner ? withItem(gear.find((g) => g.id === '1-7')) : fin ? withItem(fin) : state
    const item = log || demo(code, siteId, target, loadout(kit, events[code], place).perks, state.system,
      undefined, 0, 0, undefined, false, 'stock', state.mode)
    if (!log && !fin) item.weather = snapshot(place)
    if (broadcast) item.broadcast = true
    if (fin?.s === 10) item.tryFloat = fin.name
    else if (fin) item.tryFin = fin.name
    if (previewSite) item.preview = true
    if (finishPreview) item.finishPreview = true
    const stop = playFilm(game, state, item, back, bindSound)
    stopBroadcast = stop
  } catch (err) {
    console.error(err)
    const reopen = retryView
    back()
    noView(err, reopen)
  }
}

let surveyTools, reserves
let exploreGeneration = 0
async function exploration(section = 'Free swim') {
  const generation = ++exploreGeneration
  const id = 'explore'
  pageOf(id, pageTop('Explore') + '<p>Preparing the water…</p>', section)
  try {
    const [lib, water] = await Promise.all([import('./survey.ts'), import('./wildlife.ts')])
    surveyTools = lib
    reserves = water.reserves
  } catch (err) {
    console.error(err)
    notify('Could not load the free swim.')
    menuView()
    return
  }
  if (screen !== id || generation !== exploreGeneration) return
  const marks = state.surveys || {},
    total = Object.values(marks).reduce((t, x) => t + x.stars, 0)
  let html =
    pageTop('Explore', '<b class="gold">' + total + ' / ' + reserves.length * 9 + ' ★</b>') +
    tabs('explore', ['Free swim', 'Photo album', 'Field journal'], section)
  if (section === 'Field journal') {
    const sightings = state.sightings || {}
    html += '<div class="journalIntro"><div><h3>' + Object.keys(sightings).length +
      ' / ' + reserves.reduce((count, r) => count + r.species.length, 0) + ' sightings</h3><p>Give the animal room. Release Swim, wait for the ring to fill and take a photo. ' +
      'Your first quiet shot of each subject earns ' + sightingBonus + ' credits.</p></div>' + copyAction() + '</div>' +
      '<div class="grid journal">'
    for (const [z, area] of reserves.entries()) for (const [i, name] of area.species.entries()) {
      const key = z + '-' + i, seen = sightings[key]
      const [kind, detail, source] = fieldNote(z, name)
      html += '<article class="panel entryNote' + (seen ? ' logged' : '') + '">' +
        '<div class="spread">' + label(area.name) + (seen ? icon('check',20) : icon('eye',20)) + '</div>' +
        '<div class="journalArt">' + silhouette(kind) + '</div><h3>' + name + '</h3>' +
        '<small>' + (seen ? date(seen.when) + ' · ' + seen.depth.toFixed(1) + ' m deep · ' +
          seen.distance.toFixed(1) + ' m away' : 'Awaiting a quiet shot') + '</small>' +
        '<p>' + detail + ' ' + link(source,'Species guide') + '</p>' +
        btn('survey.' + key, icon('camera', 18) + (seen ? 'Revisit' : 'Find subject'), 'secondary') + '</article>'
    }
    html += '</div>'
  } else if (section === 'Photo album') {
    html += '<div class="grid album">'
    // Animals that live in a reef are listed with its subjects. A passing
    // school only appears once it has been photographed.
    const bonus = surveyTools.bonusPhotos
    const album = reserves.flatMap((r, z) => [...r.species.map((name, i) => ({ key: z + '-' + i, revisit: z + '-' + i, name, zone: z, label: '' })),
      ...bonus.filter(b => b.resident && b.zone === z)])
    album.unshift(...bonus.filter(b => !b.resident && marks[b.key] && surveyTools.readPhoto(b.key)))
    for (const { key: k, name: nm, zone, revisit, label: kind } of album) {
      const m = marks[k], r = reserves[zone], picture = m && surveyTools.readPhoto(k)
      html +=
        '<article class="panel tourStage">' +
        (picture
          ? '<button class="photoOpen" data-do="photo.' +
            k +
            '" aria-label="Open ' +
            nm +
            '"><img src="' +
            picture +
            '" alt="' +
            nm +
            '"></button>'
          : '<div class="albumEmpty">' + icon('camera', 36) + '</div>') +
        '<div class="stack"><div class="spread">' +
        label(r.name) +
        '<span class="gold">' +
        (kind || surveyTools.starText(m?.stars || 0)) +
        '</span></div><h3>' +
        nm +
        '</h3><small>' +
        (m ? date(m.when) + ' · ' + m.depth + ' m' : 'Awaiting first photo') +
        '</small>' +
        btn(picture ? 'photo.' + k : 'survey.' + revisit, picture ? 'View shot' : 'Find subject', 'secondary') +
        '</div></article>'
    }
    html += '</div>'
  } else {
    const daily = dailySubject(), r = reserves[daily.zone], name = r.species[daily.subject]
    const completed = state.surveyDay === daily.day
    html += '<section class="dailyReef">' + silhouette(fieldNote(daily.zone, name)[0]) +
      '<div>' + label('Daily sighting · ' + (completed ? 'Completed' : '+' + dailyBonus + ' credits')) +
      '<h3>' + name + ' · ' + r.name + '</h3>' +
      '<p>' + (completed ? 'A new subject arrives at midnight UTC.' :
        'Release Swim, let the ring fill and take a quiet shot.') + '</p></div>' +
      (completed ? btn('explore.Field journal', icon('book',18) + 'Field journal', 'secondary') :
        btn('survey.' + daily.key, icon('camera',18) + 'Find subject', 'primary')) + '</section>'
    html += nightCard(state.logs, btn, icon, asset('assets/casino-point.webp'))
    html +=
      '<div class="grid journeys">' +
      '<article class="panel tourStage"><div class="surveyPhoto" style="' + bg(sites[ringSite]) +
      '"></div><div class="stack"><div class="spread">' + label('Any open-water site') +
      '<span class="gold">' + (readRings(localStorage).best ? 'Best ' + readRings(localStorage).best : 'New') +
      '</span></div><h3>Bubble rings</h3><p>Blow a silver ring under water, let it widen and swim up through the middle.</p>' +
      '<small>Just for fun · No cards or credits</small>' +
      btn('rings', icon('goal', 20) + 'Blow rings', 'primary') + '</div></article>' +
      '<article class="panel tourStage"><div class="surveyPhoto" style="' +
      bg(sites[1]) +
      '"></div><div class="stack"><div class="spread">' + label(sites[1].place) +
      '<span class="gold">' + (state.archVisited ? 'Crossed ' + icon('check', 16) : coins(120)) +
      '</span></div><h3>The Arch</h3><p>Leave the Blue Hole through a vaulted passage. Look back from the Red Sea.</p>' +
      '<small>Virtual swim · No timer or breath meter</small>' +
      btn('arch', icon('water', 20) + 'Swim the Arch', 'primary') + '</div></article>' +
      reserves
        .map((r, z) => {
          const s = sites[r.site], residents = surveyTools.bonusPhotos.filter(b => b.resident && b.zone === z),
            stars = r.species.reduce((sum, n, i) => sum + (marks[z + '-' + i]?.stars || 0), 0)
          return (
            '<article class="panel tourStage"><div class="surveyPhoto" style="' +
            bg(s) +
            '"></div><div class="stack"><div class="spread">' +
            label(s.place) +
            '<span class="gold">' +
            stars +
            ' / 9 ★</span></div><h3>' +
            r.name +
            '</h3><p>' +
            r.brief +
            '</p><small>' +
            [...r.species, ...residents.map(b => b.name)].join('&nbsp;· ') +
            '</small>' +
            btn(
              'survey.' + z,
              icon('camera', 20) + 'Free swim',
              'primary',
              'aria-label="Swim at ' + r.name + '"',
            ) +
            (residents.length ? '<div class="buttons">' + residents.slice(0, 2).map(b =>
              btn('survey.' + b.revisit, b.name.replace('Red Sea l', 'L'), 'secondary', 'style="flex:1" aria-label="Find the ' + b.name + '"')).join('') + '</div>' : '') +
            '</div></article>'
          )
        })
        .join('') +
      '</div><div class="surveyGuide panel"><div><h3>Photograph marine life</h3><p>Fit the whole animal in the frame. Three stars need all four marks: near, calm, side on and lit. They pay 20, 60 and 130 credits in all. These are fictional wildlife encounters.</p></div><div><h3>Movement</h3><p>' + (touchHints.matches
        ? 'With Track on, hold Swim to follow at photo range. Hold Back up to reverse. Drag to steer and to look up or down. The eye changes the view, Surface takes you up.'
        : 'With Track on, hold Swim or W to follow at photo range. Hold Back up or S to reverse. Drag to steer freely. Use Q to rise, E to dive, C for chase view or R to surface.') + '</p></div><div><h3>Photography</h3><p>' + (touchHints.matches ? 'Tap Track to follow an animal, Next subject to change it, 1× to zoom and Photo to take the picture.'
        : 'Press T to track, N to change subject, Z to zoom and F for a photo.') + ' Your best shots stay in this browser. Breathe normally while playing.</p></div></div>'
  }
  pageOf(id, html,section)
}
function viewPhoto(key) {
  const src = surveyTools.readPhoto(key)
  const visitor = surveyTools.bonusPhotos.find(b => b.key === key)
  const revisit = visitor?.revisit ?? key
  const [z, i] = revisit.split('-').map(Number)
  const r = reserves[z],
    name = visitor?.name ?? r.species[i],
    entry = state.surveys[key]
  if (!src || !entry) return
  show(
    'photo',
    name,
    '<div class="stack"><img class="fullShot" src="' +
      src +
      '" alt="' +
      name +
      '"><div class="spread"><span>' +
      r.name +
      ' · ' +
      entry.depth +
      ' m</span><b class="gold">' +
      (visitor ? visitor.label : surveyTools.starText(entry.stars)) +
      '</b></div><div class="buttons"><a class="download" download="One-Breath-' +
      name.replaceAll(' ', '-') +
      '.jpg" href="' +
      src +
      '">Save JPEG</a>' +
      btn('survey.' + revisit, visitor?.again ?? 'Revisit subject', 'secondary') +
      '</div></div>',
    true,
  )
}
async function archTrip() {
  if (reviewing || inplay) return
  close()
  reviewing = true
  game.hidden = false
  menu.hidden = true
  $('#world').hidden = true
  share('arch')
  retryView = archTrip
  game.innerHTML = '<div class="loading">Dahab · The Arch</div>'
  function back() {
    playback.mute()
    reviewing = false
    retryView = null
    stopBroadcast = null
    if (currentPage) returnToPage()
    game.replaceChildren()
    game.hidden = true
    menu.hidden = false
    $('#world').hidden = false
    if (!linking && screen === 'explore') exploration(String(currentPage[1] ?? 'Free swim'))
  }
  try {
    activateAudio()
    const { exploreArch } = await import('./arch-swim.ts')
    const event = fittedEvent(events[state.code], state.tune).style === 'mono' ? events.CWT : events.CWTB
    game.replaceChildren()
    stopBroadcast = exploreArch(game, state, loadout(state, event, sites[1]).perks, event.style, save, back, bindSound)
  } catch (error) {
    console.error(error)
    back()
    noView(error, archTrip)
  }
}
// From the menu it opens at the site on the page, if that has room for it.
function ringsHere() {
  return ringRoom(sites[state.site]) ? 'rings.' + state.site : 'rings'
}
// Bubble rings, at any site with open water. It is not a dive, and nothing of
// it goes into the save.
async function ringTrip(site = ringSite) {
  if (reviewing || inplay) return
  close()
  reviewing = true
  game.hidden = false
  menu.hidden = true
  $('#world').hidden = true
  share('rings', site)
  retryView = () => ringTrip(site)
  game.innerHTML = '<div class="loading">Bubble rings</div>'
  let left = false
  function back() {
    left = true
    playback.mute()
    reviewing = false
    retryView = null
    stopBroadcast = null
    if (currentPage) returnToPage()
    game.replaceChildren()
    game.hidden = true
    menu.hidden = false
    $('#world').hidden = false
    if (!linking && screen === 'explore') exploration(String(currentPage[1] ?? 'Free swim'))
  }
  try {
    activateAudio()
    const { playRings } = await import('./ring-scene.ts')
    await painted()
    game.replaceChildren()
    const stop = await playRings(game, state, site, {
      gear: id => loadout(state, events.CWTB, sites[id]).perks,
      bindSound,
      moved(id) {
        site = id
        share('rings', id, true)
      },
      link: () => linksHistory.url,
      done: back,
    })
    // Somebody can leave, and start again, while the scene still opens.
    if (!left) stopBroadcast = stop
  } catch (error) {
    console.error(error)
    if (left) return
    back()
    noView(error, () => ringTrip(site))
  }
}
async function expedition(zone, subject) {
  if (reviewing || !surveyTools) return
  const site = reserves[zone].site
  retryView = () => expedition(zone, subject)
  share('swim', subject == null ? site : { site, subject })
  reviewing = true
  game.hidden = false
  menu.hidden = true
  $('#world').hidden = true
  game.innerHTML = ''
  activateAudio()
  function back() {
    playback.mute()
    reviewing = false
    retryView = null
    stopBroadcast = null
    const section = screen === 'explore' ? currentPage[1] : 'Free swim'
    returnToPage(['explore', section])
    game.hidden = true
    menu.hidden = false
    $('#world').hidden = false
    if (!linking) exploration(String(section ?? 'Free swim'))
  }
  try {
    stopBroadcast = surveyTools.explore(
      game,
      state,
      zone,
      loadout(state, events.CWTB, sites[reserves[zone].site]).perks,
      save,
      back,
      bindSound,
      subject,
      i => {
        subject = i
        share('swim', { site, subject: i }, true)
      },
    )
  } catch (e) {
    console.error(e)
    back()
    noView(e, () => expedition(zone, subject))
  }
}

async function workshop() {
  const draft = tuning(state.tune)
  const event = fittedEvent(events[state.code], draft)
  const style = event.style
  const option = (id, title, choices, value = draft[id]) =>
    '<label>' + label(title) + select(id, choices, value, title) + '</label>'
  const controls =
    option(
      'blades',
      'Stroke',
      [['bi', 'Bifins'], ['mono', 'Monofin'], ['bare', 'No fins'], ['pull', 'FIM · Line pull'],
        ['vwtBi', 'VWT · Bifins'], ['vwtMono', 'VWT · Monofin']],
      event.finReturn ? (style === 'mono' ? 'vwtMono' : 'vwtBi') : ['mono', 'bare', 'pull'].includes(style) ? style : 'bi',
    ) +
    option(
      'waterTest',
      'Test site',
      [
        [0, 'Bahamas · 27 °C'],
        [2, 'Angelita · 25 °C'],
        [20, 'Taupō · 15 °C'],
        [4, 'Pool · 27 °C'],
      ],
      events[state.code].pool ? 4 : [2, 20].includes(state.site) ? state.site : sites[state.site].fresh ? 2 : 0,
    ) +
    option('flex', 'Blade stiffness', [
      [-1, 'Soft'],
      [0, 'Medium'],
      [1, 'Hard'],
    ]) +
    option('color', 'Accents', [
      [0, 'Original'],
      [1, 'Lagoon'],
      [2, 'Coral'],
      [3, 'Sunrise'],
      [4, 'Lilac'],
      [5, 'Polar'],
    ])
  show(
    'workshop',
    'Tune kit',
    '<div class="studio"><div class="turntable" id="turntable"><small>Drag to rotate</small><strong id="fit"></strong></div><div class="stack"><div class="knobs">' +
      controls +
      '</div><div class="fitFields" id="studioFields"></div><div id="bench" aria-live="polite"></div>' +
      '<small id="fitHelp"></small><div class="buttons">' +
      btn('stockTune', 'Reset', 'secondary', 'id="stockTune"') +
      btn('applyTune', icon('check', 18) + 'Save tuning', 'primary full', 'id="applyTune"') +
      '</div></div></div>',
    true,
  )
  const host = $('#turntable')
  const { trial, preview } = await import('./studio.ts')
  if (!host.isConnected) return
  try {
    studioView = preview(host, state.motion)
  } catch {
    host.querySelector('small').textContent = '3D preview needs WebGL 2'
  }
  function render() {
    const site = +$('#waterTest').value
    const pool = site === 4
    const stroke = $('#blades')
    stroke.querySelector('[value="bare"]').textContent = pool ? 'DNF · No fins' : 'CNF · No fins'
    for (const [test, lane] of [['pull', 'bare'], ['vwtBi', 'bi'], ['vwtMono', 'mono']]) {
      if (pool && stroke.value === test) stroke.value = lane
      stroke.querySelector('[value="' + test + '"]').disabled = pool
    }
    const code = (pool ? { mono: 'DYN', bi: 'DYNB', bare: 'DNF' } :
      { mono: 'CWT', bi: 'CWTB', bare: 'CNF', pull: 'FIM', vwtBi: 'VWT', vwtMono: 'VWT' })[stroke.value]
    const controls = $('#studioFields')
    if (controls.dataset.site !== String(site)) {
      controls.innerHTML = fitFields(events[code], sites[site], draft, select)
      controls.dataset.site = site
    }
    $('#flex').disabled = stroke.value === 'bare' || stroke.value === 'pull'
    for (const key of ['flex', 'color', ...fitKeys(events[code], sites[site])]) draft[key] = +$('#' + key).value
    // Isolate the tuning change by using the same return fins on both
    // runs. Trying a stroke here leaves the player's dive plan intact.
    const test = fit => trial(state, code === 'VWT' ?
      { ...fit, vwtMono: +(stroke.value === 'vwtMono') } : fit, code, site)
    const result = test(draft), base = test(stock), style = result.style
    studioView?.set(result)
    const fins = result.kit.set[+(style === 'mono')],
      suit = result.kit.set[3]
    $('#fit').innerHTML = (style === 'pull' ? 'Free immersion' : style === 'bare' ? 'No fins' : esc(fins.brand + ' ' + fins.name)) +
      '<br>' + esc(suit.brand + ' ' + suit.name) + ' · ' + result.kit.perks.suitMm + ' mm'
    $('#fitHelp').textContent = (pool
      ? 'Waist and neck weights change lift and pitch. Holding the lane against either costs reserve.'
      : code === 'VWT' ? 'The sled carries you down. This preview shows the ascent. Choose your fins in Dive setup.'
      : 'A thicker suit adds lift and saves reserve in cold water. More belt weight helps descent and adds work on ascent.') +
      ' Trials use your diver’s lung volume with fixed endurance.'
    function delta(value, unit) {
      const points = Math.round(value * 100) / 100
      return (points > 0 ? '+' : '') + points.toFixed(2) + unit
    }
    $('#bench').innerHTML =
      label(code + (result.complete ? ' · 25 m vs standard tuning' : ' · Trial ended early')) +
      (!result.complete
        ? '<div class="loss">' + (result.dive.progress >= 25
          ? 'Reached 25 m but missed the return'
          : 'Reached ' + result.dive.progress.toFixed(1) + ' m of 25 m') + '</div>'
        : '<div class="spread"><div><h3>' +
          result.time.toFixed(2) +
          ' s</h3><small>' +
          delta(result.time - base.time, ' s') +
          '</small></div><div><h3>' +
          result.reserve.toFixed(2) +
          '%</h3><small>' +
          delta(result.reserve - base.reserve, ' reserve pts') +
          '</small></div></div>') +
      (pool ? balanceReport(result.dive) : '<div class="liftTest">' + label('Buoyancy · N') +
      '<div class="spread">' +
      result.lift.map(({ depth, force }) =>
        '<div><small>' + depth + ' m</small><b class="' +
        (force >= 0.05 ? 'positive' : force <= -0.05 ? 'negative' : '') +
        '">' + forceLabel(force) + '</b></div>',
      ).join('') +
      '</div></div>')
  }
  $('.knobs').onchange = $('#studioFields').onchange = render
  $('#stockTune').onclick = () => {
    const site = sites[+$('#waterTest').value]
    for (const key of ['flex', 'color', ...fitKeys(events[site.pool ? 'DYN' : 'CWT'], site)]) {
      $('#' + key).value = stock[key]
    }
    render()
  }
  $('#applyTune').onclick = () => {
    const keep = page.scrollTop
    state.tune = { ...draft }
    save()
    close()
    shop(shopSlot, shopQuery, shopFilter, shopBrand)
    page.scrollTop = keep
    notify('Tuning saved for compatible gear')
  }
  render()
}

function cupBoard() {
  return (
    '<p class="sub">Collect four white cards per cup in Competition or World tour. Only your best in each event counts. Earn a credit bonus for each new medal. These are in-game championships.</p><div class="grid cups">' +
    cups
      .map((cup) => {
        const { best, total, completed, rank } = standings(cup, state.logs)
        const format = (x) => (cup.unit === 'time' ? raceClock(x) : x + ' ' + cup.unit)
        const rows = cup.codes
          .map((code, i) => {
            const l = best[i]
            const mark = l ? (cup.unit === 'time' ? raceClock(l.time) : pretty(code, l.result)) : 'Enter'
            return btn(
              'cup.' + code,
              '<b>' + code + '</b><span class="aqua">' + mark + ' ›</span>',
              'spread round',
              'aria-label="Compete in ' + code + '"',
            )
          })
          .join('')
        const tiers = cup.goals
          .map(
            (g, i) =>
              '<div class="spread ' +
              (rank > i ? 'gold' : '') +
              '"><span>' +
              medals[i] +
              '</span><b>' +
              format(g) +
              '</b><span class="row">' +
              (state.podium?.[cup.id] > i ? icon('check', 16) : coins(pots[i])) +
              '</span></div>',
          )
          .join('')
        return (
          '<article class="panel stack cup"><div class="spread"><h3>' +
          cup.name +
          '</h3><span class="row gold">' +
          icon('trophy', 19) +
          (medals[rank - 1] || completed + ' / 4') +
          '</span></div><div>' +
          label(
            cup.unit === 'time'
              ? 'Combined time · lower wins'
              : cup.unit === 'm'
                ? 'Combined depth'
                : 'Combined score',
          ) +
          '<h2>' +
          format(total) +
          '</h2></div><div class="rounds">' +
          rows +
          '</div>' +
          tiers +
          '</article>'
        )
      })
      .join('') +
    '</div><p class="sub">The Pool Cup awards half a point per metre and one point for every five seconds in static. Select any event to enter or improve a result.</p>'
  )
}

// Parse from a fixed list of public destinations. Browser Back can dismiss
// a sheet, leave preparation or close a replay without aborting a scored dive.
async function followLink() {
  const hash = location.hash
  const target = route(withGoal(hash, sites, (code, site) => trainingGoal(state.training, code, site)), state.site, sites)
  const restore = (message) => {
    history.replaceState(null,'',linksHistory.current || location.pathname+location.search)
    notify(message)
  }
  if (!target) return restore('Unknown link. Try the site directory.')
  const {page,option} = target
  if(page==='athlete'&&!athletesByName.has(option))return restore('Unknown athlete.')
  const result = page === 'progress' && lookupResult(option)
  if (page === 'progress' && !result) return restore('Unknown record.')
  const item=page==='gear'&&gear.find(g=>g.id===option)
  if(page==='gear'&&!item)return restore('Unknown equipment.')
  if (inplay && dive.phase !== 'ready' && !scoreSaved)
    return restore('Finish or exit this dive before switching pages.')
  if (reviewing && !stopBroadcast)
    return restore('Wait for the scene to open before switching pages.')
  linking = true
  try {
    if (reviewing && !stopBroadcast(true)) return restore('Finish recording first.')
    if (inplay) leave(true)
    close()
    linksHistory.current = hash
    welcome(page === 'first-dive')
    if (page === 'first-dive') {
      if (option) return beginLesson(option === '2d')
      return menuView(false)
    }
    if (page === 'home') return menuView()
    if (page === 'setup' && option) {
      config = option
      if (target.previousTarget) linksHistory.write(setupAddress(config), true)
      return setup(false, target.previousTarget)
    }
    if (page==='records') return resultsPage(option,target.filters)
    if (page==='shop') return shop(option, target.query, 'All items', target.brand)
    if (page === 'progress') {
      resultsPage(result.history ? 'Record history' : 'Leading marks', {
        discipline: result.disc, federation: result.org, division: result.sex,
      })
      return openResult(result)
    }
    if (page==='athlete') {
      resultsPage('Athletes')
      return directory.person(athletesByName.get(option))
    }
    if(page==='gear'){
      // Forward and reload can reopen a product from a filtered shelf.
      // A shared product link starts on the item's own shelf.
      const parent = history.state?.oneBreathParent
      const shelf = typeof parent === 'string' && parent.startsWith('#shop') &&
        route(parent, state.site, sites)
      if (shelf?.page === 'shop' && shelf.option !== -1)
        shop(shelf.option, shelf.query, 'All items', shelf.brand)
      else shop(item.s)
      return product(item.id)
    }
    if (page === 'site') return selectSite(option)
    if (page === 'info') return directory.info(option)
    if (page === 'conditions') {
      if (state.site !== option) selectSite(option)
      return conditions(option)
    }
    if (page === 'ascent' || (page === 'finish' && option?.code))
      return review(null, page, option.site, null, { sharedDive: option })
    if (page === 'preview' || page === 'finish') return review(null, page, option)
    if (page === 'technique') return review(null, false, state.site, null, { technique: option })
    if (page === 'surface' || page === 'float') {
      if (page === 'surface' && option?.code) {
        // A reload opens the address of its own dive, perhaps a World tour stage.
        if (['site', 'code', 'target'].some(k => option[k] !== state[k])) {
          selectSite(option.site)
          state.code = option.code
          state.target = option.target
        }
        fitReturn(option.vwtMono)
        if (option.mode === 'Competition') {
          if (state.mode !== option.mode || option.system && state.system !== option.system) state.tour = -1
          state.mode = option.mode
          if (option.system) state.system = option.system
        }
      } else if ((option?.site ?? option) !== state.site) selectSite(option?.site ?? option)
      if (option?.lighting) state.lighting = option.lighting
      return start(page === 'float', option?.firstPerson)
    }
    if (page === 'broadcast') return review(null, false, option, null, { broadcast: true })
    if (page === 'arch') return archTrip()
    // The address always names the site, also when the link left it out.
    if (page === 'rings') linksHistory.write(address(page, option), true)
    if (page === 'rings') return ringTrip(option)
    if (page === 'swim') {
      await exploration()
      if (hash !== location.hash || screen !== 'explore' || !reserves || inplay) return
      const zone = reserves.findIndex(r => r.site === (option.site ?? option))
      if (zone >= 0) return expedition(zone, option.subject)
      notify('Wildlife photography is available at the featured sites.')
      return
    }
    if (page === 'monofin') {
      shop(1)
      return product('1-7')
    }
    if (page === 'explore') return exploration(option)
    if (['settings','sites','setup','help'].includes(page)) return action(page)
    return navigate(page,option)
  } finally {
    linking = false
  }
}
linking = false
window.addEventListener('hashchange', () => {
  // Back closes an open panel first. The next one leaves the page under it.
  if (sheet.open && linksHistory.steppedBack && !panelAddress(linksHistory.current) &&
    sheet.querySelector('[data-do="close"]')) {
    linksHistory.stay()
    // Closing the pause sheet would start the clock with no stroke held.
    if (inplay && paused && dive.phase !== 'ready') return notify('Finish or exit this dive before switching pages.')
    return action('close')
  }
  // Dismissing a sheet already restored its underlying view and scroll.
  if (linksHistory.changed()) followLink()
})
if (location.hash) followLink()
document.documentElement.classList.remove('openingLink')
if (damagedSave && !heldSave) notify('Part of your save was damaged. Open Settings to restore a backup.')
if (heldSave && !location.hash) {
  show('damaged', 'Your save is damaged', '<div class="stack progressControls">' + damagedControls() +
    btn('settings', 'Open Settings', 'secondary') + '</div>')
  bindDamaged(close)
}
