import * as T from 'three'
import type { Dive } from './engine.ts'
import { common, V } from './ocean.ts'
import { pacificSwell } from './horizon.ts'
import { bone, clamp, ease, joints, Skeleton } from './team-motion.ts'
import { dress, figureMaterial, floats, freediver, poseTexture, rowLength, scubaDiver, tackle, type Look } from './team-figure.ts'
import { actor, berth, breaths, breathStart, chance, Course, crewMember, cycle, exhales, lineTeam, looks, pairPlace, present, scubaBuddy,
  coastal, photographer, sinceTop, teamSites, tour, withinReach, type Berth, type Company, type Cycle, type LineTeam } from './team-plan.ts'
import { seabed } from './night-plan.ts'

const { max, min, ceil, tan, PI, hypot, sin, cos, exp } = Math
const ramp = (a: number, b: number, x: number) => ease((x - a) / (b - a))

const bubbleVertex = `
attribute vec4 grain, outset, inset;
uniform float t, pixels;
varying vec3 P;
varying float across, foam, fades, flat_;
void main(){
  // Released along the few metres the diver covers in one long exhale,
  // in three or four puffs from the two ports beside the chin.
  float puff=grain.x+.030*sin(21.*grain.x+3.*outset.x);
  float age=outset.w-puff*${exhales.toFixed(1)};
  vec3 from=mix(outset.xyz,inset.xyz,puff);
  float seed=fract(grain.w+.37*float(gl_InstanceID)), swell=inset.w;
  // Mostly fine, with a few that gather into broad caps.
  float r=.0024+.0085*grain.y+.0215*pow(grain.y,6.);
  float rise=mix(.25,.46,smoothstep(.004,.026,r))*(.92+.16*seed);
  float climb=rise*(age+.32*(1.-exp(-2.2*age)));
  float top=swell-from.y, over=max(0.,climb-top)/rise;
  float y=from.y+min(climb,top);
  // Each bubble grows as the pressure eases, by the cube root of volume.
  r*=pow((10.3-from.y)/(10.3-min(0.,y)),.3334);
  // The swarm widens as it climbs and turns slowly on itself.
  float up=max(0.,age), a=6.2832*(grain.z+.37*seed)+.35*up;
  float spread=.030+.090*pow(up,.82)*(.25+.75*seed);
  float spin=age*(5.2-70.*r)+6.28*seed;
  P=vec3(from.x+cos(a)*spread+(.012+.5*r)*sin(spin)+.07*sin(.5*t+.6*y),y,
         from.z+sin(a)*spread+(.012+.5*r)*cos(1.13*spin)+.07*cos(.43*t+.5*y));
  foam=step(.0001,over);
  // At the top they spread out as froth for a moment and burst. It lies
  // on whichever side of the surface the lens is.
  P.y+=foam*(cameraPosition.y>0.?.018:-.010);
  P.xz+=foam*normalize(vec2(cos(a),sin(a)))*.16*min(over,1.2)*seed;
  float last=.35+1.5*seed*seed;
  flat_=mix(1.,clamp(abs(normalize(P-cameraPosition).y)*1.15,.16,1.),foam);
  fades=smoothstep(0.,.10,age)*(1.-smoothstep(.55*last,last,over));
  vec4 q=viewMatrix*vec4(P,1.);
  float range=max(.05,-q.z);
  fades*=smoothstep(.45,1.1,range);
  float size=2.*r*(1.+1.4*foam)*pixels/range;
  // Below about a pixel, keep the dot and thin it instead.
  fades*=min(1.,.15+size*size*.7);
  across=max(size,1.4);
  gl_PointSize=min(64.,across);
  gl_Position=age<0.||fades<.01||(foam<.5&&cameraPosition.y>.02&&P.y>-.35)?vec4(2.,2.,2.,1.):projectionMatrix*q;
}`
const bubbleFragment = `
${common}
varying vec3 P;
varying float across, foam, fades, flat_;
void main(){
  vec2 q=gl_PointCoord*2.-1.; q.y=-q.y/flat_;
  // The larger ones flatten into caps with a ragged skirt.
  float cap=smoothstep(4.,11.,across)*(1.-foam);
  q.y=mix(q.y,q.y*1.55+.22*q.x*q.x-.10,cap);
  float r=length(q), aa=min(.6,2.6/across);
  float inside=1.-smoothstep(1.-aa,1.,r);
  if(inside<.01)discard;
  // Total reflection turns the edge and the crown to silver. The middle
  // is a small window on the water behind. Too small to resolve, the
  // whole bubble is one bright grain.
  float fine=1.-smoothstep(2.2,6.5,across);
  float rim=mix(smoothstep(.42,.92,r),.72,fine), crown=mix(smoothstep(-.3,.85,q.y),.66,fine);
  float light=exp(.026*min(0.,P.y))*(1.-.95*dusk)*(1.-.45*fade);
  vec3 silver=mix(tint*.9+vec3(.06,.14,.17),vec3(.84,1.,1.),.30+.62*crown);
  float glint=smoothstep(.30,.04,length(q-vec2(-.30,.42)))*(1.-fine);
  vec3 c=silver*(.46+.54*rim+.20*fine)+glint*.55;
  float alpha=mix(.16+.66*rim+.25*crown*rim+glint*.5,.86,fine);
  c*=light;
  if(foam>.5&&cameraPosition.y>0.){
    // From the air the sea is laid over anything without a depth of its
    // own, so this froth is solid, with gaps that open as it bursts.
    float gaps=noise(q*(1.2+.16*across)+P.xz*7.);
    if(r>.66+.34*noise(q*2.6-P.xz*5.)||gaps>fades*(.44+.30*r)+.08)discard;
    gl_FragColor=vec4(mix(tint*.6,vec3(.80,.89,.92),.55+.45*r)*(1.-.7*dusk),1.);
    return;
  }
  if(foam>.5){
    // A thin ring of light round each one, and its bright spot.
    float edge=smoothstep(.45,.86,r)*(1.-smoothstep(.90,1.,r));
    c=mix(tint*.9+vec3(.10,.18,.20),vec3(.88,.97,1.),.35+.65*edge)*(1.-.75*dusk);
    alpha=mix(.10+.62*edge+glint*.8,.55,fine);
  }
  c+=lamp(P)*vec3(.5,.6,.62)*rim;
  #ifdef DIVE_LIGHTS
  c+=diveLight(P,normalize(cameraPosition-P))*vec3(.62,.7,.72)*(.25+.75*rim);
  #endif
  gl_FragColor=vec4(fogMix(c,P),clamp(alpha*inside*fades,0.,1.));
}`

