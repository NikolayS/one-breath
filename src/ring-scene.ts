// The picture, the sound and the buttons of Bubble rings. The site around the
// diver is the one of the dives, by day. What happens is in rings.ts.
import * as T from 'three'
import { DiveScene } from './scene.ts'
import { Dive, clamp, mix, smooth } from './engine.ts'
import { V, common, randGen } from './ocean.ts'
import { hasCliff, withVisitors } from './visibility.ts'
import { pacificSwell } from './horizon.ts'
import { watchPlay } from './play-focus.ts'
import { SwimInput } from './swim-input.ts'
import { lineLimit } from './archive.ts'
import { sites } from './world.ts'
import { icon } from './icons.ts'
import { RingSwim, holds, readRings, ringRoom, scullSpeed, writeRings, type Ring, type RingEvent } from './rings.ts'

const { PI, sin, cos, exp, sqrt, hypot, max, min } = Math
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1)
const views = ['From above', 'First person', 'From the side']
// Beside the line, with the back to it and to any wall behind it.
const spot = V(1.02, 0, -1.34)

const align = (a: T.Vector3, b: T.Vector3) => new T.Quaternion().setFromUnitVectors(a, b)
const around = (axis: T.Vector3, angle: number) => new T.Quaternion().setFromAxisAngle(axis, angle)
const basis = new T.Matrix4()
function frame(along: T.Vector3, across: T.Vector3) {
  const z = V().crossVectors(across, along).normalize(), x = V().crossVectors(along, z)
  return new T.Quaternion().setFromRotationMatrix(basis.makeBasis(x, along, z))
}

// Where a hand is: the wrist and elbow beside the ribs, which way the fingers
// and the thumb point, how far the shoulder has gone up and the fingers curl.
type Hold = { hand: number[], pole: number[], along: number[], thumb: number[], high: number, curl: number, spread: number }
// Soft elbows, palms slightly forward of the ribs to tread water.
const balance: Hold = { hand: [.595, .39, .22], pole: [.4, -.73, -.65], along: [.73, .08, .65], thumb: [-.56, .16, .73], high: .06, curl: .18, spread: .73 }
// Together in front of the face, then stretched out overhead.
const gather: Hold = { hand: [.036, .665, .34], pole: [.75, -.72, .05], along: [-.05, .97, -.12], thumb: [.02, -.12, -1], high: .22, curl: .05, spread: .12 }
const reach: Hold = { hand: [.03, 1.17, .09], pole: [.95, .1, .25], along: [-.045, 1, .03], thumb: [.02, .03, -1], high: 1, curl: .02, spread: .08 }
const blend = (a: number[], b: number[], u: number) => a.map((x, i) => mix(x, b[i], u))
function between(a: Hold, b: Hold, u: number): Hold {
  return { hand: blend(a.hand, b.hand, u), pole: blend(a.pole, b.pole, u), along: blend(a.along, b.along, u), thumb: blend(a.thumb, b.thumb, u),
    high: mix(a.high, b.high, u), curl: mix(a.curl, b.curl, u), spread: mix(a.spread, b.spread, u) }
}
// The arms of this move are its own. The skeleton, the suit and the gloves
// are the ones of every dive, solved here with one plain elbow each.
function placeArms(body, raise: number, falling: boolean, t: number, swim: RingSwim) {
  const { Spine2 } = body.suit.bones
  const first = smooth(raise / .52), last = smooth((raise - .42) / .58)
  const effort = min(1, hypot(swim.bankX, swim.bankZ)) * (1 - smooth(raise / .34))
  for (const arm of body.arms) {
    const { side: s, hi, mid, lo, shoulder } = arm
    // Going up the hands meet at the face. Coming down they open to the sides.
    let h = falling ? between(balance, reach, smooth(raise)) : raise < .47 ? between(balance, gather, first) : between(between(balance, gather, first), reach, last)
    if (falling) h = { ...h, hand: [h.hand[0] + .26 * sin(PI * smooth(raise)), h.hand[1], h.hand[2]] }
    const free = 1 - smooth(raise / .3)
    const stroke = swim.scull + s * 1.24
    const idle = free * (1 - effort)
    const hand = V(s * (h.hand[0] + idle * .045 * cos(stroke)),
      h.hand[1] + idle * .034 * sin(stroke - .8), h.hand[2] + idle * .057 * sin(stroke))
    // Sweep the water past a bent elbow on the trailing side. The
    // leading hand reaches, then feathers back as the shoulders bank.
    const catchSide = .5 + .5 * s * clamp(swim.bankX, -1, 1)
    const draw = effort * (.35 + .65 * catchSide)
    hand.x += s * (effort * .05 - draw * (.134 + .104 * cos(stroke)))
    hand.z += draw * (.072 + .123 * sin(stroke))
    hand.y -= draw * (.07 + .065 * sin(stroke - .8))
    body.suit.uniforms.reach.value.setComponent(s < 0 ? 0 : 1, h.high * h.high)
    shoulder.child(Spine2, Spine2.q.clone().multiply(around(Z, s * .879 * h.high)))
    const shift = V(-s * .068, -.022, .017).applyQuaternion(Spine2.q).multiplyScalar(h.high)
    shoulder.pos.addScaledVector(shift, .48)
    shoulder.to.add(shift)
    const origin = shoulder.to.clone(), way = Spine2.point(hand).sub(origin)
    const A = hi.length, B = mid.length, L = A + B - .0009, wanted = way.length()
    const len = max(.085, L - .015 * Math.log1p(exp((L - wanted) / .015)))
    way.normalize()
    const pole = V(s * h.pole[0], h.pole[1], h.pole[2])
    pole.addScaledVector(way, -pole.dot(way)).normalize()
    const along = (A * A - B * B + len * len) / (2 * len)
    const elbow = origin.clone().addScaledVector(way, along).addScaledVector(pole, sqrt(max(0, A * A - along * along)))
    const wrist = origin.clone().addScaledVector(way, len)
    const upper = elbow.clone().sub(origin).normalize(), fore = wrist.clone().sub(elbow).normalize()
    const out = V(s, 0, 0)
    hi.set(origin, align(out, upper).multiply(align(hi.unit, out)))
    // The wrist gives a little and the forearm turns with the palm.
    const point = V(s * h.along[0], h.along[1] - draw * .22, h.along[2] + draw * .24 * cos(stroke)).normalize()
      .lerp(fore, .3 + .48 * draw).normalize()
    const palm = frame(point, V(s * h.thumb[0], h.thumb[1], h.thumb[2]))
    palm.multiply(around(Y, s * (draw * (.52 + .44 * sin(stroke)) + idle * .28 * cos(stroke))))
    const hold = palm.clone().multiply(arm.bind)
    mid.set(elbow, align(mid.unit.clone().applyQuaternion(hold), fore).multiply(hold))
    lo.set(wrist, hold)
    arm.end.position.copy(wrist)
    arm.end.quaternion.copy(palm)
    arm.mount.position.copy(wrist).addScaledVector(fore, -.048)
    arm.mount.quaternion.copy(frame(fore, X.clone().applyQuaternion(palm)))
    for (let i = 0; i < 5; i++) {
      let parent = lo
      for (let k = 0; k < 3; k++) {
        const bone = arm.fingers[i][k], bend = (.05 + h.curl + .03 * i * h.curl) * (k + 1)
        const to = i ? V((2.2 - i) * -.07 * h.spread, cos(bend), -s * sin(bend)) :
          V(.24 + .3 * h.spread - .16 * k, 1, -s * (.1 + .22 * h.spread))
        to.normalize().applyQuaternion(palm)
        bone.child(parent, align(bone.unit.clone().applyQuaternion(lo.q), to).multiply(lo.q))
        parent = bone
      }
    }
  }
  body.suit.upload()
}

