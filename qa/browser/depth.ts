import { Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, Vector3, WebGLRenderer } from 'three'
import { Dive } from '../../src/engine.ts'
import { fresh } from '../../src/equipment.ts'
import { demo, timeline } from '../../src/film.ts'
import { Sea } from '../../src/ocean.ts'
import { DiveScene, sharedRenderer } from '../../src/scene.ts'
import { DiveTeams } from '../../src/dive-teams.ts'
import { waterColumn } from '../../src/layers.ts'
import { present, teamSites } from '../../src/team-plan.ts'
import { sites } from '../../src/world.ts'

// Whatever is too far away to be seen has to end in the colour of the water
// in that direction. If the backdrop, the surface and the objects disagree by
// a few steps, every outline stays sharp however far off it is. At Dahab the
// hole, the float and the whole line once stood out from 76 m below them.
const w = 96, h = 54
const spread = (a: Uint8Array, b: Uint8Array) => {
  let worst = 0
  for (let i = 0; i < a.length; i++) if (i % 4 < 3) worst = Math.max(worst, Math.abs(a[i] - b[i]))
  return worst
}
// Rock would cover the sides of a view straight up from the bottom of a hole.
const middle = (frame: Uint8Array) => frame.filter((_, i) => Math.abs((i >> 2) % w - w / 2) < w / 4)
// Photographs arrive some frames after the scene. Until then the rock is
// black and a picture behind the water is missing, which hides an outline.
async function pictures(site: string, scene: Scene, more: () => boolean = () => true) {
  const wanted = new Set<Texture>()
  scene.traverse(o => {
    if (!(o instanceof Mesh)) return
    for (const material of [o.material].flat()) if (material instanceof ShaderMaterial)
      for (const name of ['sky', 'stone', 'rock', 'grit']) {
        const value = material.uniforms[name]?.value
        if (value instanceof Texture) wanted.add(value)
      }
  })
  const patience = performance.now() + 15000
  while (!more() || [...wanted].some(texture => !texture.image?.width)) {
    if (performance.now() > patience) throw Error('Missing photograph at ' + site)
    await new Promise(requestAnimationFrame)
  }
}
async function farCards() {
  const renderer = new WebGLRenderer({ antialias: false })
  renderer.setSize(w, h)
  const gl = renderer.getContext()
  const pixels = new Uint8Array(4 * w * h)
  const camera = new PerspectiveCamera(50, w / h, .05, 600)
  const reports: string[] = [], failed: string[] = []
  try {
    // Dahab, Dean's, clear and coastal seas, green lakes and three caves.
    for (const id of [1, 0, 8, 5, 28, 34, 40, 42, 12, 19, 21, 33, 35, 37]) {
      const site = sites[id], scene = new Scene(), sea = new Sea(scene, site), { u } = sea
      const cloud = waterColumn(id)?.cloud ?? Infinity
      const deepest = Math.min(site.max, 80, cloud - 3)
      const cards = [0xffffff, 0x000000].map(tone => {
        const card = new Mesh(new PlaneGeometry(1, 1), sea.mat(tone))
        card.visible = false
        scene.add(card)
        return card
      })
      await pictures(site.name, scene)
      const look = (depth: number, pitch: number) => {
        camera.position.set(0, -depth, 0)
        camera.rotation.x = pitch
        camera.updateMatrixWorld()
        sea.update(3, depth, camera)
      }
      const read = () => {
        renderer.render(scene, camera)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return pixels.slice()
      }
      let outline = 0, near = 255, where = ''
      for (const hour of [0, .53, 1]) {
        sea.evening = u.dusk.value = hour
        for (const eyes of [0, 1]) for (const share of [.2, .5, .75, .96]) for (const pitch of [-.7, 0, .7, 1.5]) {
          const depth = Math.max(5, deepest * share)
          u.ownEyes.value = eyes
          look(depth, pitch)
          // The surface has its own turn below. Compare with bare water here.
          sea.top.visible = false
          const water = read()
          for (const card of cards) {
            card.visible = true
            const place = (range: number) => {
              card.quaternion.copy(camera.quaternion)
              card.position.set(0, 0, -range).applyQuaternion(camera.quaternion).add(camera.position)
              // Half of the frame, so that the edge of the card is in view.
              card.scale.setScalar(range * .7)
              card.updateMatrixWorld()
              return spread(read(), water)
            }
            // The line close by has to stand out by day, even in a green lake
            // 77 m down, and at any hour in the light of the crew.
            if (card === cards[0] && !pitch && (!hour || !eyes)) near = Math.min(near, place(2))
            const far = 1.8 * site.vis + 1
            const seen = pitch > 0 && far * Math.sin(pitch) > depth ? 0 : place(far)
            if (seen > outline) { outline = seen; where = [hour, depth.toFixed(0) + ' m', pitch].join(', ') }
            card.visible = false
          }
        }
      }
      const report = site.name + ' · cards out of sight ' + outline + ' / 255' + (outline ? ' (' + where + ')' : '') + ' · at 2 m ' + near
      reports.push(report)
      if (outline > 2 || near < 12 || gl.getError() !== gl.NO_ERROR) failed.push(report)
      for (const card of cards) card.geometry.dispose()
      scene.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); o.material.dispose() } })
    }
  } finally {
    renderer.dispose()
  }
  return { reports, failed }
}