// Fine bubbles in slow clouds, one for every exhale still on its way up.
export class Exhaust {
  readonly points: T.Points<T.InstancedBufferGeometry, T.ShaderMaterial>
  private outset: T.InstancedBufferAttribute
  private inset: T.InstancedBufferAttribute
  readonly room: number
  count = 0
  constructor(sea, low: boolean, fog: T.IUniform<number>) {
    this.room = low ? 14 : 22
    const each = low ? 40 : 110, g = new T.InstancedBufferGeometry(), grain = new Float32Array(each * 4)
    for (let i = 0; i < each; i++) {
      // Even coverage in time and size, whatever the count.
      grain[i * 4] = ((i + .5) / each) ** 1.25
      grain[i * 4 + 1] = (i * .6180339) % 1
      grain[i * 4 + 2] = (i * .7548777) % 1
      grain[i * 4 + 3] = (i * .5698403) % 1
    }
    g.setAttribute('grain', new T.BufferAttribute(grain, 4))
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(each * 3), 3))
    this.outset = new T.InstancedBufferAttribute(new Float32Array(this.room * 4), 4).setUsage(T.DynamicDrawUsage)
    this.inset = new T.InstancedBufferAttribute(new Float32Array(this.room * 4), 4).setUsage(T.DynamicDrawUsage)
    g.setAttribute('outset', this.outset); g.setAttribute('inset', this.inset)
    g.instanceCount = 0
    this.points = new T.Points(g, new T.ShaderMaterial({
      uniforms: { ...sea.u, fog, pixels: { value: 900 } }, vertexShader: bubbleVertex, fragmentShader: bubbleFragment,
      transparent: true, depthWrite: false,
    }))
    this.points.name = 'Exhaled bubbles'
    this.points.frustumCulled = false
    this.points.renderOrder = 6
  }
  clear() { this.count = 0 }
  add(a: T.Vector3, b: T.Vector3, age: number, swell: number) {
    if (this.count >= this.room) return
    this.outset.setXYZW(this.count, a.x, a.y, a.z, age)
    this.inset.setXYZW(this.count++, b.x, b.y, b.z, swell)
  }
  flush(pixels: number, dry: boolean) {
    this.points.geometry.instanceCount = this.count
    this.points.material.depthWrite = dry
    this.points.visible = this.count > 0
    if (!this.count) return
    this.points.material.uniforms.pixels.value = pixels
    this.outset.needsUpdate = this.inset.needsUpdate = true
  }
}