// Air in water is a mirror from almost every side. Bend a thin tube of it to a
// ring, let it tremble and roll inward, and light it from the surface.
class RingMesh {
  mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  ring: Ring | null = null
  fade = 0
  constructor(world: RingScene, geometry: T.BufferGeometry, seed: number) {
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...world.sea.u, size: { value: new T.Vector4(.2, .012, 0, 0) }, seed: { value: seed * 2.3 }, life: { value: 0 }, dot: { value: .001 }, show: { value: 1 } },
      vertexShader: `
        uniform vec4 size; uniform float seed,life,dot;
        varying vec3 P,N; varying vec2 at;
        void main(){
          float a=position.x*6.2831853, b=position.y*6.2831853, w=size.z;
          float sway=.52*sin(2.*a+seed+life*1.6)+.34*sin(3.*a-seed*2.-life*2.3)+.2*sin(5.*a+life*2.9);
          float lift=.6*sin(3.*a+seed*1.7-life*1.9)+.4*sin(2.*a-life*1.3+seed);
          float r=size.x*(1.+w*sway);
          // The tube is never quite even. It pinches where it will break.
          float thick=size.y*(1.+.16*sin(4.*a+seed*3.-life*.7)+.12*sin(9.*a-seed+life*1.1)+1.6*w*sin(13.*a+seed));
          vec3 out3=vec3(cos(a),0.,sin(a));
          vec3 centre=out3*r+vec3(0.,size.x*w*lift,0.);
          vec4 eye=modelViewMatrix*vec4(centre,1.);
          thick=max(thick,-eye.z*dot);
          vec3 n=out3*cos(b)+vec3(0.,1.,0.)*sin(b);
          N=n; at=position.xy;
          P=(modelMatrix*vec4(centre+n*thick,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
        }`,
      fragmentShader: common + `
        uniform float life,show; varying vec3 P,N; varying vec2 at;
        void main(){
          vec3 rd=normalize(P-cameraPosition), n=normalize(N);
          float facing=max(0.,-dot(n,rd));
          vec3 back=reflect(rd,n);
          vec3 light=mix(tint,vec3(.86,.97,1.),.84)*(1.-.45*fade)*(1.-.8*dusk)*1.08;
          // The bright window overhead, folded onto the upper side of the tube.
          float window=smoothstep(.25,.95,back.y);
          float under=smoothstep(-.1,-.9,back.y);
          // Streaks on the skin of the air run over the top and in.
          float roll=sin(at.x*6.2831853*26.+at.y*6.2831853*2.-life*9.);
          float skin=.5+.5*roll;
          vec3 col=mix(underwater(back)*1.6,light,.46+.46*window);
          col*=1.-.42*under*(.6+.4*skin);
          col+=light*(.16*skin*(1.-under)+.62*pow(window,5.));
          // Through the middle of the tube the water behind still shows.
          float edge=1.-facing;
          float alpha=show*mix(.70,1.,smoothstep(.12,.7,edge)+.6*window);
          col=fogMix(col,P);
          gl_FragColor=vec4(col,clamp(alpha,0.,1.));
        }`,
    })
    world.sea.shelfLight?.attach(material)
    world.sea.diveLights?.attach(material)
    world.sea.settled?.(material)
    this.mesh = new T.Mesh(geometry, material)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    // After the water, before the loose bubbles.
    this.mesh.renderOrder = 11
    world.scene.add(this.mesh)
  }
  draw(dot: number, dt: number) {
    const { ring, mesh, mesh: { material: { uniforms: u } } } = this
    if (!ring) return
    this.fade = ring.whole ? 1 : this.fade - dt * 7
    mesh.visible = this.fade > 0
    if (!mesh.visible) return void (this.ring = null)
    mesh.position.set(ring.x + spot.x, ring.y, ring.z + spot.z)
    u.size.value.set(ring.radius, ring.core, ring.wobble, 0)
    u.life.value = ring.age
    u.dot.value = dot
    u.show.value = this.fade * smooth(ring.age / .16)
  }
}
function tube(low: boolean) {
  const n = low ? 72 : 132, m = low ? 6 : 9, at = [], index = []
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    at.push(i / n, j / m, 0)
    const k = i * (m + 1) + j
    if (i && j) index.push(k - m - 2, k - m - 1, k, k - m - 2, k, k - 1)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  geometry.setIndex(index)
  return geometry
}

