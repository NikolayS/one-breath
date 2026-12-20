import { Dive, events, smooth } from '../../src/engine.ts'
import { loadout, fresh } from '../../src/equipment.ts'
import { sites } from '../../src/world.ts'
import { DiveScene } from '../../src/scene.ts'
import { demo, timeline } from '../../src/film.ts'
import { V } from '../../src/ocean.ts'
import { sceneSite } from '../../src/conditions.ts'

const config = new URLSearchParams(location.search),
  host = document.querySelector('main')
const seconds = Math.max(8, +config.get('seconds') || 22)
const selected =
  config
    .get('ids')
    ?.split(',')
    .map((x) => +x) || sites.map((s) => s.id)
const next = () => new Promise(requestAnimationFrame)
const pre = document.querySelector('pre')
let records = [],
  least = Infinity,
  errors = [],
  completed = 0
let groups = { air: [], dive: [] },
  cost = { air: 0, dive: 0 },
  residual = 0
const start = performance.now()
const summary = () =>
  Object.entries(groups)
    .map(([label, deltas]) => {
      const n = deltas.length,
        ms = deltas.reduce((a, b) => a + b, 0),
        sort = deltas.slice().sort((a, b) => a - b)
      return (
        label +
        '  ' +
        n +
        ' frames  ' +
        ((n * 1000) / ms).toFixed(1) +
        ' fps  ' +
        sort[Math.floor(n * 0.95)]?.toFixed(1) +
        ' ms p95  ' +
        (cost[label] / n).toFixed(2) +
        ' ms JS  ' +
        sort.filter((x) => x > 50).length +
        ' stalls'
      )
    })
    .join('\n')