// A few figures drawn together from one table of poses.
export class Troupe {
  readonly mesh: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  readonly table: T.DataTexture
  private rows: Float32Array
  constructor(sea, geometry: T.InstancedBufferGeometry, size: number, fog: T.IUniform<number>, name: string, mirrored: boolean) {
    this.table = poseTexture(size)
    this.rows = this.table.image.data as Float32Array
    const material = figureMaterial(sea, this.table)
    material.uniforms.fog = fog
    this.mesh = new T.Mesh(geometry, material)
    this.mesh.name = name
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    if (mirrored) this.mesh.layers.enable(1)
  }
  put(row: number, bones: Skeleton, look: Look, veil: number) {
    const start = row * rowLength * 4
    bones.write(this.rows, start)
    dress(this.rows, start, look, veil)
  }
  get data() { return this.rows }
  flush(count: number) {
    this.mesh.geometry.instanceCount = count
    this.mesh.visible = count > 0
    if (count) this.table.needsUpdate = true
  }
}

const seen = new T.Frustum(), m = new T.Matrix4(), ball = new T.Sphere(), box = new T.Box3(), a = V(), b = V(), lens = V(), sight = V()

export class DiveTeams {
  readonly company: Company
  readonly scuba?: { course: Course, stage: () => Course, looks: Look[], troupe: Troupe, bones: Skeleton[], cast: ReturnType<typeof actor>[], exhaust: Exhaust }
  readonly crew?: { team: LineTeam, plan: Cycle, looks: Look[], troupe: Troupe, bones: Skeleton[], cast: ReturnType<typeof actor>[] }
  readonly gear?: Troupe
  private fog = { value: 1 }
  private swell: (x: number, z: number) => number
  private now = 0
  private marker: boolean
  // How far a surface swimmer has pushed the marker aside.
  private nudge = { x: 0, z: 0 }
  private berth?: Berth
  // The first frame draws everyone unseen, so that no shader is left to
  // compile in the middle of a dive.
  private fresh = true
  // How far away anyone is drawn in the present water.
  reach = 0

