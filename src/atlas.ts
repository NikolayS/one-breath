import { studies } from './field-study.ts'
import {depthPanel, drawMap} from './bathymetry.ts'
import {
  fieldNote,
  deepPools,
  lineLimit,
  localResults,
  relatedPeople,
  nearby,
  profileOf,
  roster,
} from './archive.ts'
import { brands } from './brands.ts'
import { watchlist } from './pools.ts'
import { sites } from './world.ts'
import { matchesSite, previewTarget, searchKey } from './destinations.ts'
import { events } from './engine.ts'
import { icon } from './icons.ts'
import { asset } from './media.ts'
import { progression, resultId } from './progression.ts'

// Keep the same photograph and crop across alias names and record rows.
export function likeness(p, esc, full = false) {
  const photo = p.portrait
  if (!photo) {
    const parts = p.name.trim().split(/\s+/)
    const initials = [parts[0], parts.length > 1 ? parts.at(-1) : ''].map(part => part.slice(0,1)).join('')
    const camera = p.photoProfile || p.illustratedStory ? icon('camera', 13) : ''
    return '<span class="athleteFace initials" aria-hidden="true">' + esc(initials) + camera + '</span>'
  }
  return '<span class="athleteFace"><img alt="' + (full ? esc(p.name) : '') +
    '" src="' + esc(asset('assets/' + photo.file)) + '" style="' + photo.frame +
    '" decoding="async" loading="' + (full ? 'eager' : 'lazy') + '"></span>'
}