// Loose air: failed tries, the trail of a ring and the necklace it leaves.
class Bubbles {
  points: T.Points<T.BufferGeometry, T.ShaderMaterial>
  private at: Float32Array
  private look: Float32Array
  private v: Float32Array
  private life: Float32Array
  private next = 0
  private rnd = randGen(911)
  constructor(world: RingScene, private count: number) {
    this.at = new Float32Array(count * 3).fill(-999)
    this.look = new Float32Array(count * 2)
    this.v = new Float32Array(count * 3)
    this.life = new Float32Array(count)
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(this.at, 3).setUsage(T.DynamicDrawUsage))
    geometry.setAttribute('look', new T.BufferAttribute(this.look, 2).setUsage(T.DynamicDrawUsage))
    this.points = new T.Points(geometry, new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...world.sea.u, height: { value: 800 } },
      vertexShader: `
        uniform float height,fog; attribute vec2 look; varying float amp,big;
        void main(){
          vec4 eye=viewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*eye;
          // A tiny bubble keeps a pixel and loses light instead.
          float px=look.x*height*projectionMatrix[1][1]/max(.12,-eye.z);
          gl_PointSize=clamp(px,1.6,90.);
          big=smoothstep(5.,16.,px);
          amp=look.y*min(1.,px/1.6)*exp(-max(0.,-eye.z)*fog*.62)*smoothstep(.1,.45,-eye.z);
        }`,
      fragmentShader: `
        uniform vec3 tint; uniform float fade,dusk; varying float amp,big;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          // Large ones flatten as they rise.
          uv.y*=1.+.35*big;
          float r=length(uv);
          if(r>1.)discard;
          float rim=smoothstep(.55,.9,r)*(1.-smoothstep(.93,1.,r));
          float glint=1.-smoothstep(.03,.42,length(uv-vec2(-.18,-.45)));
          float small=1.-smoothstep(.35,1.,r);
          vec3 light=mix(tint,vec3(.80,.96,1.),.7)*(1.-.7*fade)*(1.-.8*dusk);
          float alpha=mix(.8*small,.8*rim+.95*glint+.13,big);
          gl_FragColor=vec4(light*(.86+.4*glint),amp*alpha);
        }`,
    }))
    this.points.frustumCulled = false
    this.points.renderOrder = 12
    world.scene.add(this.points)
  }
  add(x: number, y: number, z: number, size: number, vx = 0, vy = 0, vz = 0, life = 4) {
    const i = this.next, k = i * 3
    this.next = (i + 1) % this.count
    this.at[k] = x; this.at[k + 1] = y; this.at[k + 2] = z
    this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz
    this.look[2 * i] = size
    this.life[i] = life * (.75 + .5 * this.rnd())
  }
  jitter(w: number) { return (this.rnd() - .5) * 2 * w }
  random() { return this.rnd() }
  update(dt: number, t: number) {
    const { at, v, look, life } = this
    const drag = exp(-dt * 2.6)
    for (let i = 0; i < this.count; i++) {
      if (life[i] <= 0) continue
      const k = i * 3, size = look[2 * i]
      life[i] -= dt
      // Large bubbles are faster, and swing more on their way.
      const rise = .16 + min(.24, size * 9), swing = min(.16, size * 7)
      v[k] = v[k] * drag + swing * dt * 7 * cos(5.1 * t + i * 2.4)
      v[k + 2] = v[k + 2] * drag + swing * dt * 7 * sin(4.4 * t + i * 1.7)
      v[k + 1] = rise + (v[k + 1] - rise) * drag
      at[k] += v[k] * dt; at[k + 1] += v[k + 1] * dt; at[k + 2] += v[k + 2] * dt
      if (at[k + 1] > -.06) life[i] = 0
      look[2 * i + 1] = smooth(life[i] / .7)
      if (life[i] <= 0) at[k + 1] = -999
    }
    this.points.geometry.attributes.position.needsUpdate = this.points.geometry.attributes.look.needsUpdate = true
  }
  clear() {
    this.life.fill(0)
    for (let i = 0; i < this.count; i++) this.at[3 * i + 1] = -999
  }
}

export class RingScene extends DiveScene {
  declare swim: RingSwim
  declare meshes: RingMesh[]
  declare air: Bubbles
  declare lens: T.Vector3
  declare aim: T.Vector3
  declare settled: boolean
  declare falling: boolean
  declare last: number
  // From above, through the mask or from the side.
  declare angle: number

