import { DoubleSide, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, Vector4, WebGLRenderer } from 'three'
import { cloudLoss, daylightLeft, waterColumn } from '../../src/layers.ts'
import { cloudLight, Sea } from '../../src/ocean.ts'
import { Strata } from '../../src/strata.ts'
import { plateFace } from '../../src/tags.ts'
import { sites } from '../../src/world.ts'

// Place the same light and dark reference card at two ranges. Measuring
// their difference isolates light from the card even in brightly lit fog.
export function cloudCheck(low = false) {
  const renderer = new WebGLRenderer({ antialias: false })
  const w = 240, h = 144
  renderer.setSize(w, h)
  const gl = renderer.getContext()
  const pixels = new Uint8Array(4 * w)
  const scene = new Scene(), camera = new PerspectiveCamera(45, w / h, .03, 80)
  const card = new Mesh(new PlaneGeometry(30, 30), new MeshBasicMaterial({ side: DoubleSide }))
  scene.add(card)
  const u = {
    dusk: { value: 0 },
    torchSource: { value: new Vector4(0, 0, 0, 0) },
    torchAxis: { value: new Vector4(0, 0, -1, 6) },
  }
  const swimmer = new Vector3(0, 0, 99)
  const world = { scene, camera, renderer, low, state: { view: 2 }, time: 3, sea: { u },
    player: { root: { position: swimmer } }, dive: { v: 0 } }
  const reports: string[] = []
  const block = new Uint8Array(4 * 48 * 48), frame = new Uint8Array(4 * w * 16)
  // The shaders and the simulation must agree on the light that is left.
  function curve(profile: ReturnType<typeof waterColumn>) {
    const top = profile.cloud - 1, span = 14
    const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: { shroud: { value: new Vector4(profile.cloud, profile.width, cloudLoss(profile), 1) } },
      vertexShader: 'varying float at; void main(){at=uv.x;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying float at;' + cloudLight +
        'void main(){gl_FragColor=vec4(sqrt(underCloud(-' + top.toFixed(2) + '-' + span.toFixed(1) + '*at)),1.);}',
    }))
    const bare = new Scene()
    quad.frustumCulled = false
    bare.add(quad)
    renderer.setRenderTarget(null)
    renderer.render(bare, camera)
    gl.readPixels(0, 4, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    let off = 0
    for (let x = 0; x < w; x++) {
      const wanted = Math.sqrt(daylightLeft(profile, top + span * (x + .5) / w)) * 255
      off = Math.max(off, Math.abs(pixels[4 * x + 1] - wanted))
    }
    quad.geometry.dispose()
    quad.material.dispose()
    if (off > 1.6) throw Error('Shader and simulation differ by ' + off.toFixed(1) + ' / 255 in the light under the cloud')
    return '  light curve within ' + off.toFixed(1) + ' / 255 of the simulation'
  }
  // The plate marks the turn. Far below the cloud the lamp on the diver's
  // own head has to find it, and nothing else may light it.
  function turning(id: number) {
    const dark = new Scene(), sea = new Sea(dark, sites[id]), at = -waterColumn(id).cloud - 11
    dark.clear()
    const tray = new Group()
    dark.add(tray)
    const disc = plateFace(tray, sea)
    tray.position.y = at
    camera.position.set(0, at + 1.25, 0)
    camera.rotation.x = -Math.PI / 2
    sea.update(3, -at, camera)
    sea.u.ownEyes.value = 1
    const look = (power: number, down: number) => {
      sea.u.torchSource.value.set(0, at + 1.25, 0, power)
      sea.u.torchAxis.value.set(Math.sqrt(1 - down * down), -down, 0, down > 0 ? 1.24 / down : 6)
      renderer.setRenderTarget(null)
      renderer.render(dark, camera)
      gl.readPixels(w / 2 - 24, h / 2 - 24, 48, 48, gl.RGBA, gl.UNSIGNED_BYTE, block)
      let total = 0
      for (let i = 1; i < block.length; i += 4) total += block[i]
      return total / 48 / 48
    }
    const lit = look(1, 1), unlit = look(0, 1), away = look(1, -.1)
    camera.rotation.x = 0
    camera.position.set(0, 0, 0)
    disc.geometry.dispose()
    ;(disc.material as ShaderMaterial).dispose()
    const report = '  plate by torch / unlit / torch away ' + [lit, unlit, away].map(v => v.toFixed(1)).join(' / ')
    // The thin clouds of the other two still pass a trace of daylight.
    if (!(lit > unlit + 70 && lit < 190 && Math.abs(away - unlit) < 1 && unlit < (id === 2 ? 3 : 20)))
      throw Error('Site ' + id + report)
    return report
  }
  try {
    for (const id of [2, 35, 37]) {
      const profile = waterColumn(id)
      // Keep Angelita's bank in a separate scene. It shapes the suspension
      // even here, but no branch or stone may occlude the reference card.
      const stage = new Scene(), site = sites[id]
      const layer = new Strata({ dive: { site }, scene: stage, sea: new Sea(stage, site), low }, profile)
      const middle = profile.cloud + profile.width * .5
      layer.active(middle)
      function measure(depth: number, distance: number, reflectance: number) {
        card.material.color.setScalar(reflectance)
        camera.position.y = card.position.y = -depth
        card.position.z = -distance
        layer.render(world)
        gl.readPixels(0, h / 2, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        let total = 0
        for (let i = 1; i < pixels.length; i += 4) total += pixels[i]
        return total / w
      }
      function signal(depth: number, distance: number) {
        return measure(depth, distance, .6) - measure(depth, distance, .1)
      }
      try {
        const initial = signal(middle - 4, 4)
        const near = signal(middle, .4)
        const distant = signal(middle, 4)
        const after = signal(middle + 4, 4)
        // A nearby line should fade progressively as the diver enters.
        if (id === 2) {
          const entry = [-.6, 0, .5, 1].map(offset => signal(profile.cloud + offset, .65))
          const crossing = 'Angelita · contrast at 65 cm on entry ' + entry.map(v => v.toFixed(1)).join(' / ')
          if (!(entry[0] > 90 && entry[3] < 15 && entry.every((v, i) => !i || entry[i - 1] - v > 5)))
            throw Error(crossing)
          reports.push(crossing)
        }
        const day = measure(middle, 6, .05)
        u.dusk.value = 1
        const night = measure(middle, 6, .05)
        // Only water inside the torch cone should light up.
        u.torchSource.value.set(0, -middle, 0, 1)
        u.torchAxis.value.z = -1
        const lit = measure(middle, 6, .05)
        u.torchAxis.value.z = 1
        const away = measure(middle, 6, .05)
        u.torchSource.value.w = 0
        u.dusk.value = 0
        // A following lens keeps an outline of the swimmer and of nothing
        // else at the same distance.
        world.state.view = 0
        const elsewhere = signal(middle, 4)
        swimmer.set(0, -middle, -4)
        const tracking = signal(middle, 4)
        swimmer.set(0, 0, 99)
        world.state.view = 2

        // Turn the lens up at the base and down at the top of the layer. The
        // card lies level on the far side, a white sheet and then a black one.
        const base = profile.cloud + profile.width
        const middleOf = (depth: number, far: number, reflectance: number) => {
          card.material.color.setScalar(reflectance)
          card.rotation.x = camera.rotation.x = Math.PI / 2 * Math.sign(depth - far)
          camera.position.y = -depth
          card.position.set(0, -far, 0)
          layer.render(world)
          gl.readPixels(w / 2 - 24, h / 2 - 24, 48, 48, gl.RGBA, gl.UNSIGNED_BYTE, block)
          let total = 0
          for (let i = 1; i < block.length; i += 4) total += block[i]
          return total / 48 / 48
        }
        const leak = middleOf(base + 3, profile.cloud - 3, 1) - middleOf(base + 3, profile.cloud - 3, 0)
        if (id === 2) {
          // The deepest dimple in the top face used to punch a hole
          // through the cloud. Check every pixel of the central patch.
          swimmer.set(0, -profile.cloud - 1.2, 0)
          world.dive.v = 1.3
          middleOf(base + 3, profile.cloud - 3, 1)
          const white = block.slice()
          middleOf(base + 3, profile.cloud - 3, 0)
          let peak = 0
          for (let i = 1; i < block.length; i += 4) peak = Math.max(peak, white[i] - block[i])
          if (peak > 1) throw Error('Angelita · light through wake ' + peak + ' / 255')
          world.dive.v = 0
          swimmer.set(0, 0, 99)
        }
        const ceiling = [1, 3, 6, 12].map(under => middleOf(base + under, profile.cloud - 3, 0))
        const onto = middleOf(profile.cloud - 2, base + 3, 0)
        card.rotation.x = camera.rotation.x = 0

        // Sink the lens through the layer in front of a dark wall. It may
        // not meet a flash in the haze, nor light again further down.
        let peak = 0, last = 0, rise = 0
        for (let depth = profile.cloud - .6; depth < base + 4.5; depth += .1) {
          const now = measure(depth, 9, 0)
          if (last < peak - 2) rise = Math.max(rise, now - last)
          peak = Math.max(peak, now)
          last = now
        }
        // Where the haze runs out, level sight lines meet almost none of it.
        // Rounding there once left black pixels across the picture.
        let holes = 0
        for (let k = -12; k <= 12; k++) {
          measure(base + 3.2 + .012 * k, 5, .6)
          gl.readPixels(0, h / 2 - 8, w, 16, gl.RGBA, gl.UNSIGNED_BYTE, frame)
          for (let i = 1; i < 4 * w * 16; i += 4) if (frame[i] < 90) holes++
        }

        const report = 'Site ' + id + ' · card contrast above / near / far / below / tracking / beside ' +
          [initial, near, distant, after, tracking, elsewhere].map(v => v.toFixed(1)).join(' / ') +
          ' · day / night / lit / away ' + [day, night, lit, away].map(v => v.toFixed(1)).join(' / ') +
          ' · sun through ' + leak.toFixed(1) + ' · ceiling 1, 3, 6, 12 m below ' + ceiling.map(v => v.toFixed(1)).join(' / ') +
          ' · onto / within ' + onto.toFixed(0) + ' / ' + peak.toFixed(0) + ' · second rise ' + rise.toFixed(1) + ' · holes ' + holes
        reports.push(report)
        if (!(initial > near && near > distant && after > distant && tracking > distant + 8 && Math.abs(elsewhere - distant) < 1 &&
          night < day * .6 && lit > night + 5 && Math.abs(away - night) < 1 &&
          ceiling.every((v, i) => !i || v < ceiling[i - 1] + .3) && ceiling[3] < ceiling[0] &&
          rise < 3 && !holes) ||
          gl.getError() !== gl.NO_ERROR) throw Error(report)
        // From under Angelita nobody sees the sun, or more than a faint glow.
        // The lens used to meet 206 in the layer, 107 below it and the sun.
        if (id === 2 && !(leak < 1 && ceiling[0] < 28 && ceiling[0] > 2 && ceiling[3] < 6 && peak < 185 && peak < onto * 1.35))
          throw Error(report)
        reports.push(curve(profile))
        reports.push(turning(id))
      } finally {
        layer.dispose()
      }
    }
  } finally {
    card.material.dispose()
    card.geometry.dispose()
    renderer.dispose()
  }
  return reports.join('\n')
}