  constructor(private world, company: Company, who: { scuba: boolean, line: boolean }, stage: (() => Course) | null, team: LineTeam | null) {
    const { sea, scene, low, dive } = world, site = dive.site.id, { visit } = company
    this.company = company
    this.swell = (x, z) => pacificSwell(dive.site, x, z, this.now)
    const troupe = (g: T.InstancedBufferGeometry, n: number, name: string, mirrored: boolean) => {
      const made = new Troupe(sea, g, n, this.fog, name, mirrored)
      scene.add(made.mesh)
      return made
    }
    const fitted = (list: Look[]) => list.map(look => {
      const bones = new Skeleton()
      bones.size = look.size ?? 1
      bones.fitted[bone.hair] = Number(!!look.ponytail); bones.fitted[bone.snorkel] = Number(!!look.snorkel); bones.fitted[bone.rig] = Number(!!look.camera)
      return bones
    })
    if (who.scuba && stage) {
      const wear = looks(site, visit, 'scuba', 2)
      this.scuba = { course: stage(), stage, looks: wear, troupe: troupe(scubaDiver(low), 2, 'Scuba buddies', false), bones: fitted(wear), cast: wear.map(actor),
        exhaust: new Exhaust(sea, low, this.fog) }
      scene.add(this.scuba.exhaust.points)
    }
    if (who.line && team) {
      // Fit a fourth swimmer into the same draw only at a daylight meet.
      const media = !low && site === 0 && (!!company.tour || !!dive.opts.mode && dive.opts.mode !== 'Training')
      const wear = looks(site, visit, 'free', team.crew + Number(media))
      if (media) wear[team.crew].camera = true
      this.berth = berth(team)
      this.crew = { team, plan: cycle(team), looks: wear, troupe: troupe(freediver(low, media), wear.length, 'Freediving team', true), bones: fitted(wear), cast: wear.map(actor) }
    }
    // Shore divers in San Diego tow a flag. Inside the Blue Hole and at
    // the dive park nobody needs one.
    this.marker = !!this.scuba && [30, 31, 70].includes(site)
    if (this.crew || this.marker) {
      this.gear = troupe(floats(low), 1, 'Dive floats', true)
      const abroad = !!team?.alpha
      const colours: Look = { suit: abroad ? 0xe9eeee : 0xf0c02a, accent: abroad ? 0x1d5f9f : 0xe8ebe6, skin: 0, hood: 0, glove: 0, vest: 0xd8372b,
        tank: 0, blade: 0, plastic: 0xe9eeec, hair: 0, bare: abroad }
      dress(this.gear.data, 0, colours, 1)
    }
  }

  // Team time carries on from the wait at the buoy. The moment of official
  // top is kept with the dive, for its replay.
  private clock(t: number) {
    const { dive } = this.world, top = sinceTop(dive), { company } = this
    if (dive.company !== company) return { c: t, since: top ?? -1 }
    if (top !== null && top >= 0 && dive.phase !== 'count') company.lead ??= Math.round((t - top) * 100) / 100
    return { c: top === null || company.lead == null ? t : company.lead + top, since: top ?? -1 }
  }