// The same for the surface, the float and the rock of the real scenes.
async function lookingUp(host: HTMLElement) {
  const reports: string[] = [], failed: string[] = []
  const view = document.createElement('div')
  view.style.cssText = 'width:480px;height:270px'
  host.appendChild(view)
  try {
    // Clear days were revealing the rim from 77 m. The high detail
    // reef also exposed a single white pixel on a narrow triangle.
    const views: [number, number?, string?, number?][] = [[1],[0],[8],[28],[19]]
    for (const quality of ['Low', 'High'])
      views.push([1,33,quality,40], [0,26,quality,47], [8,418,quality,40], [28,103,quality,26])
    for (const [id, visit, quality = 'Low', clear] of views) {
      const site = sites[id], target = Math.min(80, site.max)
      const dive = new Dive({ site, code: 'CWT', target })
      if (visit != null) dive.company = {visit, lead: 3}
      const label = visit == null ? '' : 'Clear ' + quality + ' · '
      const film = timeline(demo('CWT', id, target, {}))
      film.sample(dive, 0)
      const memory = sharedRenderer().info.memory
      const before = memory.geometries
      const world = new DiveScene(view, dive, { ...fresh(), sound: false, lighting: 'Daylight', quality, motion: true, view: 0 })
      try {
        const { renderer, scene, sea, horizon } = world, gl = renderer.getContext()
        if (clear != null && sea.visibility < clear) throw Error('Missing clear-water case at ' + site.name)
        await pictures(site.name, scene, () => !!horizon.texture.loaded.value)
        world.budget.sample = () => false
        renderer.setDrawingBufferSize(480, 270, 1)

        // The view of the report: the crew's lens near the end of the fall,
        // turned up along the line. Leave out what is close to it.
        let t = 0
        while (dive.d < target * .96 && t < film.finish) film.sample(dive, t += .1)
        world.time = t - film.start
        world.pitch = -1.1
        world.render(0)
        for (const near of [world.player.root, world.lineGroup, world.particles, world.ring, world.drone?.root,
          world.safety?.root, world.deepSafety?.diver?.root]) if (near) near.visible = false
        renderer.render(scene, world.camera)
        const top = new Uint8Array(4 * 480 * 80)
        gl.readPixels(0, 190, 480, 80, gl.RGBA, gl.UNSIGNED_BYTE, top)
        let edge = 0
        for (let y = 0; y < 79; y++) for (let x = 0; x < 479; x++) for (let k = 0; k < 3; k++) {
          const i = 4 * (y * 480 + x) + k
          edge = Math.max(edge, Math.abs(top[i] - top[i + 4]), Math.abs(top[i] - top[i + 4 * 480]))
        }

        // Now only the water and its surface, straight up from every depth.
        const camera = new PerspectiveCamera(50, w / h, .05, 600), pixels = new Uint8Array(4 * w * h)
        camera.rotation.x = 1.5
        for (const o of scene.children) o.visible = o === sea.back || o === sea.top
        renderer.setDrawingBufferSize(w, h, 1)
        sea.u.torchSource.value.w = 0
        sea.u.ownEyes.value = 1
        const look = (depth: number) => {
          camera.position.y = -depth
          camera.updateMatrixWorld()
          sea.update(world.time, depth, camera)
        }
        const read = () => {
          renderer.render(scene, camera)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
          return pixels.slice()
        }
        let last = 255, first = 0, rise = 0, image = 0, gone = 0, step = 0
        for (let depth = 10; depth <= target; depth += 1) {
          look(depth)
          const frame = read()
          let light = 0
          for (let y = h / 2 - 6; y < h / 2 + 6; y++) for (let x = w / 2 - 6; x < w / 2 + 6; x++)
            for (let k = 0; k < 3; k++) light += frame[4 * (y * w + x) + k] / 432
          first ||= light
          rise = Math.max(rise, light - last)
          last = light
          const drawn = sea.top.visible
          // The first depth that does without the surface may not show it.
          if (depth > 1.75 * sea.visibility || !drawn) {
            sea.top.visible = !drawn
            const other = spread(middle(frame), middle(read()))
            if (drawn) image = Math.max(image, other)
            else if (!gone) { gone = depth; step = other }
          }
        }
        const report = label + site.name + ' · sharpest edge overhead at ' + dive.d.toFixed(0) + ' m ' + edge + ' / 255 · surface out of sight ' + image +
          (gone ? ' · dropped at ' + gone + ' m for ' + step : '') + ' · light overhead ' + first.toFixed(0) + ' to ' + last.toFixed(0) + ', up by ' + rise.toFixed(1)
        reports.push(report)
        if (edge > 12 || image > 6 || step > 2 || rise > 1.5 || last > .6 * first || gl.getError() !== gl.NO_ERROR) failed.push(report)

        // The sea beyond the Arch. Its light comes from above as well, and
        // under the roof only the soft edge of the opening takes some of it.
        // It fades with depth, and by then it is a deep blue without red. A
        // moving pattern allows for some waves.
        const outward = sea.back?.material.uniforms.outward?.value as Vector3 | undefined
        if (outward) {
          const toward = (along: number, depth: number, slope: number) => {
            camera.position.copy(outward).multiplyScalar(along).setY(-depth)
            camera.lookAt(camera.position.clone().add(outward).setY(-depth + slope))
            camera.updateMatrixWorld()
            sea.update(world.time, depth, camera)
            // The swim through the Arch does without the surface.
            if (along) sea.top.visible = false
            // The scene draws only the rock its own lens can see. Without this
            // the pieces left over from the last frame hang here in strips.
            world.frameScenery?.(camera)
            return read()
          }
          const glance = (along: number, depth: number, slope: number) => {
            const frame = toward(along, depth, slope), colour = [0, 0, 0]
            for (let y = h / 2 - 3; y < h / 2 + 3; y++) for (let x = w / 2 - 3; x < w / 2 + 3; x++)
              for (let k = 0; k < 3; k++) colour[k] += frame[4 * (y * w + x) + k] / 36
            return colour
          }
          let dims = 0, cyan = 0
          const sweep = (along: number, depth: number, from: number, to: number) => {
            let most = [0, 0, 0]
            for (let i = 0; i <= 16; i++) {
              const colour = glance(along, depth, from + (to - from) * i / 16)
              if (colour[2] > most[2]) most = colour
              dims = Math.max(dims, 1 - colour[2] / most[2])
            }
            cyan = Math.max(cyan, most[1] / most[2])
            return most[2]
          }
          // From the line, between the floor and a little below the roof where
          // they meet the Gulf.
          const peaks = [62, 70, 78, 86, 93].map(depth => sweep(0, depth, (depth - 92) / 40, (depth - 57) / 40))
          const outside = sweep(60, 60, -1.2, 9)
          const arch = label + 'Beyond the Arch · brightest from the line at 62 to 93 m ' + peaks.map(v => v.toFixed(0)).join(', ') +
            ' · outside ' + outside.toFixed(0) + ' · darker above by ' + (100 * dims).toFixed(0) + '% · green ' + cyan.toFixed(2) + ' of the blue'
          reports.push(arch)
          if (dims > .3 || cyan > .66 || outside < 150 || peaks.some((v, i) => i > 0 && v > peaks[i - 1] + 10) ||
            peaks[4] > .75 * peaks[0]) failed.push(arch)

          // With the rock around it. The haze of the hole softens the outline
          // from afar. A swimmer who enters the passage sees it sharpen.
          const stone = scene.getObjectByName('Arch limestone')
          if (!stone?.parent) throw Error('No reef around the Arch')
          stone.visible = stone.parent.visible = true
          // Its outline is where rock meets the water behind it. Lumps and
          // grain on the wall beside the line are sharp in the crew's light
          // and have nothing to do with it.
          const outline = (along: number, depth: number, slope: number) => {
            const frame = toward(along, depth, slope)
            stone.parent!.visible = false
            const water = read()
            stone.parent!.visible = true
            const open = (i: number) => [0, 1, 2].every(k => frame[i + k] === water[i + k])
            let step = 0, met = 0
            for (let y = 6; y < h - 6; y++) for (let x = w / 6; x < w * 5 / 6; x++) for (const next of [4, 4 * w]) {
              const i = 4 * (y * w + x), line = [i - next, i, i + next, i + 2 * next].map(open)
              // A smooth edge takes a pixel of its own, so look one further.
              if (line.every(Boolean) || !line.some(Boolean)) continue
              met++
              step = Math.max(step, Math.abs(frame[i + 2] - frame[i + next + 2]))
            }
            if (met < 40) throw Error('No opening in the rock at ' + depth + ' m')
            return step
          }
          const afar = [[62, -.2], [70, 0], [78, .15], [92, .5]].map(([depth, slope]) => outline(0, depth, slope))
          const entry = outline(14, 66, 0)
          stone.visible = false
          const edges = label + 'The Arch · its outline from the line at 62 to 92 m ' + afar.join(', ') + ' / 255 · from the entrance ' + entry
          reports.push(edges)
          if (Math.max(...afar) > 50 || entry < 1.5 * afar[0]) failed.push(edges)
        }
        // Exercise the separate lens overlay even on a dive that finishes
        // underwater. The next site inherits this renderer and its buffers.
        if (world.paneDrops) {
          world.paneDrops.visible = true
          renderer.render(world.paneDrops, world.camera)
        }
      } finally {
        world.dispose()
      }
      if (memory.geometries > before)
        throw Error(label + site.name + ' retained ' + (memory.geometries - before) + ' extra geometries after disposal')
      await new Promise(requestAnimationFrame)
    }
  } finally {
    view.remove()
  }
  return { reports, failed }
}