  constructor(host: HTMLElement, state, site, gear) {
    // The plate hangs where there is still light to see a ring by.
    super(host, new Dive({ code: 'CWTB', target: min(site.vis < 10 ? 12 : 15, lineLimit(site)), site, perks: gear, mode: 'Training', system: 'AIDA' } as any),
      // By day and without a lamp, whatever the next dive is set to.
      { ...state, view: 0, lighting: 'Daylight', headTorch: false })
  }
  // The scene of the dives draws its first picture while it is being built.
  private begin() {
    const { dive } = this
    dive.phase = 'down'
    dive.t = 60
    const bed = this.shoreFloor?.(spot.x, spot.z) ?? Infinity
    this.swim = new RingSwim(min(dive.target - 2.7, bed - 2.5), 1 + (Date.now() % 9973))
    this.swim.slow = this.state.motion
    const shape = tube(this.low)
    this.meshes = Array.from({ length: 6 }, (_, i) => new RingMesh(this, shape, i))
    this.air = new Bubbles(this, this.low ? 240 : 520)
    this.lens = V()
    this.aim = V()
    this.last = 0
    // Equipment of a timed dive that has no part in this.
    this.drone.root.visible = this.drone.cord.visible = this.cord.visible = this.ring.visible = this.returnTag.visible = this.plate.visible = false
    this.plate.visible = true
    this.buoy.position.y = .011
  }
  show(events: RingEvent[]) {
    const { air, swim: s } = this
    const low = this.low ? .5 : 1, wide = (n: number) => Math.round(n * low)
    for (const { type, ring, other } of events) {
      if (type === 'ring') {
        const mesh = this.meshes.find(m => !m.ring) ?? this.meshes[0]
        mesh.ring = ring
        for (let i = 0; i < wide(14); i++) air.add(...this.lips(.03), .003 + .006 * air.random(), air.jitter(.25), .25 + .3 * air.random(), air.jitter(.25), 3)
      }
      if (type === 'burst') for (let i = 0; i < wide(84); i++) {
        const big = i < 13
        air.add(...this.lips(.05), big ? .05 + .06 * air.random() : .008 + .024 * air.random() ** 2,
          air.jitter(1.1), .3 + 1.2 * air.random(), air.jitter(1.1), 8)
      }
      if (['touch', 'tangle', 'fade'].includes(type)) for (const r of [ring, other]) if (r) {
        // The ring comes apart into a string of beads.
        const n = wide(64)
        for (let i = 0; i < n; i++) {
          const a = i / n * 2 * PI, bead = i % 3 === 0
          air.add(r.x + spot.x + r.radius * cos(a), r.y + air.jitter(.012), r.z + spot.z + r.radius * sin(a),
            bead ? .036 + .02 * air.random() : .012 + .012 * air.random(), .1 * cos(a) + air.jitter(.05), r.speed + air.jitter(.05), .1 * sin(a) + air.jitter(.05), 6)
        }
      }
      if (type === 'pass') for (let i = 0; i < wide(12); i++)
        air.add(s.x + spot.x + air.jitter(.2), s.y - 1.1 + air.jitter(.3), s.z + spot.z + air.jitter(.2), .003 + .005 * air.random(), 0, .5, 0, 3)
    }
  }
  // Back down with a full breath. Nothing of the last one is left over.
  clearWater() {
    this.air.clear()
    this.settled = false
    this.last = 0
    for (const mesh of this.meshes) {
      mesh.ring = null
      mesh.mesh.visible = false
    }
  }
  private lips(w: number): [number, number, number] {
    const { x, y, z } = this.player.head.localToWorld(V(0, .03, .16))
    return [x + this.air.jitter(w), y + this.air.jitter(w), z + this.air.jitter(w)]
  }
  override render(dt: number, openingFrame = false) {
    if (!this.swim) this.begin()
    if (this.w !== this.host.clientWidth || this.h !== this.host.clientHeight) this.resize()
    const { swim: s, dive: d, player: body, sea, camera: cam } = this
    const { root } = body
    // Slow motion slows the fish and the light as well.
    this.time += dt * s.pace
    const t = this.time, depth = max(.2, -s.y), step = dt * s.pace
    d.d = d.best = depth
    d.v = -s.vy
    d.drive = s.power
    this.falling = s.raise < this.last ? true : s.raise > this.last ? false : this.falling
    this.last = s.raise
    // At rest the knees hang and the blades scull. The first kick straightens
    // the body under the hands.
    const calm = 1 - smooth(s.raise / .7), load = s.hold == null ? 0 : smooth(s.hold / .5), puff = 1 - smooth(s.blown / .55)
    const breathing = s.phase === 'breathing' ? 1 : 0
    root.visible = true
    root.position.set(s.x + spot.x, s.y + calm * .02 * sin(t * .9), s.z + spot.z)
    // The avatar faces -Z. A positive Z rotation tips its crown
    // toward world +X after the half-turn about Y.
    const effort = min(1, hypot(s.bankX, s.bankZ))
    // The rib cage turns into the catch. Let the pelvis and fins keep
    // following the old glide while the hands reverse the stroke.
    const roll = .14 + .085 * s.power
    const speed = max(scullSpeed, hypot(s.vx, s.vz))
    const hipX = mix(s.bankX, s.vx / speed, .76 * calm)
    const hipZ = mix(s.bankZ, s.vz / speed, .76 * calm)
    root.rotation.set(-.05 - .07 * calm + .02 * sin(t * .7) - roll * hipZ,
      PI - .062 * hipX * calm, .038 * calm * sin(t * .43) + roll * hipX, 'YXZ')
    body.animate({
      style: 'bi', cycle: s.cycle + calm * effort * .075 * sin(s.scull), power: max(s.power, (.1 + .22 * effort) * calm),
      time: t, flow: clamp(hypot(s.vy, s.vx, s.vz) / 1.3), up: true,
      pose: .5 * calm, balance: .55 * calm, idle: calm, pressure: 1 + depth / 10,
      coil: calm * (.16 * s.bankX + .052 * effort * sin(s.scull - .65)),
      // Face up: to the ring, or past the hands to the surface.
      tuckHead: mix(-.62, -1.12, calm) * (1 - .8 * breathing) - .08 * load,
      breath: .5 * load - .2 * puff + (breathing ? .4 + .4 * sin(t * 2.2) : 0),
      mouth: breathing ? .35 + .25 * sin(t * 2.2) : .3 * load + .34 * puff, rounded: breathing ? 0 : max(load, puff), cheek: .9 * load,
    })
    // Everybody likes to see the first breath from outside.
    const first = this.angle === 1 && !breathing
    // Hands that came up past the lens would hide the ring. They go around it.
    placeArms(body, s.raise, this.falling || first, t, s)
    body.firstPerson(first)
    body.suit.uniforms.waterY.value = depth < 2 ? pacificSwell(d.site, root.position.x, root.position.z, t) : 0
    root.updateMatrixWorld()
    // The line and its plate hang still. Somebody waits at the float.
    this.diveLine.update(d, t, 0, 0, 0, 0)
    this.diveLine.draw()
    this.plate.visible = true
    for (const label of this.labels) label.visible = Math.abs(depth + label.position.y) < 6
    this.buddy(t, depth)
    this.look(dt, first, openingFrame)
    const { right } = s, e = cam.matrixWorld.elements, flat = hypot(e[0], e[2]) || 1
    right.x = e[0] / flat
    right.z = e[2] / flat
    body.unseen(first ? cam : undefined)
    // The trail of small bubbles a ring sheds.
    if (this.state.motion || dt) for (const ring of s.rings) if (air(step * (this.low ? 5 : 11), this.air)) {
      const a = this.air.random() * 2 * PI, r = ring.radius
      this.air.add(ring.x + spot.x + r * cos(a), ring.y - .02, ring.z + spot.z + r * sin(a), .0025 + .004 * this.air.random(), -.12 * cos(a), .05, -.12 * sin(a), 2.4)
    }
    // Some always leaks from the lips under pressure.
    if (load && air(step * 14, this.air)) this.air.add(...this.lips(.02), .002 + .003 * this.air.random(), 0, .2, 0, 2)
    this.air.update(step, t)
    this.air.points.material.uniforms.height.value = this.renderer.domElement.height / 2
    const pixel = 2 * Math.tan(cam.fov * PI / 360) / max(1, this.renderer.domElement.height)
    for (const mesh of this.meshes) mesh.draw(pixel * 1.05, dt)

    // The bubble game runs on its own clock, including slow motion.
    const shoalTime = t + (this.waterDay?.phase ?? 0)
    this.animalPass?.(t, depth)
    this.school?.(shoalTime, depth)
    this.reefSchool?.(t, depth)
    if (this.silversides) this.silversides.visible = depth < 38
    sea.adapted = 0
    sea.update(t, depth, cam, 0)
    if (sea.u.nearField) sea.u.nearField.value = first ? 0 : min(5.8, max(0, cam.position.distanceTo(root.position) - 1.7)) * smooth((10 - (sea.visibility ?? d.site.vis)) / 5)
    this.ledgeLife?.(shoalTime, root.position)
    this.residents?.(t, root.position)
    if (this.reefFlat) this.reefFlat.top.visible = false
    if (this.reefFlat || this.arch) sea.u.reefTop.value = 0
    this.teams?.update(t)
    this.shadows?.[3].copy(root.position)
    this.particles.visible = this.state.motion
    if (this.strata) sea.u.ownEyes.value = 0
    const split = this.horizon.expose(this)
    if (this.coastline) this.coastline.visible = split
    if (this.bank) this.bank.visible = split || depth < 8
    this.frameScenery?.(cam, this.horizon.reflect, this.horizon.dry)
    const draw = () => {
      if (split) this.horizon.render(this)
      else if (this.strata?.active(-cam.position.y)) this.strata.render(this)
      else if (this.horizon.resolve && this.horizon.useResolve(this)) this.horizon.submerged(this)
      else this.renderer.render(this.scene, cam)
    }
    if (openingFrame) {
      // Whatever can appear later is drawn once behind the loading screen.
      for (const mesh of this.meshes) mesh.mesh.visible = true
      withVisitors(this.scene, draw)
      for (const mesh of this.meshes) mesh.mesh.visible = false
    } else draw()
    if (this.budget.sample(performance.now())) this.resize()
  }
  // A second diver watches from the float, as in every dive.
  private buddy(t: number, depth: number) {
    const { safety: b } = this
    b.root.visible = depth < 15
    if (!b.root.visible) return
    b.root.position.set(-.95 + .04 * sin(t * .8), -.5 + .02 * sin(t * 1.9) + pacificSwell(this.dive.site, -.95, -1, t), -1)
    b.root.rotation.set(.8, 1.1 + .05 * sin(t * .6), .1, 'YXZ')
    b.animate({ up: true, pose: .5, watch: 1, cycle: t * .46, power: .16, time: t, tuckHead: .3 })
  }
  private look(dt: number, first: boolean, now: boolean) {
    const { swim: s, player: { head, root }, camera: cam, dive: { site } } = this
    const portrait = smooth((1.05 - cam.aspect) / .5)
    let fov = mix(50, 58, portrait)
    s.from = first ? 1.7 : 1.02
    s.to = first ? .78 : .12
    if (first) {
      cam.position.copy(head.localToWorld(V(0, .14, .27)))
      // The gaze goes up to the ring and the light, with the hands before it.
      const ahead = V(.05 * s.bankX, 1, -.2 + .04 * s.bankZ)
      cam.up.copy(Z)
      fov = mix(80, 92, portrait)
      cam.lookAt(cam.position.clone().add(ahead))
      this.settled = false
    } else {
      const ring = s.next, side = this.angle === 2
      const over = ring ? clamp(ring.y - s.y - .9, 0, 4.4) : 0
      const chest = root.position.y + .42
      // Close enough to read a face in murky water, far enough for both arms.
      const near = mix(1, .84, smooth((14 - (this.sea.visibility ?? site.vis)) / 8))
      const aim = V(root.position.x, chest + (side ? .4 * over + .1 * portrait : .42 * over + .12 * portrait), root.position.z)
      if (ring) {
        aim.x += .4 * (ring.x + spot.x - root.position.x)
        aim.z += .4 * (ring.z + spot.z - root.position.z)
      }
      // Leave a stable reference across the frame. Following the hips
      // one-for-one made a stroke look like the reef was sliding past.
      const follow = mix(.35, .58, portrait)
      aim.x = mix(spot.x, aim.x, follow)
      aim.z = mix(spot.z, aim.z, follow)
      const eye = V()
      if (side) {
        const far = (mix(4.6, 4.7, portrait) + .42 * over) * near, turn = 1.12
        eye.set(aim.x + far * sin(turn) * cos(.2), aim.y + far * sin(.2), aim.z - far * cos(turn) * cos(.2))
      } else {
        // The lens waits above and in front. The ring grows toward it, and
        // then the diver.
        const up = max(mix(3.75, 3, s.raise) * near, over + 2.1), far = mix(1.95, 2.15, portrait) * near
        eye.set(aim.x + .35, s.y + .4 + up, aim.z - far)
      }
      // Under the surface to the end. Stand back instead when it gets low, and
      // look out of the water only for the breath.
      const roof = -.62, breath = s.phase === 'breathing'
      if (breath) {
        eye.set(root.position.x + .5, .42, root.position.z - 2.5)
        aim.set(root.position.x - .22, .12, root.position.z)
      } else if (eye.y > roof) {
        const lost = eye.y - roof
        eye.y = roof
        const wide = hypot(eye.x - aim.x, eye.z - aim.z), out = 1 + min(1.2, lost * .5) / max(.5, wide)
        eye.x = aim.x + (eye.x - aim.x) * out
        eye.z = aim.z + (eye.z - aim.z) * out
      }
      const ease = now || !this.settled ? 1 : 1 - exp(-dt * 3.4)
      this.lens.lerp(eye, ease)
      this.aim.lerp(aim, now || !this.settled ? 1 : 1 - exp(-dt * 5))
      this.settled = true
      cam.position.copy(this.lens)
      const rail = site.id === 0 ? 5.4 : site.id === 1 ? 6.4 : site.feature === 'belize' ? 6.4 : Infinity
      const from = hypot(cam.position.x, cam.position.z)
      if (from > rail) { cam.position.x *= rail / from; cam.position.z *= rail / from }
      if (hasCliff(site)) cam.position.z = min(cam.position.z, 3)
      if (this.shoreFloor) cam.position.y = max(cam.position.y, .57 - this.shoreFloor(cam.position.x, cam.position.z))
      this.clearReef?.(cam.position, this.aim)
      if (this.clearAnimals) this.passWildlife(cam.position, this.aim, this.clearAnimals(cam.position, this.aim, 0, this.time))
      if (!breath) cam.position.y = min(cam.position.y, -.55)
      cam.up.copy(Y)
      cam.lookAt(this.aim)
    }
    if (cam.fov !== fov) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    cam.updateMatrixWorld()
  }
}
// One more bubble, on average this many a second.
const air = (chance: number, bubbles: Bubbles) => bubbles.random() < chance