  update(t: number) {
    const { world, scuba, crew } = this, { camera, dive, sea, player } = world
    const { c, since } = this.clock(t), { fresh } = this, passed = clamp(t - this.now, 0, .25)
    this.now = t
    // A phone turned on its side before the dive shows another picture, so
    // they wait for the athlete at another place.
    if (scuba && world.w && this.company.wide !== world.w > world.h && this.company.lead == null && dive.phase === 'ready' && !dive.drift) {
      this.company.wide = world.w > world.h
      scuba.course = scuba.stage()
    }
    // Pale kit and rising air carry a little farther than sand and rock.
    this.fog.value = (sea.u.fog?.value ?? .2) * ((sea.visibility ?? dive.site.vis) < 15 ? .78 : .88)
    camera.updateMatrixWorld()
    seen.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    lens.copy(camera.position)
    const hidden = world.formStudy
    // The bright surface outlasts everything in front of it, and a diver under
    // it would vanish at a stroke any nearer than this. By this range the water
    // has taken both. In the air there is no such limit, only the size of a
    // figure on the horizon.
    const dry = lens.y > .02
    const far = dry ? 70 : 3.25 / max(.03, this.fog.value) + 1 + (sea.u.nearField?.value ?? 0)
    this.reach = far
    const veil = (p: T.Vector3, turn?: T.Quaternion) => {
      const away = p.distanceTo(lens)
      if (hidden || away > far) return 0
      // Someone at the surface has a reflection too. A diver far below has none.
      ball.center.copy(p); ball.radius = dry && p.y > -2 ? 3.2 : 1.9
      // From the air this is close to call. A scuba diver with pointed fins
      // fits into 1.25 m around the thighs.
      if (turn && dry && p.y <= -2) { ball.center.add(a.set(0, -.3, 0).applyQuaternion(turn)); ball.radius = 1.3 }
      if (!seen.intersectsSphere(ball)) return 0
      // Thin out beside the lens, and between the lens and the athlete.
      let open = ramp(1.05, 1.8, away)
      sight.copy(player.root.position).sub(lens)
      const span = sight.lengthSq(), along = a.copy(p).sub(lens).dot(sight) / max(.01, span)
      if (along > 0 && along < .94 && span > .25) {
        const off = a.copy(lens).addScaledVector(sight, along).distanceTo(p)
        open *= 1 - (1 - ramp(.8, 1.35, off)) * ramp(0, .12, along) * (1 - ramp(.80, .94, along))
      }
      // No stray specks at either end of the fade.
      return clamp(1.16 * open - .08)
    }
    scuba?.course.follow(dive.turnAt, dive.best)
    const age = since - (scuba?.course.tour.from ?? 0)
    if (scuba) {
      const { course, cast, bones, troupe, exhaust } = scuba, guest = dive.drift || (since > .8 && !dive.finished) ? player.root.position : null
      let rows = 0
      cast.forEach((one, who) => {
        scubaBuddy(course, who, age, c, guest, !!scuba.looks[who].camera, one)
        const open = veil(one.root, one.turn)
        bones[who].pose(one.root, one.turn, one.pose)
        if (open > .015 || fresh) troupe.put(rows++, bones[who], scuba.looks[who], open)
      })
      troupe.flush(rows)
      // Bubbles outlast the moment their diver leaves the picture.
      exhaust.clear()
      if (!hidden) for (let who = 0; who < 2; who++) {
        const k = breaths(c, who), depth = -cast[who].root.y
        const shown = min(ceil(exhaust.room / 2), ceil((depth / .27 + 2) / 5.4) + 1)
        for (let i = 0; i < shown; i++) {
          const since_ = c - breathStart(k - i, who)
          this.mouth(course, who, age - since_, c - since_, a)
          this.mouth(course, who, age - since_ + exhales, c - since_ + exhales, b)
          sight.copy(a).lerp(b, .5)
          sight.y = min(-.2, sight.y + .32 * since_)
          // Slow and quick bubbles draw apart as they rise.
          ball.center.copy(sight); ball.radius = 1.2 + .14 * since_
          if (sight.distanceTo(lens) > far + 2 || !seen.intersectsSphere(ball)) continue
          exhaust.add(a, b, since_, this.swell(sight.x, sight.z))
        }
      }
      if (fresh) exhaust.add(a, b, -1, 0)
      // Pixels covered by a metre at one metre from the lens.
      const { drawing } = this
      exhaust.flush(drawing / (2 * tan(camera.fov * PI / 360)) * camera.zoom, dry)
    }
    if (crew) {
      // Another day finds them at another point in their round.
      const { team, plan, cast, bones, troupe } = crew, round = c + plan.whole * 2 * (this.company.visit ? chance(this.company.visit, 7) : 0)
      let rows = 0
      cast.forEach((one, who) => {
        if (crew.looks[who].camera) photographer(team, c, dive.depth, this.swell, one)
        else crewMember(team, plan, who, round, this.swell, one)
        const open = veil(one.root)
        if (open <= .015 && !fresh) return
        bones[who].pose(one.root, one.turn, one.pose)
        troupe.put(rows++, bones[who], crew.looks[who], open)
      })
      troupe.flush(rows)
    }
    if (this.gear) this.rig(this.gear, c, passed, dry, far, hidden)
    if (dive.drift) dive.drift.neighbours = this.berth
    this.fresh = false
  }