// Other divers and their bubbles come and go at the end of sight, seen from
// above, from their own depth and from below against the surface. They have
// materials of their own, in three kinds of water light.
async function otherDivers(host: HTMLElement) {
  const reports: string[] = [], failed: string[] = []
  const view = document.createElement('div')
  view.style.cssText = 'width:480px;height:270px'
  host.appendChild(view)
  const wide = 192, high = 108, pixels = new Uint8Array(4 * wide * high)
  try {
    for (const id of teamSites) {
      // At the Shores a line over the canyon is out of reach for a pair that
      // keeps to the bottom, so theirs ends on the shelf.
      const site = sites[id], target = Math.min(id === 31 ? 20 : 40, site.max), dive = new Dive({ site, code: 'CWT', target })
      timeline(demo('CWT', id, target, {})).sample(dive, 0)
      // Many visits are quiet, the first one too. Take the first that finds
      // both the scuba pair and the freediving team, as a log of that many
      // earlier dives would.
      const visit = Array.from({ length: 40 }, (_, n) => n).find(n => { const who = present(id, n, 0); return who.scuba && who.line })
      if (visit === undefined) throw Error('The two teams never meet at ' + site.name)
      dive.company = { visit }
      const world = new DiveScene(view, dive, { ...fresh(), sound: false, lighting: 'Daylight', quality: 'Low', motion: true, view: 0 })
      try {
        const { renderer, scene, sea, teams, camera } = world, gl = renderer.getContext()
        if (!(teams instanceof DiveTeams) || !teams.scuba || !teams.crew) throw Error('Somebody is missing on visit ' + visit + ' to ' + site.name)
        world.budget.sample = () => false
        await pictures(site.name, scene)
        world.render(0)
        renderer.setDrawingBufferSize(wide, high, 1)
        camera.fov = 40
        camera.zoom = 1
        camera.up.set(0, 1, 0)
        camera.updateProjectionMatrix()
        for (const o of scene.children) o.visible = o === sea.back || o === sea.top
        sea.u.ownEyes.value = sea.u.nearField.value = sea.u.torchSource.value.w = 0
        const { scuba, crew } = teams, eye = new Vector3(), at = new Vector3()
        const drawn = [scuba.troupe.mesh, scuba.exhaust.points, crew.troupe.mesh]
        const read = () => {
          renderer.render(scene, camera)
          gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
          return pixels.slice()
        }
        // How much of one group is left on the water at its last range, or at
        // a share of it.
        const outline = (who: number, t: number, pitch: number, turn: number, share: number) => {
          teams.update(t)
          at.copy(teams.focus(who).position)
          eye.copy(at)
          // The water at the Shores thickens with the depth of the lens.
          for (let i = 0; i < 6; i++) {
            sea.update(t, Math.max(0, -eye.y), camera)
            teams.update(t)
            const range = teams.reach * share
            eye.set(-Math.cos(pitch) * Math.sin(turn), -Math.sin(pitch), -Math.cos(pitch) * Math.cos(turn)).multiplyScalar(range).add(at)
            camera.position.copy(eye)
          }
          camera.lookAt(at)
          camera.updateMatrixWorld()
          sea.update(t, -eye.y, camera)
          sea.shelfLight?.render(world, false)
          teams.update(t)
          const pair = who < scuba.cast.length, group = pair ? scuba.cast : crew.cast
          // Only views where nobody of the group is closer than this one.
          if (eye.y > -1 || group.some(one => one.root.distanceTo(eye) < teams.reach * share - .5)) return null
          const shown = drawn.map(o => o.visible)
          drawn.forEach(o => { o.visible = false })
          if (teams.gear) teams.gear.mesh.visible = false
          const water = read()
          const parts = drawn.map((o, i) => {
            if (!shown[i] || (i < 2) !== pair) return 0
            o.visible = true
            const left = spread(read(), water)
            o.visible = false
            return left
          })
          return Math.max(...parts)
        }
        let end = 0, where = '', near = 255, views = 0
        for (let who = 0; who < scuba.cast.length + crew.cast.length; who++) for (const t of [6, 31]) for (const turn of [0, 2.1, 4.2])
          for (const pitch of [-.7, -.25, 0, .25, .6, .9]) {
            const left = outline(who, t, pitch, turn, .985)
            if (left === null) continue
            views++
            if (left > end) { end = left; where = ' (' + [who < scuba.cast.length ? 'scuba' : 'line', pitch, eye.y.toFixed(0) + ' m'].join(', ') + ')' }
            if (!turn && !pitch) near = Math.min(near, outline(who, t, pitch, turn, .3) ?? 255)
          }
        const report = site.name + ' · other divers at the end of sight ' + end + ' / 255' + where + ' in ' + views + ' views · closer by ' + near
        reports.push(report)
        if (end > 6 || near < 25 || near > 254 || views < 40 || gl.getError() !== gl.NO_ERROR) failed.push(report)
      } finally {
        world.dispose()
      }
      await new Promise(requestAnimationFrame)
    }
  } finally {
    view.remove()
  }
  return { reports, failed }
}

export async function depthCheck(host: HTMLElement) {
  const parts = [await farCards(), await otherDivers(host), await lookingUp(host)]
  const failed = parts.flatMap(part => part.failed), reports = parts.flatMap(part => part.reports)
  if (failed.length) throw Error(failed.length + ' of ' + reports.length + ' checks failed\n' +
    reports.map(line => (failed.includes(line) ? '! ' : '  ') + line).join('\n'))
  return reports.join('\n')
}
