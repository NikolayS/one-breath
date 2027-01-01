// Bubble rings. A game beside the dives, with no card, fatigue or logbook.
// Everything here is plain numbers: the hold, the rings and the swimmer who
// rises through them. The picture is in ring-scene.ts.
import { clamp, mix, smooth } from './engine.ts'

const { abs, exp, hypot, sqrt, sin, cos } = Math

// The mode opens over the sand at La Jolla Shores.
export const ringSite = 31
// Room to blow a ring, let it widen and rise through it, under an open sky.
export const ringRoom = (site) => !!site && !site.pool && !site.indoor && site.water !== 'cenote' && site.limit >= 10

// Seconds on Blow. Between short and long the air leaves as one clean ring.
export const holds = { short: .45, long: 1.35, burst: 1.7 }
export function blow(hold: number) {
  const size = clamp((hold - holds.short) / (holds.long - holds.short))
  const clean = hold >= holds.short - 1e-6 && hold <= holds.long + 1e-6
  return {
    clean, size,
    quality: clean ? 1 - .6 * (2 * size - 1) ** 2 : 0,
    // From the middle of the tube of air to the middle of the ring, in metres.
    radius: mix(.15, .255, size),
    air: clean ? mix(4, 7, size) : 3,
    why: clean ? '' : hold < holds.short ? 'short' : 'long',
  }
}

// A vortex ring draws in still water as it goes, so it widens and slows down.
// A small one starts faster than a large one.
const widen = .62
export class Ring {
  age = 0
  whole = true
  passed = false
  // The diver has to rise into it from below. It starts at the lips.
  clear = false
  inside = false
  threaded = false
  constructor(public id: number, public x: number, public y: number, public z: number,
    public size: number, public quality: number, public vx: number, public vz: number) {}
  get radius() { return this.size * sqrt(1 + widen * this.age) }
  // The same air has to reach round a longer circle.
  get core() { return .0125 * sqrt(this.size / .2) * sqrt(this.size / this.radius) }
  get speed() { return .5 * (.2 / this.size) * (1 + widen * this.age) ** -.25 }
  // It leaves the lips uneven, settles, and trembles again before it breaks.
  get wobble() {
    return .012 + (.05 + .17 * (1 - this.quality)) * exp(-this.age / 1.5) + .1 * smooth((this.y + 2.6) / 1.4)
  }
  step(dt: number) {
    this.age += dt
    this.y += this.speed * dt
    this.x += this.vx * dt
    this.z += this.vz * dt
  }
}
const ceiling = -1.15

// Half the width of the diver at a height above the hips. Overhead the arms
// make the narrow shape that fits a ring, held out they do not.
const outline = [[-1.7, .1], [-1.1, .15], [-.75, .13], [-.1, .17], [.3, .19], [.48, .225], [.62, .2], [.95, .15], [1.1, .08], [1.36, .05]]
export function bodyRadius(height: number, raise: number) {
  let i = 0
  while (i < outline.length - 2 && height > outline[i + 1][0]) i++
  const [[a, from], [b, to]] = [outline[i], outline[i + 1]]
  const slim = mix(from, to, clamp((height - a) / (b - a)))
  return height > .2 && height < .7 ? mix(.82, slim, smooth(raise / .8)) : slim
}

export type RingEvent = { type: 'ring' | 'burst' | 'pass' | 'touch' | 'thread' | 'tangle' | 'fade' | 'empty' | 'surface', ring?: Ring, other?: Ring, chain?: number, why?: string }

// The mouth is in the air here.
const afloat = -.64
export const scullSpeed = .54
const sideDrag = 4.8
export class RingSwim {
  t = 0
  x = 0
  y: number
  z = 0
  vx = 0
  vy = 0
  vz = 0
  // Depth of the hips while the diver floats beside the plate.
  home: number
  phase: 'under' | 'rising' | 'breathing' = 'under'
  air = 100
  count = 0
  // Rings passed since the last rest.
  chain = 0
  threads = 0
  rings: Ring[] = []
  // Seconds on Blow, or null.
  hold: number | null = null
  // Since the last air left the lips.
  blown = 99
  raise = 0
  power = 0
  cycle = 0
  // Keep the stroke in world space across camera changes. The shoulders
  // initiate the correction before the fins and pelvis follow.
  bankX = 0
  bankZ = 0
  scull = 0
  // How fast the world goes. It slows down while a ring slides over the body.
  pace = 1
  slow = true
  // Where the ring is then, in metres over the hips: around the body, or in
  // first person where the eyes still see it.
  from = 1.02
  to = .12
  // The screen's right, in the water. The camera sets it.
  right = { x: 1, z: 0 }
  private ready = true
  private made = 0
  private seed: number
  private current: number