const show = (header) => {
  pre.textContent = header + '\n' + records.slice(-3).join('\n') + '\n' + errors.slice(-6).join('\n')
}
async function tour() {
  for (const i of selected) {
    const weather = config.has('weather') ? {
      height: [0.18,1.7,4.6][i%3],period: [4.4,8.3,12.7][i%3],from: 23*i%360,
      wind: i%2 ? 12 : 4,bearing:17*i%360, cover: i%2?100:38,code:i%2?63:2,
      day:i%5?1:0,vis:[30,31,70].includes(i)?[1.2,3.4,4.3,9][i%4]:sites[i].vis
    } : null
    const site = sceneSite(sites[i],weather),
      code = site.pool ? 'DYN' : ['CWTB', 'CWT', 'FIM', 'CNF'][i % 4]
    const state = { ...fresh(), quality: config.get('quality') || 'Balanced', view: 0 }
    if (code === 'CWT') {
      state.owned.push('1-7')
      state.equipped[1] = '1-7'
    }
    const perks = loadout(state, events[code]).perks,
      target = site.pool ? 50 : Math.min(site.id===2?40:25, site.limit)
    const d = new Dive({ site, code, target, perks }),
      film = demo(code, i, target, perks)
    const movie = timeline(film)
    if (config.get('views')) state.view = i % 3
    if (config.get('broadcast')) state.view = 3
    if (config.get('lighting')) state.lighting = ['Day', 'Dusk', 'Low light'][Math.floor(i / 3) % 3]
    if (config.has('night')) state.lighting = 'Low light'
    const world = new DiveScene(host, d, state),
      r = world.renderer
    const plate = film.film.find((k) => k[6] === 1 || k[6] === 2)?.[0] / 1000 || film.time * 0.5
    const name = site.name + ' · ' + code + ' · ' + state.view
    let last = await next(),
      time = 0,
      n = 0,
      dtSum = 0,
      cut = -1,
      error = false,
      report = 0
    let minY = Infinity,
      maxTex = 0,
      under = false,
      emerged = false,
      transferred = false
    while (time < seconds) {
      const t = await next(),
        dt = t - last
      last = t
      if (document.hidden || dt > 1200 || dt <= 0) continue
      time += dt / 1000
      const f = time / seconds
      const pos =
        f < 0.24
          ? 0
          : f < 0.51
            ? ((f - 0.24) / 0.27) * 5
            : f < 0.64
              ? plate - 0.9 + ((f - 0.51) / 0.13) * 2.7
              : f < 0.77
                ? movie.finish - (3 * (0.77 - f)) / 0.13
                : movie.finish
      const phase = f < 0.24 ? 'start' : f >= 0.77 ? 'finish' : 'swim'
      if (phase === 'start') {
        movie.sample(d, -3 * Math.min(1, (0.24 - f) / 0.13))
        if (f < 0.11) d.phase = 'ready'
      } else if (phase === 'finish') {
        movie.sample(d, movie.finish + ((movie.end - movie.finish) * (f - 0.77)) / 0.23)
      } else movie.sample(d, pos)
      world.yaw =
        config.has('orbit') && f < 0.24
          ? 2 * Math.PI * Math.min(1, f / 0.23)
          : 0.22 * Math.sin(f * 6.28)
      world.pitch = 0.06 * Math.cos(f * 12.56)
      world.time = time
      const before = performance.now()
      world.render(0)
      const used = performance.now() - before
      if (phase === 'swim' && world.camera.position.y < -0.17) under = true
      if (phase === 'finish' && world.camera.position.y > 0.06) emerged = true
      if (d.protocol === 3 && world.player.heldMask.visible && !world.player.facegear.visible)
        transferred = true
      if (!Number.isFinite(world.camera.position.length() + world.camera.quaternion.length())) {
        throw new Error('Nonfinite camera pose ' + name)
      }
      // The surface view is a camera at the actual eye position. Sample
      // through the pike, before the judge takes over on surfacing.
      if (state.view === 2 && phase !== 'finish' && !error) {
        const eye = world.player.head.localToWorld(V(0, 0.096, 0.155))
        if (eye.distanceTo(world.camera.position) > 0.001) {
          errors.push(name + ' detached eye camera')
          error = true
        }
        if (!site.pool && pos > 1.06 && pos < 1.9 && world.camera.getWorldDirection(V()).y > -0.68) {
          errors.push(name + ' looking away from descent')
          error = true
        }
      }
      if (phase === 'start' && world.buoy && !error) {
        for (const finger of world.player.arms[0].fingers) {
          const tip = world.player.root.localToWorld(finger.at(-1).to.clone())
          const on = world.buoy.worldToLocal(tip)
          const gap = Math.hypot(Math.hypot(on.x, on.z) - 0.465, on.y - 0.014) - 0.154
          if (gap < -0.003 || gap > 0.024) {
            errors.push(name + ' fingertip gap ' + Math.round(gap * 1000) + ' mm')
            error = true
            break
          }
        }
      }
      const head = world.player.head
      if (phase === 'start' || phase === 'finish') {
        const lip = head.localToWorld(V(0, 0.029, 0.146))
        minY = Math.min(minY, lip.y)
        if ((lip.y < 0.035 || world.camera.position.y < 0.01 || !Number.isFinite(lip.y)) && !error) {
          errors.push(name + ' ' + phase + ' airway or camera at ' + lip.y.toFixed(3))
          error = true
        }
      }
      if (time > 0.95) {
        let kind = world.camera.position.y > 0.01 ? 'air' : 'dive'
        groups[kind].push(dt)
        cost[kind] += used
        n++
        dtSum += dt
      }
      maxTex = Math.max(maxTex, r.info.memory.textures)
      if (time >= report) {
        show(
          completed +
            1 +
            '/' +
            selected.length +
            ' ' +
            name +
            ' ' +
            phase +
            ' ' +
            time.toFixed(1) +
            ' s',
        )
        report = time + 0.62
      }
    }
    if (!under || !emerged || !transferred)
      errors.push(name + ' incomplete dive sequence ' + [under, emerged, transferred])
    if (!world.horizon.image.image?.width) errors.push(name + ' missing coast')
    if (!world.horizon.outlook.image?.width) errors.push(name + ' missing reverse angle')
    if (r.getContext().isContextLost()) throw Error('WebGL context lost at ' + name)
    const glError = r.getContext().getError()
    if (glError) errors.push(name + ' GL ' + glError)
    world.dispose()
    least = Math.min(least, minY)
    const info = r.info.memory
    if (info.textures > 1 || info.geometries > 0) errors.push(name + ' did not release resources')
    residual = Math.max(residual, info.geometries)
    records.push(
      name +
        ' ' +
        ((1000 * n) / dtSum).toFixed(1) +
        ' fps · min lip ' +
        minY.toFixed(3) +
        ' m · textures ' +
        maxTex +
        ' → ' +
        info.textures +
        ' · geometries ' +
        info.geometries,
    )
    completed++
  }
  pre.textContent =
    'Complete · ' +
    (config.get('quality') || 'Balanced') +
    ' · ' +
    completed +
    ' venues · ' +
    Math.round((performance.now() - start) / 1000) +
    ' s\n' +
    summary() +
    '\nLowest airway ' +
    least.toFixed(3) +
    ' m · max geometries after disposal ' +
    residual +
    ' · ' +
    errors.length +
    ' errors\n' +
    errors.join('\n') +
    '\n' +
    records.slice(-3).join('\n')
  const all = document.createElement('details')
  const rows = document.createElement('pre')
  rows.textContent = records.join('\n')
  all.append(rows)
  pre.after(all)
}
tour().catch((e) => (pre.textContent = 'Failed at ' + completed + ' · ' + e.stack))