  private get drawing() {
    const { renderer, h } = this.world
    return renderer?.domElement?.height || h || 720
  }
  // The mouthpiece, ahead of the hips and a little below them.
  private mouth(course: Course, who: number, age: number, c: number, out: T.Vector3) {
    pairPlace(course, who, age, c, out)
    course.at(course.travelled(age) + .8, sight)
    const dx = sight.x - out.x, dz = sight.z - out.z, r = hypot(dx, dz) || 1
    out.x += dx / r * .66; out.z += dz / r * .66; out.y += .02
  }
  // Floats ride the same swell as the athlete's. The marker trails behind
  // its divers, and the line hangs in a shallow curve.
  private rig(gear: Troupe, c: number, passed: number, dry: boolean, far: number, hidden: boolean) {
    const out = gear.data, { crew, scuba } = this
    const set = (i: number, x: number, y: number, z: number, yaw: number, lean: number, roll: number, size: number) => {
      turn.setFromEuler(euler.set(lean, yaw, roll, 'YXZ'))
      const k = i * 8
      out[k] = turn.x; out[k + 1] = turn.y; out[k + 2] = turn.z; out[k + 3] = turn.w
      out[k + 4] = x; out[k + 5] = y; out[k + 6] = z; out[k + 7] = size
    }
    const slope = (x: number, z: number): [number, number, number] => {
      const h = this.swell(x, z)
      return [h, this.swell(x, z + .4) - this.swell(x, z - .4), this.swell(x - .4, z) - this.swell(x + .4, z)]
    }
    let near = false, open = 1
    if (crew) {
      const { x, z, rope, facing } = crew.team, [h, lean, roll] = slope(x, z)
      set(tackle.ring, x, h + .015 * sin(1.9 * c), z, facing + .10 * sin(.21 * c), lean * 1.1 + .02 * sin(1.3 * c), roll * 1.1 + .02 * sin(1.7 * c), 1)
      set(tackle.weight, x + .05 * sin(.24 * c), -rope + .3 * h, z + .05 * sin(.19 * c + 1), 0, 0, 0, 1)
      a.set(x, h, z)
      open = ramp(.7, 1.4, a.distanceTo(lens))
      box.min.set(x - .6, -rope - .4, z - .6); box.max.set(x + .6, 1.4, z + .6)
      near = box.distanceToPoint(lens) < (dry ? 90 : far) && seen.intersectsBox(box)
    } else { set(tackle.ring, 0, 0, 0, 0, 0, 0, 0); set(tackle.weight, 0, 0, 0, 0, 0, 0, 0) }
    if (this.marker && scuba) {
      const hand = scuba.bones[0].at[bone.hand]
      // It lags a few metres behind, and as far out from the competition
      // buoy as the slack in the line lets it.
      const age = sinceTop(this.world.dive), { course } = scuba
      course.at(course.travelled((age ?? -1) - course.tour.from) - 2.6, b)
      const away = hypot(b.x, b.z) || 1, off = hypot(away, 5.6) / away
      let x = b.x * off + .4 * sin(.11 * c), z = b.z * off + .4 * sin(.09 * c + 1)
      const { nudge } = this, { drift } = this.world.dive
      nudge.x *= exp(-passed / 4); nudge.z *= exp(-passed / 4)
      if (drift) {
        // A light float slides off the shoulder of anyone who swims into
        // it, and finds its way back.
        const ux = sin(drift.heading), uz = cos(drift.heading), dx = x + nudge.x - drift.x, dz = z + nudge.z - drift.z
        const along = clamp(dx * ux + dz * uz, -1.9, .95), px = dx - ux * along, pz = dz - uz * along, gap = hypot(px, pz) || 1
        const push = max(0, .62 - gap) / gap
        nudge.x += px * push; nudge.z += pz * push
      }
      x += nudge.x; z += nudge.z
      const [h, lean, roll] = slope(x, z)
      open = min(open, ramp(.45, 1.1, a.set(x, h, z).distanceTo(lens)))
      set(tackle.marker, x, h + .02, z, .7 + .25 * sin(.17 * c), lean * 1.4 + .05 * sin(1.6 * c), roll * 1.4 + .05 * sin(1.4 * c + 1), 1)
      for (let i = 0; i < tackle.points; i++) {
        const k = i / (tackle.points - 1), sag = k * (1 - k)
        set(tackle.line + i, x + (hand.x - x) * k + .5 * sag * sin(.2 * c), h - .06 + (hand.y - h + .06) * k ** .86, z + (hand.z - z) * k + .5 * sag * sin(.17 * c + 2), 0, 0, 0, 1)
      }
      box.makeEmpty().expandByPoint(hand).expandByPoint(a.set(x, 1.2, z)).expandByScalar(.5)
      near ||= box.distanceToPoint(lens) < (dry ? 90 : far) && seen.intersectsBox(box)
    } else for (let i = tackle.marker; i < tackle.line + tackle.points; i++) set(i, 0, 0, 0, 0, 0, 0, 0)
    // No float fills the lens of a camera following a swimmer.
    out[joints.length * 8 + 3] = this.fresh && !near ? 0 : open
    gear.flush((near && !hidden) || this.fresh ? 1 : 0)
  }