const style = `
#rings { --gold:#ffda78 }
#rings, #rings .rView, .rVeil { position:absolute; inset:0 }
#rings button, #rings select { pointer-events:auto }
#rings .diveHead { top:max(14px, env(safe-area-inset-top)); left:max(14px, env(safe-area-inset-left)); right:max(14px, env(safe-area-inset-right)); gap:8px }
#hud #rings .diveHead .tools { gap:4px; flex:none }
#hud #rings .diveHead .tools .icon { flex:none; height:44px }
#hud #rings .diveHead .tools .icon:not(.audioWaiting) { width:44px; padding:0 }
#hud #rings .diveHead .tools .icon svg { width:22px; height:22px }
#rings label { flex:0 1 270px; min-width:0 }
#rings label > span { display:block; font-size:12px; font-weight:700; color:#d1e7f4; padding-left:13px }
#rings select { width:100%; height:44px; padding:0 34px 0 12px; font:inherit; font-size:16px; font-weight:700; color:#fff; border:1px solid #ffffff38; border-radius:22px;
  text-overflow:ellipsis; appearance:none; -webkit-appearance:none; background:#02243f93 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='m1 1 5 5 5-5' fill='none' stroke='white' stroke-width='2'/%3E%3C/svg%3E") no-repeat right 13px center/11px }
#rings select option { color:#02243f; background:#fff }
#rings .rScore { position:absolute; top:calc(max(14px, env(safe-area-inset-top)) + 74px); left:max(16px, env(safe-area-inset-left)); width:178px; display:grid; grid-template-columns:auto 1fr; column-gap:11px; align-items:center }
#rings .rScore output { grid-row:1/3; min-width:27px; text-align:center; font-size:46px; line-height:1; font-weight:700; letter-spacing:-.03em }
#rings .rScore output.up { animation:rUp .7s ease-out }
@keyframes rUp { 30% { transform:scale(1.45); color:var(--gold) } }
#rings .rScore small { font-size:13px; line-height:1.3; font-weight:700; color:#d8edf8; align-self:end }
#rings .rAir { height:10px; align-self:start; margin-top:3px; border-radius:6px; background:#02243fa8; box-shadow:0 0 0 1px #ffffff45; overflow:hidden }
#rings .rAir i { display:block; height:100%; border-radius:6px; transform-origin:0 50%; background:linear-gradient(90deg,#9af3ff,#e9fdff) }
#rings.low .rAir i { background:var(--gold) }
#rSay { position:absolute; left:50%; bottom:calc(max(30px, env(safe-area-inset-bottom)) + 124px); transform:translateX(-50%); width:max-content; max-width:88%; padding:9px 18px; border-radius:22px;
  font-size:18px; font-weight:700; text-align:center; background:#02243fb5; transition:opacity .25s }
#rSay:empty { opacity:0 }
#rSay.good { color:var(--gold) }
#rings .rPads { position:absolute; bottom:max(26px, env(safe-area-inset-bottom)); left:max(24px, env(safe-area-inset-left)); right:max(24px, env(safe-area-inset-right)); display:flex; justify-content:space-between }
#rings .rPads button { position:relative; width:98px; height:98px; padding:0; border-radius:50%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; font-size:17px; font-weight:700;
  touch-action:none; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none }
#rings.out .rPads button { opacity:.4 }
#rBlow { color:#fff; background:#03192cc2; border:0 }
#rBlow::before, #rBlow::after { content:''; position:absolute; inset:-7px; border-radius:50%; pointer-events:none; -webkit-mask:radial-gradient(closest-side, transparent calc(100% - 7px), #000 calc(100% - 6px)); mask:radial-gradient(closest-side, transparent calc(100% - 7px), #000 calc(100% - 6px)) }
#rBlow::before { background:conic-gradient(#ffffff40 var(--from), #ffda78a8 0 var(--to), #ffffff40 0) }
#rBlow::after { background:conic-gradient(#fff var(--hold, 0turn), transparent 0) }
#rBlow.sweet { background:var(--gold); color:#1c2a35; text-shadow:none }
#rings .rPads kbd { font-size:11px }
#rings .rRest { position:absolute; left:50%; bottom:max(26px, env(safe-area-inset-bottom)); transform:translateX(-50%); width:min(330px, 88%); padding:18px; text-align:center; border-radius:22px; background:#02243fd9; pointer-events:auto }
#rings .rRest strong { display:block; font-size:24px }
#rings .rRest p { margin:3px 0 13px }
#rings .rRest button { width:100%; height:56px; font-size:18px }
#rings [hidden] { display:none }
.rVeil { background:#bfeefb; opacity:0; transition:opacity .26s; pointer-events:none }
.rVeil.on { opacity:1 }
#rings .manualLink { position:absolute; top:138px; left:50%; transform:translateX(-50%); width:min(330px, 88%); pointer-events:auto }
@media (min-width:900px) and (pointer:fine) {
  /* In the corner, so that the whole diver stays in the picture. */
  #rings .rPads { justify-content:flex-end; gap:32px }
  #rSay { bottom:40px }
}
@media (max-width:700px), (pointer:coarse) { #rings .rPads kbd { display:none } }
/* Between the thumbs, where it hides neither the fins nor the ring. */
@media (min-width:360px) and (max-width:700px) and (orientation:portrait) {
  #rSay { bottom:calc(max(26px, env(safe-area-inset-bottom)) + 49px); transform:translate(-50%, 50%); width:auto; max-width:calc(100vw - 266px); padding:8px 9px; border-radius:16px; font-size:16px; line-height:1.25; text-wrap:balance }
}
@media (max-height:480px) {
  #rings .rScore { top:78px }
  #rSay { bottom:34px; max-width:46% }
  #rings .rPads button { width:88px; height:88px }
}`