export function atlas({ $, link, btn, esc, label, bg, show, select, passport,copyAction }) {
  const thumb = (s, cls) => '<div class="' + cls + '" style="' + bg(s) + '"></div>'
  const personButton = (name) => {
    const p = profileOf(name)
    return btn('person.' + p.idx, (p.portrait ? likeness(p, esc) : '') + esc(name), 'profileLink regionalAthlete')
  }
  const stamp = (mark) =>
    mark
      ? '<span class="aqua row">' + icon('check', 15) + ' ' + mark.result + ' m · ' + mark.code + '</span>'
      : ''
  const poolLabel = (s) => (s.launch ? '<small class="gold">' + s.launch + '</small>' : '')
  const detailBtn = (s) =>
    btn('siteInfo.' + s.id, 'Details', 'secondary', 'aria-label="Details for ' + esc(s.name) + '"')
  const modelBtn = (s) =>
    btn(
      'locationFilm.' + s.id,
      icon('camera', 17) + '3D preview',
      'secondary',
      'aria-label="Preview ' + esc(s.name) + '"',
    )
  function regionRow(r, people = true) {
    const venue = nearby(r)
    return (
      '<div class="historyLine"><div class="spread"><b>' +
      esc(r.disc) +
      ' · ' +
      esc(r.mark) +
      '</b>' +
      link(r.source, 'Result') +
      '</div>' +
      (people ? personButton(r.name) + '<br>' : '') +
      '<small>' +
      esc([r.date, r.org, r.place, r.pending ? 'Provisional' : ''].filter(Boolean).join(' · ')) +
      '</small>' +
      (progression(r).length > 1 ? btn('progress.' + resultId(r), 'Compare marks', 'locationTag') : '') +
      (!people && venue
        ? btn('siteInfo.' + venue.id, icon('pin', 15) + esc(venue.name), 'locationTag')
        : '') +
      '</div>'
    )
  }
  function person(i) {
    const p = roster[i],
      extra = p.story
    const tours = sites.filter((s) => relatedPeople(s).includes(p))
    const codes = p.disc.split(', ').filter((c) => events[c])
    const photo = p.portrait, memorial = p.memorial
    const intro = '<div class="stack">' +
      '<div class="spread wrapRow">' + label(esc(p.country + ' · ' + p.disc)) + copyAction() + '</div>' +
      (extra ? '<p>' + esc(extra[0]) + ' ' + link(extra[1], p.illustratedStory ? 'Story and photo ↗' : 'Story') + '</p>' : '') +
      (p.photoProfile ? '<div class="photoSource">' + icon('camera', 17) +
        link(p.photoProfile.url, p.photoProfile.category + ' · ' + p.photoProfile.publisher + ' ↗') + '</div>' : '') + '</div>'
    show(
      'person',
      esc(p.name),
      '<div class="stack">' +
        (memorial ? '<div><b>In memoriam · ' + esc(memorial.years) + '</b><p>' +
          esc(memorial.note) + ' ' + link(memorial.source, 'Federation tribute') + '</p></div>' : '') +
        (photo
          ? '<div class="athleteIntro">' + likeness(p,esc,true) + intro +
            '<small class="portraitCredit">Photo · ' + link(photo.source, photo.author) +
            ' · ' + link(photo.terms, photo.license) + ' · Cropped for display</small></div>'
          : intro) +
        '<div class="featureMark"><small>Featured performance</small><p>' +
        esc(p.note) +
        '</p>' +
        link(p.source, 'Result source') +
        '</div>' +
        (tours.length
          ? '<div>' +
            label('Site stories') +
            '<div class="linkedSites">' +
            tours.map((s) => btn('siteInfo.' + s.id, icon('pin', 16) + esc(s.name), 'chip')).join('') +
            '</div></div>'
          : '') +
        (p.marks.length
          ? '<div>' +
            label('Record archive · ' + p.marks.length) +
            p.marks.map((r) => regionRow(r, false)).join('') +
            '</div>'
          : '') +
        (codes.length && !memorial
          ? '<div>' +
            label('Try a discipline') +
            '<div class="linkedSites">' +
            codes
              .map((c) => btn('discipline.' + c, esc(events[c].name.split(' · ')[0]) + ' · ' + c, 'chip'))
              .join('') +
            '</div></div>'
          : '') +
        '<small>Selected public results and milestones. The simulation uses a fictional swimmer.</small></div>',
    )
  }
  function info(id) {
    const s = sites[id],
      data = fieldNote(s),
      mark = passport().get(s.parent ?? id)
    const water = s.pool ? 'Race pool' : s.indoor ? 'Deep pool' : s.fresh ? 'Fresh water' : 'Sea water'
    const drift =
      s.current >= 0.12 ? 'Strong' : s.current >= 0.07 ? 'Moderate' : s.current ? 'Light' : 'Still'
    const readings = [
      [
        s.pool ? 'Course length' : s.indoor ? 'Pool depth' : 'Water',
        s.pool || s.indoor ? s.max + ' m' : water,
      ],
      [s.indoor ? 'Game line' : 'Drift', s.indoor ? lineLimit(s) + ' m' : drift],
      ['Visibility', s.vis + ' m'],
      ['Game temp', s.temp + ' °C'],
    ]
    const recent = localResults(s),
      people = relatedPeople(s)
    const study = studies[id]
      ? '<details class="gearFacts siteStory"><summary>Field study · What to look for</summary>' +
        studies[id].map(([title, text, url]) =>
          '<p><strong>' + esc(title) + '</strong><br>' + esc(text) + ' ' + link(url, 'Source') + '</p>',
        ).join('') + '</details>'
      : ''
    const note = data
      ? '<article class="siteStory"><h3>' +
        esc(data[0]) +
        '</h3><p>' +
        esc(data[1]) +
        ' ' +
        link(data[2], 'Story source') +
        '</p></article>'
      : ''
    show(
      'siteInfo',
      esc(s.name),
      '<div class="venueSpread"><div class="stack">' +
        thumb(s, 'venueHero') +
        '<div class="spread wrapRow">' +
        label(esc(s.place)) +
        poolLabel(s) +
        copyAction() +
        '</div><p>' +
        esc(s.note) +
        ' ' +
        link(s.source, 'Location source') +
        '</p>' +
        '<div class="readings placeData">' +
        readings.map(([l, v]) => '<div><b>' + v + '</b><small>' + l + '</small></div>').join('') +
        '</div>' +
        stamp(mark) +
        (id===30?btn('site.70',icon('water',17)+'Children’s Pool · Offshore','secondary'):'') +
        (id===70?btn('site.30',icon('water',17)+'La Jolla Cove','secondary'):'') +
        ([30,31,70,1,9,2,8,32,33,41].includes(id) ? btn('guide.Communities',icon('pin',17)+'Shops & communities','chip') : '') +
        (s.id === 1 ? btn('arch', icon('water', 17) + 'Swim the Arch', 'secondary') : '') +
        (s.id === 39 ? btn('parkSwim', icon('camera', 17) + 'Photograph wildlife', 'secondary') : '') +
        '<div class="buttons">' +
        btn('locationFilm.' + id, icon('camera', 17) + 'Preview · ' + previewTarget(s) + ' m', 'secondary') +
        btn('configure.' + id, 'Dive setup', 'primary full') +
        '</div>' +
        '<small>Conditions and lines are simulated. Check with the operator for actual access and restrictions.</small></div>' +
        '<div class="stack guideAside">' +
        depthPanel(id, previewTarget(s)) +
        study +
        note +
        (people.length
          ? '<div>' +
            label('In this story') +
            '<div class="linkedSites">' +
            people.map((p) => btn('person.' + p.idx, esc(p.name), 'chip')).join('') +
            (s.id === 48
              ? '<div class="linkedSites">' +
                btn('brand.' + brands.findIndex((b) => b.name === 'Molchanovs'), 'Molchanovs gear', 'chip') +
                '</div>'
              : '') +
            '</div>'
          : '') +
        (recent.length
          ? '<div>' +
            label('Regional marks · ' + recent.length) +
            recent.map((r) => regionRow(r)).join('') +
            '</div>'
          : '') +
        (!s.pool
          ? '<div class="stack">' +
            label('Your dive') +
            '<p>Line limit ' +
            lineLimit(s) +
            ' m · ' +
            water +
            (mark ? ' · Best ' + mark.result + ' m' : ' · No stamp yet') +
            '</p>' +
            (s.indoor ? btn('guide.Deep pools', 'Compare deep pools', 'secondary') :
              btn('conditions.' + id, icon('weather',18) + 'Conditions and reports', 'secondary')) +
            btn('site.' + id, 'Select site', 'secondary') +
            '</div>'
          : '<p>Choose static, dynamic or speed in Dive setup.</p>') +
        '</div></div>',
      true,
    )
    drawMap($?.('#sheet .seafloor'),id,previewTarget(s))
  }
  function cards(deep) {
    const stamps = passport(),
      won = deepPools.filter((s) => stamps.has(s.id)).length
    const title = deep ? 'Search pools or cities' : 'Search places, wildlife or stories'
    const controls =
      '<div class="filters atlasFilters"><input type="search" id="atlasQuery" aria-label="' +
      title +
      '" placeholder="' +
      title +
      '">' +
      select(
        'atlasFilter',
        deep
          ? ['All deep pools', 'Recent openings', '40 m and deeper', 'Asia', 'Europe', 'Unstamped', 'Stamped']
          : [
              'All sites',
              'Open water',
              'Lakes & springs',
              'Cenotes',
              'Deep pools',
              'Race pool',
              'Unstamped',
              'Stamped',
            ],
        null,
        'Show sites',
      ) +
      select(
        'atlasOrder',
        deep
          ? ['Featured', 'Deepest first', 'Shallowest first', 'By country', 'A to Z']
          : ['Featured', 'Longest line', 'By country', 'A to Z'],
        null,
        'Order sites',
      ) +
      '</div>'
    const intro = deep
      ? '<div class="poolHeader"><div>' +
        label('Indoor passport') +
        '<h3>' +
        won +
        ' of ' +
        deepPools.length +
        ' pools stamped</h3><p>Earn 125 credits for your first white card at each pool and another 1,000 for completing the set.</p><progress value="' +
        won +
        '" max="' +
        deepPools.length +
        '" aria-label="Indoor passport"></progress></div></div>'
      : ''
    const plans = deep
      ? '<section class="pipeline"><h3>Projects to watch</h3><p class="sub">Plans as of 18 December 2026. These pools are outside the playable set.</p><div class="grid">' +
        watchlist
          .map(
            ([name, place, d, story, src]) =>
              '<article class="panel stack"><b>' +
              name +
              ' · ' +
              d +
              '</b><small>' +
              place +
              '</small><p>' +
              story +
              ' ' +
              link(src) +
              '</p></article>',
          )
          .join('') +
        '</div></section>'
      : ''
    $('#atlas').innerHTML =
      intro +
      controls +
      '<div class="spread atlasNote"><small id="atlasCount" aria-live="polite"></small><small>' +
      (deep ? 'Pool depth and playable line' : 'Simulated conditions') +
      '</small></div><div id="places" class="grid atlasCards"></div>' +
      plans
    const input = $('#atlasQuery'),
      type = $('#atlasFilter'),
      order = $('#atlasOrder')
    const list = deep
      ? [...deepPools].sort(
          (a, b) =>
            Number(!!b.launch) - Number(!!a.launch) ||
            (a.launch && b.launch ? [48, 66, 49, 50].indexOf(a.id) - [48, 66, 49, 50].indexOf(b.id) : 0),
        )
      : sites.filter(s=>s.parent == null)
    function refresh() {
      const q = input.value
      const results = list.filter((s) => {
        const f = type.value,
          cenote = s.water === 'cenote' && s.place.includes('Mexico'),
          asia = s.id === 16 || (s.id >= 48 && s.id <= 55) || [66, 68, 69].includes(s.id)
        if (
          {
            'Recent openings': !s.launch,
            '40 m and deeper': s.max < 40,
            Asia: !asia,
            Europe: asia,
            Unstamped: s.pool || stamps.has(s.id),
            Stamped: !stamps.has(s.id),
            'Open water': s.fresh,
            'Lakes & springs': !s.fresh || s.pool || s.indoor || cenote,
            Cenotes: !cenote,
            'Deep pools': !s.indoor,
            'Race pool': !s.pool,
          }[f]
        )
          return false
        const field = fieldNote(s)
        return (
          matchesSite(s, q) || searchKey([s.note, field?.[0], field?.[1]].join(' ')).includes(searchKey(q))
        )
      })
      const country = (s) => s.place.split(', ').at(-1)
      if (order.value === 'Deepest first') results.sort((a, b) => b.max - a.max)
      if (order.value === 'Shallowest first') results.sort((a, b) => a.max - b.max)
      if (order.value === 'Longest line')
        results.sort((a, b) => (b.pool ? -1 : b.limit) - (a.pool ? -1 : a.limit))
      if (order.value === 'By country') results.sort((a, b) => country(a).localeCompare(country(b)))
      if (order.value === 'A to Z') results.sort((a, b) => a.name.localeCompare(b.name))
      $('#atlasCount').textContent = results.length + ' of ' + list.length + ' ' + (deep ? 'pools' : 'sites')
      $('#places').innerHTML =
        results
          .map((s) => {
            const saved = stamps.get(s.id)
            return (
              '<article class="panel tourStage atlasCard">' +
              thumb(s, 'miniPhoto') +
              '<div class="stack">' +
              '<div class="spread wrapRow">' +
              poolLabel(s) +
              stamp(saved) +
              '</div><h3>' +
              esc(s.name) +
              '</h3><small>' +
              esc(s.place) +
              '</small>' +
              (s.indoor
                ? '<div class="depthMeter"><div class="spread"><b>' +
                  s.max +
                  ' m deep</b><small>' +
                  lineLimit(s) +
                  ' m line</small></div><div class="gauge"><i style="width:' +
                  (s.max / deepPools[0].max) * 100 +
                  '%"><u style="left:' +
                  (lineLimit(s) / s.max) * 100 +
                  '%"></u></i></div></div>'
                : '') +
              '<p>' +
              esc(s.note) +
              '</p><div class="atlasActions">' +
              detailBtn(s) +
              modelBtn(s) +
              '</div>' +
              btn('site.' + s.id, 'Select site', 'primary full', 'aria-label="Select ' + esc(s.name) + '"') +
              '</div></article>'
            )
          })
          .join('') || '<p class="blank">No sites match these filters.</p>'
    }
    input.oninput = type.onchange = order.onchange = refresh
    refresh()
  }
  return { info, person, cards }
}