  // For the preview camera and the tests: everyone's place just now.
  focus(i: number) {
    const all = [...(this.scuba?.cast ?? []), ...(this.crew?.cast ?? [])], one = all[i]
    a.set(0, 1, 0).applyQuaternion(one.turn)
    return { position: one.root, heading: Math.atan2(a.x, a.z) }
  }
}
const turn = new T.Quaternion(), euler = new T.Euler()

// The only door from the scene. Nothing is built on a quiet day.
export function diveTeams(world, previous?: DiveTeams): DiveTeams | undefined {
  const dive = world.dive as Dive, site = dive.site.id
  // At Dean's the neighbouring float is for warm-ups. No scuba pair
  // on this course. Leave the first training visit and nights quiet.
  if (site === 0 && !dive.pool && world.waterDay && dive.company && world.sea.u.dusk.value < .3) {
    const { visit, tour } = dive.company
    const meet = dive.opts.mode && dive.opts.mode !== 'Training'
    const team = lineTeam(site, () => 60)
    if (team && (meet || tour || [2,4,5].includes(visit % 7)))
      return new DiveTeams(world, dive.company, { scuba: false, line: true }, null, team)
  }
  if (dive.pool || !teamSites.includes(site)) return
  // The people already there stay for the next dive from the same buoy.
  // Older logs know nothing of them, so nobody's first meeting falls on
  // a quiet day.
  const earlier = previous?.company
  const company: Company = dive.company ??= { visit: earlier?.visit ?? (world.state.logs?.filter(log => log.site === site && log.company).length || 0) }
  company.wide ??= !world.host || world.host.clientWidth > world.host.clientHeight
  const who = present(site, company.visit, world.sea.u.dusk?.value ?? 0, company.tour)
  const floor = world.shoreFloor ?? (() => 95), bed = who.scuba && coastal(site) ? world.seabed ??= seabed(world) : floor
  // Over the canyon the bottom is out of their reach.
  if (coastal(site) && !withinReach(floor)) who.scuba = false
  if (!who.scuba && !who.line) return
  const team = who.line ? lineTeam(site, floor) : null
  if (!who.scuba && !team) return
  const stage = () => new Course(tour(site, dive.code, dive.target, company.visit, bed, company.wide)!)
  return new DiveTeams(world, company, who, who.scuba ? stage : null, team)
}