const praise = ['', 'Through!', 'Two in one go!', 'Three in one go!', 'Four in one go!']
const outOfAir = 'Out of air. Heading up.'
const blunders = { short: ['Too short. Blub.', 'Just a burp.'], long: ['Too long. Bubble party!', 'That was a jacuzzi.'] }
type Trip = {
  gear: (id: number) => any
  bindSound: (playing: () => boolean) => any
  // The player chose another site, the address of this one, and the way out.
  moved: (id: number) => void
  link: () => string
  done: () => void
}
export async function playRings(host: HTMLElement, state, at: number, { gear, bindSound, moved, link, done }: Trip) {
  let kept = readRings(localStorage)
  // The best before this breath.
  let before = kept.best
  const bindings = new AbortController()
  const on = (element: EventTarget, event: string, handler) => element.addEventListener(event, handler, { signal: bindings.signal })
  const tool = (id: string, name: string, glyph: string) => `<button type="button" class="icon" id="${id}" title="${name}" aria-label="${name}">${icon(glyph)}</button>`
  const zone = (hold: number) => (hold / holds.burst).toFixed(3) + 'turn'
  host.insertAdjacentHTML('beforeend', `<style>${style}</style><div class="rView"></div><div class="shade" style="opacity:.45"></div>
    <div class="rVeil"></div>
    <div id="hud"><div id="rings">
      <div class="diveHead">
        <label><span>Bubble rings</span><select id="rSite" aria-label="Dive site">${sites.filter(ringRoom).map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select></label>
        <div class="tools">${tool('rView', 'Change camera (C)', 'camera')}${tool('rShare', 'Copy link', 'link')}${tool('playSound', 'Sound', 'sound')}${tool('rExit', 'Leave (Esc)', 'close')}</div>
      </div>
      <div class="rScore"><output id="rCount" aria-label="Rings on this breath">0</output><small id="rBest"></small>
        <div class="rAir" role="meter" aria-label="Air" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
      <div id="rSay" role="status"></div>
      <div class="rPads">
        <button type="button" id="rBlow" aria-keyshortcuts="B" style="--from:${zone(holds.short)};--to:${zone(holds.long)}">Blow<kbd>B</kbd></button>
        <button type="button" id="rKick" class="primary" aria-keyshortcuts="Space">Kick<kbd>Space</kbd></button>
      </div>
      <div class="rRest" hidden><strong></strong><p></p><button type="button" id="rAgain" class="primary">Dive again</button></div>
    </div></div>
    <div class="loading">Bubble rings</div>`)
  const find = <E extends HTMLElement = HTMLElement>(sel: string) => host.querySelector<E>(sel)
  const view = find('.rView'), board = find('#rings'), say = find('#rSay'), count = find('#rCount'), bar = find('.rAir i'), meter = find('.rAir'),
    blowing = find('#rBlow'), kicking = find('#rKick'), pads = find('.rPads'), rest = find('.rRest'), veil = find('.rVeil'), cover = find('.loading'), place = find<HTMLSelectElement>('#rSite')
  const kick = new SwimInput(), puff = new SwimInput()
  const touch = matchMedia('(pointer:coarse), (max-width:700px)').matches
  let scene: RingScene = null, frame = 0, prev = 0, closed = false, paused = false, camera = 0, slide = 0, until = 0, clock = 0, hint = '', shown = -1, session = 0
  let drag: { id: number, start: number, dx: number, scale: number, x: number, z: number } | null = null
  const output = bindSound(() => !paused && !closed)
  const sound = { phase: 'swim', protocol: 0, e: { style: 'bi' }, energy: 100, bpm: 52 } as any

  const speak = (text: string, seconds = 1.7, good = false) => {
    say.textContent = text
    say.classList.toggle('good', good)
    until = clock + seconds
    hint = ''
  }
  // Each hint comes once, stays until it has been followed, and never again.
  function teach(id: string, text: string) {
    if (hint === id || clock < until || kept.told.includes(id)) return
    say.textContent = text
    say.classList.remove('good')
    hint = id
  }
  function learned(id: string) {
    if (hint === id) hint = say.textContent = ''
    if (kept.told.includes(id)) return
    kept.told.push(id)
    writeRings(localStorage, kept)
  }
  // Everything is made in code. A ring is a soft gulp, a burst a gargle, and
  // each ring passed on a breath rings one step higher.
  function play(event: RingEvent, total: number) {
    const m = output.mixer
    if (!m?.active || m.c.state !== 'running') return
    const notes = [392, 440, 523, 587, 659, 784, 880, 1047], step = Math.min(7, total - 1)
    const bell = (hz: number, delay: number, loud = .06) => {
      m.tone(hz, hz, 1.5, loud, delay, 'music')
      m.tone(hz * 2.01, hz * 2.01, .8, loud * .3, delay, 'music')
    }
    if (event.type === 'ring') { m.tone(130, 390, .24, .13); m.wash(.12, 900, 240, .5) }
    if (event.type === 'burst') { m.wash(.26, 1900, 260, .8); for (let i = 0; i < 16; i++) m.tone(140 + 420 * Math.random(), 420 + 700 * Math.random(), .11, .05, i * .045 * (1 + Math.random())) }
    if (['touch', 'tangle', 'fade'].includes(event.type)) for (let i = 0; i < 9; i++) m.tone(500 + 500 * Math.random(), 1000 + 900 * Math.random(), .07, .026, i * .026)
    if (event.type === 'pass') { bell(notes[step], 0); if (event.chain > 1) bell(notes[step] * 1.5, .13) }
    if (event.type === 'thread') [659, 784, 988, 1319].forEach((hz, i) => bell(hz, i * .09, .045))
    if (event.type === 'surface') m.cue('surface')
  }
  function happened(event: RingEvent) {
    const s = scene.swim
    play(event, s.count)
    if (event.type === 'ring') {
      learned('blow')
      speak(event.ring.quality > .93 ? 'Perfect ring' : 'Clean ring', 1.1)
    }
    if (event.type === 'burst') speak(blunders[event.why][s.t % 2 | 0])
    if (event.type === 'touch') speak('Touched. A necklace!')
    if (event.type === 'tangle') speak('Two rings, one necklace')
    if (event.type === 'thread') speak('Ring through ring!', 2.4, true)
    if (event.type === 'empty') {
      // The diver swims up alone from here.
      stopInput()
      speak(outOfAir)
    }
    if (event.type === 'pass') {
      // Now, because the player can leave or change the site on any breath.
      if (s.count > kept.best) writeRings(localStorage, kept = { ...kept, best: s.count })
      learned('kick')
      learned('steer')
      speak(praise[min(event.chain, 4)], 2, true)
      count.classList.remove('up')
      void count.offsetWidth
      count.classList.add('up')
    }
    if (event.type === 'surface') {
      const record = s.count > before
      rest.querySelector('strong').textContent = s.count + (s.count === 1 ? ' ring' : ' rings') + ' on one breath'
      rest.querySelector('p').textContent = record ? 'Your best yet!' : kept.best ? 'Your best is ' + kept.best : 'The next one is yours'
      say.textContent = hint = ''
      stopInput()
      pads.hidden = true
      rest.hidden = false
      find('#rAgain').focus({ preventScroll: true })
    }
  }
  function board3() {
    const s = scene.swim
    if (shown !== s.count) count.textContent = String(shown = s.count)
    const best = kept.best ? 'Best ' + kept.best : 'Air'
    if (find('#rBest').textContent !== best) find('#rBest').textContent = best
    bar.style.transform = `scaleX(${(s.air / 100).toFixed(3)})`
    const left = String(Math.round(s.air))
    if (meter.getAttribute('aria-valuenow') !== left) meter.setAttribute('aria-valuenow', left)
    board.classList.toggle('low', s.lowAir)
    blowing.style.setProperty('--hold', zone(min(holds.burst, s.hold ?? 0)))
    blowing.classList.toggle('sweet', s.hold >= holds.short && s.hold <= holds.long)
    kicking.classList.toggle('pressed', kick.forward)
    const out = s.phase === 'rising'
    if (board.classList.contains('out') !== out) {
      board.classList.toggle('out', out)
      for (const pad of [blowing, kicking]) pad.setAttribute('aria-disabled', String(out))
    }
    if (clock > until && !hint) {
      // Praise for a last ring may come between. Then say it again.
      const idle = out ? outOfAir : ''
      if (say.textContent !== idle) say.textContent = idle
      if (out) say.classList.remove('good')
    }
    if (s.phase !== 'under') return
    const ring = s.next
    if (!ring && !s.rings.length && s.y - s.home < .5) teach('blow', 'Hold Blow. Release in gold.')
    else if (ring && !ring.passed && s.y - s.home < .4) {
      if (ring.age < 2.4) teach('wait', 'Wait. Let it widen.')
      else { learned('wait'); teach('kick', 'Hold Kick. Rise through it.') }
    } else if (ring && kick.forward) { if (hint === 'kick') learned('kick'); teach('steer', touch ? 'Slide to steer.' : 'Arrow keys to steer.') }
    else if (s.count === 1 && s.y - s.home > 1.5 && kick.forward) teach('sink', 'Let go. Sink back.')
    else if (s.count && !kick.forward) learned('sink')
    if (s.count >= 2 && s.y - s.home < .3 && !s.rings.length) teach('art', 'Big ring, then small one.')
    if (hint === 'art' && s.rings.length > 1) learned('art')
  }
  function tick(now: number) {
    if (paused || closed || !scene) return
    const dt = prev ? clamp((now - prev) / 1000, 0, .07) : 0, s = scene.swim
    prev = now
    clock += dt
    const steer = clamp(slide + (drag ? s.followDrag(drag) : 0) - kick.turn, -1, 1)
    const events = s.step(dt, { kick: kick.forward, blow: puff.pointer !== null || puff.keys.has('KeyB'), steer })
    if (events.length) {
      scene.show(events)
      events.forEach(happened)
    }
    output.mixer?.update(Object.assign(sound, { t: s.t, depth: -s.y, drive: s.power, cycle: s.cycle, site: scene.dive.site, phase: s.phase === 'breathing' ? 'done' : 'swim' }), 0)
    board3()
    scene.render(dt)
    frame = requestAnimationFrame(tick)
  }
  function stopInput() {
    kick.reset()
    puff.reset()
    slide = 0
    drag = null
  }
  function pause(value: boolean) {
    if (paused === value || closed) return
    paused = value
    output.sync()
    stopInput()
    cancelAnimationFrame(frame)
    scene?.budget.suspend()
    prev = 0
    if (!paused) frame = requestAnimationFrame(tick)
  }
  function stop() {
    if (closed) return true
    closed = true
    bindings.abort()
    cancelAnimationFrame(frame)
    scene?.dispose()
    scene = null
    host.replaceChildren()
    done()
    return true
  }
  // Open one site in place of another. The controls and the best stay.
  async function open(id: number) {
    const own = ++session, wanted = () => !closed && own === session
    cancelAnimationFrame(frame)
    stopInput()
    cover.hidden = false
    cover.textContent = sites[id].name + ' · Bubble rings'
    place.value = String(id)
    scene?.dispose()
    scene = null
    await new Promise(resume => setTimeout(resume, 40))
    if (!wanted()) return
    const next = new RingScene(view, state, sites[id], gear(id))
    next.angle = camera
    canvasInput(next.renderer.domElement)
    try {
      if (!await next.prepare(wanted)) return next.dispose()
    } catch (error) {
      next.dispose()
      throw error
    }
    scene = next
    before = kept.best
    shown = -1
    rest.hidden = true
    pads.hidden = false
    prev = 0
    cover.hidden = true
    if (!paused) frame = requestAnimationFrame(tick)
  }
  function again() {
    const s = scene?.swim
    if (s?.phase !== 'breathing' || veil.classList.contains('on')) return
    veil.classList.add('on')
    setTimeout(() => {
      if (closed || scene?.swim !== s) return veil.classList.remove('on')
      s.again()
      before = kept.best
      scene.clearWater()
      rest.hidden = true
      pads.hidden = false
      veil.classList.remove('on')
    }, 270)
  }
  function changeView() {
    if (!scene) return
    drag = null
    camera = (camera + 1) % 3
    scene.angle = camera
    scene.settled = false
    speak(views[camera], 1.1)
  }
  async function shareLink() {
    const url = link()
    find('.manualLink')?.remove()
    try {
      await navigator.clipboard.writeText(url)
      if (!closed) speak('Link copied')
    } catch {
      if (closed) return
      board.insertAdjacentHTML('beforeend', '<input class="manualLink" readonly aria-label="Select and copy this link">')
      const field = find<HTMLInputElement>('.manualLink')
      field.value = url
      field.focus()
      field.select()
      on(field, 'blur', () => field.remove())
    }
  }
  // Drag the swimmer across the water. Sliding on Kick or pressing an
  // arrow remains continuous steering, even while a second finger blows.
  function canvasInput(canvas: HTMLCanvasElement) {
    canvas.onpointerdown = e => {
      if (drag || e.button !== 0 || !enabled()) return
      canvas.setPointerCapture(e.pointerId)
      const { swim, camera } = scene
      const depth = scene.angle === 1 ? 2 : camera.position.distanceTo(scene.player.root.position)
      const span = 2 * depth * Math.tan(camera.fov * PI / 360)
      const scale = span / max(1, canvas.clientHeight) * (scene.angle === 1 ? 1 : 1.75)
      drag = { id: e.pointerId, start: e.clientX, dx: 0, scale, x: swim.x, z: swim.z }
    }
    canvas.onpointermove = e => {
      if (drag?.id !== e.pointerId) return
      const delta = e.clientX - drag.start
      drag.dx = Math.sign(delta) * max(0, Math.abs(delta) - 3) * drag.scale
    }
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture =
      e => { if (drag?.id === e.pointerId) drag = null }
  }
  const enabled = () => !paused && !!scene && scene.swim.phase === 'under'
  kick.bind(kicking, { enabled, press() {}, release: () => { slide = 0 }, steer(dx) { slide = Math.abs(dx) < 9 ? 0 : clamp((dx - 9 * Math.sign(dx)) / 42, -1, 1) } })
  puff.bind(blowing, { enabled, press() {} })
  for (const [id, run] of Object.entries({ rView: changeView, rShare: shareLink, rExit: stop, rAgain: again })) on(find('#' + id), 'click', run)
  const fail = (error: Error) => { console.error(error); stop(); throw error }
  on(place, 'change', () => {
    const id = Number(place.value)
    moved(id)
    place.blur()
    open(id).catch(fail)
  })
  on(document, 'keydown', (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
    const k = e.code
    if (k === 'Escape') return void (e.repeat || stop())
    if (paused || !scene || e.target === place) return
    if (k === 'KeyC' && !e.repeat) changeView()
    if (!['Space', 'KeyB', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(k)) return
    if (k === 'Space' && (e.target as Element).matches?.('button:focus-visible') && e.target !== kicking && e.target !== find('#rAgain')) return
    e.preventDefault()
    if (scene.swim.phase === 'breathing') return void (e.repeat || (k !== 'Space' && k !== 'KeyB') || again())
    if (scene.swim.phase === 'under' && !e.repeat) (k === 'KeyB' ? puff : kick).keys.add(k)
  })
  on(document, 'keyup', (e: KeyboardEvent) => { kick.keys.delete(e.code); puff.keys.delete(e.code) })
  try {
    await open(at)
  } catch (error) {
    // The page behind this says so and offers another try.
    closed = true
    bindings.abort()
    throw error
  }
  watchPlay({ signal: bindings.signal, active: () => !paused && !closed, pause, releaseKeys: () => { kick.keys.clear(); puff.keys.clear() } })
  return Object.assign(stop, { get scene() { return scene } })
}