  constructor(depth: number, seed = 1) {
    this.home = this.y = -depth
    this.seed = seed
    this.current = this.random() * 6.283
  }
  get lowAir() { return this.phase === 'under' && this.air < 20 }
  followDrag(drag: { x: number, z: number, dx: number }) {
    const { right } = this
    const travel = (this.x - drag.x) * right.x + (this.z - drag.z) * right.z
    const speed = this.vx * right.x + this.vz * right.z
    // Stop sculling when the remaining glide will carry us to the finger.
    return clamp((drag.dx - travel - speed / sideDrag) / .18, -1, 1)
  }
  // The ring the diver is after: the lowest one that has the chest to pass.
  get next() {
    let best: Ring = null
    for (const ring of this.rings) if (ring.whole && !ring.passed && ring.y - this.y > -.2 && (!best || ring.y < best.y)) best = ring
    return best
  }
  again() {
    Object.assign(this, { phase: 'under', air: 100, count: 0, chain: 0, threads: 0, rings: [], hold: null, blown: 99, ready: false,
      x: 0, z: 0, y: this.home + 1.6, vx: 0, vy: -.7, vz: 0, raise: 0, power: 0, pace: 1, made: 0,
      bankX: 0, bankZ: 0, scull: 0 })
    this.current = this.random() * 6.283
  }
  private random() {
    this.seed = (this.seed * 16807) % 2147483647
    return this.seed / 2147483647
  }
  private puff(events: RingEvent[]) {
    const b = blow(this.hold)
    this.hold = null
    this.blown = 0
    this.air -= b.air
    if (!b.clean) return void events.push({ type: 'burst', why: b.why })
    // One slow current carries the rings of a breath, a little further each time.
    const drift = Math.min(.1, .045 + .009 * this.made++), way = this.current + (this.random() - .5) * .8
    const ring = new Ring(this.made, this.x, this.y + .8, this.z, b.radius, b.quality, drift * cos(way), drift * sin(way))
    this.rings.push(ring)
    events.push({ type: 'ring', ring })
  }
  step(real: number, { kick, blow: blowing, steer }: { kick: boolean, blow: boolean, steer: number }) {
    const events: RingEvent[] = []
    const near = this.slow && this.rings.some(r => r.inside && r.whole && r.y - this.y < this.from && r.y - this.y > this.to)
    this.pace = mix(this.pace, near ? .46 : 1, 1 - exp(-real * 5))
    const dt = real * this.pace
    this.t += dt
    this.blown += dt
    const under = this.phase === 'under'
    if (this.phase === 'breathing') {
      this.raise *= exp(-dt * 2)
      this.power *= exp(-dt * 2)
      this.steer(dt, 0, 0)
      this.vy = 0
      this.y = afloat + .02 * sin(this.t * 1.4)
    } else {
      const drive = Number(under ? kick : true)
      // Blowing needs a mouth that is not on its way up.
      if (under) {
        if (!blowing) this.ready = true
        if (this.hold != null) {
          this.hold += real
          if (!blowing || this.hold >= holds.burst) {
            this.puff(events)
            this.ready = !blowing
          }
        } else if (blowing && this.ready && !drive && this.blown > .5) {
          this.hold = 0
          this.ready = false
        }
      }
      if (drive && this.hold != null) this.hold = null
      this.air = Math.max(0, this.air - dt * (1.05 + 1.35 * drive))
      if (under && !this.air) {
        this.phase = 'rising'
        this.hold = null
        events.push({ type: 'empty' })
      }
      this.move(dt, drive, under ? steer : 0)
      if (this.y > afloat) {
        this.y = afloat
        this.phase = 'breathing'
        this.hold = null
        events.push({ type: 'surface' })
      }
    }
    this.float(dt, events)
    return events
  }
  private move(dt: number, drive: number, steer: number) {
    const above = this.y - this.home
    // Fins push at once and the water lets go slowly. Then the diver sinks
    // back beside the plate and hovers there.
    const goal = drive ? 1.4 : above > .02 ? -Math.min(1.15, above * 1.3) : -above * 1.5
    this.vy = mix(this.vy, goal, 1 - exp(-dt / (drive ? .5 : this.vy > 0 ? .75 : .5)))
    this.y += this.vy * dt
    const threading = this.rings.some(r => r.inside && r.whole && !r.passed)
    const reach = drive || threading || this.vy > .4 ? 1 : 0
    this.raise = clamp(this.raise + (reach ? dt / .95 : -dt / 1.25))
    this.power = mix(this.power, drive, 1 - exp(-dt * 5))
    this.cycle += dt * (.22 + .78 * this.power)
    if (above < .25 && !drive && !threading) this.chain = 0
    // The player steers across the picture. What the picture cannot show, how
    // far a ring is in front of the diver, the diver corrects alone.
    const { right } = this, next = this.next
    let gx = 0, gz = 0
    if (next && (above > .3 || drive)) {
      const dx = next.x - this.x, dz = next.z - this.z, across = dx * right.x + dz * right.z
      const help = steer ? 0 : .24, deep = 1.5
      gx = deep * (dx - across * right.x) + help * across * right.x
      gz = deep * (dz - across * right.z) + help * across * right.z
    }
    // Feather the hands as we run out of room. Let lateral momentum
    // dissipate on release, without pulling the swimmer back to centre.
    const swim = scullSpeed * steer
    this.steer(dt, clamp(gx, -.35, .35) + swim * right.x, clamp(gz, -.35, .35) + swim * right.z)
  }
  private steer(dt: number, targetX: number, targetZ: number) {
    const room = (at: number, v: number) => v * smooth((1.10 - Math.sign(v) * at) / .19)
    const x = room(this.x, targetX), z = room(this.z, targetZ)
    // Ring corrections can add fore-aft travel to a sideways reach.
    // Limit the total lean even on that diagonal.
    const lead = 1 - exp(-dt * 7), span = Math.max(scullSpeed, hypot(x, z))
    this.bankX = mix(this.bankX, x / span, lead)
    this.bankZ = mix(this.bankZ, z / span, lead)
    this.scull += dt * (2.4 + 3.3 * hypot(this.bankX, this.bankZ))
    const ease = 1 - exp(-dt * sideDrag)
    this.vx = mix(this.vx, x, ease)
    this.vz = mix(this.vz, z, ease)
    this.x = clamp(this.x + this.vx * dt, -1.1, 1.1)
    this.z = clamp(this.z + this.vz * dt, -1.1, 1.1)
  }
  private float(dt: number, events: RingEvent[]) {
    const whole = this.rings.filter(r => r.whole)
    const order = whole.map(r => r.y)
    for (const ring of whole) ring.step(dt)
    // One ring overtakes another: through the middle, or both are gone.
    for (let i = 0; i < whole.length; i++) for (let j = 0; j < whole.length; j++) {
      const a = whole[i], b = whole[j]
      if (i === j || !a.whole || !b.whole || order[i] >= order[j] || a.y < b.y) continue
      const away = hypot(a.x - b.x, a.z - b.z)
      if (away + a.radius + a.core < b.radius - b.core) {
        a.threaded = b.threaded = true
        this.threads++
        events.push({ type: 'thread', ring: a, other: b })
      } else if (away < a.radius + b.radius) {
        a.whole = b.whole = false
        events.push({ type: 'tangle', ring: a, other: b })
      }
    }
    const top = mix(.98, 1.36, this.raise)
    for (const ring of whole) {
      if (!ring.whole) continue
      if (ring.y > ceiling) {
        ring.whole = false
        events.push({ type: 'fade', ring })
        continue
      }
      const height = ring.y - this.y
      if (!ring.clear) {
        // Kicking at once catches it still at the face.
        ring.clear = height > 1 || height < .74
        continue
      }
      if (height > top) {
        ring.inside = false
        continue
      }
      if (ring.passed) {
        // Sinking back into it, feet first and arms out.
        if (height > -1.6 && this.vy < .1) {
          ring.whole = false
          events.push({ type: 'fade', ring })
        }
        continue
      }
      if (height < -1.7) {
        if (!ring.inside) continue
        ring.inside = false
        ring.passed = true
        this.count++
        this.chain++
        events.push({ type: 'pass', ring, chain: this.chain })
        continue
      }
      ring.inside = true
      if (hypot(ring.x - this.x, ring.z - this.z) + bodyRadius(height, this.raise) > ring.radius - ring.core) {
        ring.whole = false
        events.push({ type: 'touch', ring })
      }
    }
    this.rings = this.rings.filter(r => r.whole)
  }
}

// The best breath and the hints already given, beside the save of the dives
// and never in it.
export const ringsKey = 'one-breath-rings'
type Kept = { best: number, told: string[] }
export function readRings(store: Pick<Storage, 'getItem'>): Kept {
  let kept = null
  try { kept = JSON.parse(store.getItem(ringsKey)) } catch {}
  const best = Number.isInteger(kept?.best) && kept.best > 0 && kept.best < 1000 ? kept.best : 0
  return { best, told: Array.isArray(kept?.told) ? kept.told.filter(x => typeof x === 'string').slice(0, 20) : [] }
}
export function writeRings(store: Pick<Storage, 'setItem'>, { best, told }: Kept) {
  try { store.setItem(ringsKey, JSON.stringify({ best, told })) } catch {}
}
