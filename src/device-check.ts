// Manual checks on hardware, enabled only by ?check=phone. The numbers
// live for one dive. No requests, event log, device ID, or saved settings.
import type { Dive } from './engine.ts'

type Sample = Pick<Dive, 'phase' | 'up' | 'd' | 'pool' | 'target'>
type Sound = 'muted' | 'waiting for tap' | 'not started' | 'starting' | 'clock advancing' | 'clock stalled'

class Intervals {
  total = 0
  count = 0
  slow = 0
  worst = 0
  note(dt: number) {
    this.count++
    this.total += dt
    this.worst = Math.max(this.worst, dt)
    if (dt > 20.5) this.slow++
  }
  row(name: string) {
    return '<div><span class="spread"><strong>' + name + '</strong> <b class="aqua">' +
      (1000 * this.count / this.total).toFixed(1) + ' fps</b></span><small>' +
      this.worst.toFixed(1) + ' ms worst · ' + this.slow + '/' + this.count + ' slow</small></div>'
  }
}

export class DeviceCheck {
  private first = -1
  private last = -1
  private phase = ''
  private intervals = new Map<string, Intervals>()
  private lastAudio = -1
  private movedAt = -1
  private sound: Sound = 'starting'
  private interruptions = 0
  private returns = 0
  private pending = false
  private tap = false

  constructor(private start: number, private build = new URL(import.meta.url).searchParams.get('v')) {}

  suspend(hidden: boolean) {
    this.last = this.lastAudio = this.movedAt = -1
    if (hidden && !this.pending) {
      this.interruptions++
      this.pending = true
    }
  }

  observe(ts: number, d: Sample, swim: boolean, enabled: boolean, waiting: boolean, clock?: number) {
    const phase = swim ? 'Swim' : d.phase === 'ready' || d.phase === 'count' ? 'Surface'
      : d.phase === 'done' ? 'Finish' : d.phase === 'protocol' ? 'Signal' : d.pool ? 'Pool'
      : d.phase === 'plate' || d.d >= d.target - 1 ? 'Turn'
      : d.up ? 'Ascent' : d.d <= 2 ? 'Entry' : 'Descent'
    if (this.first < 0) this.first = ts
    if (this.last >= 0 && ts > this.last) {
      // Count the interval spanning a waterline or turn in that segment.
      const key = phase === 'Entry' || phase === 'Turn' ? phase : this.phase
      let field = this.intervals.get(key)
      if (!field) this.intervals.set(key, field = new Intervals())
      field.note(ts - this.last)
    }
    this.phase = phase
    this.last = ts
    if (!enabled) {
      this.sound = 'muted'
      this.lastAudio = this.movedAt = -1
      this.pending = false
      return
    }
    if (waiting || clock == null && this.lastAudio < 0) {
      this.lastAudio = this.movedAt = -1
      if (waiting) this.tap = true
      this.sound = waiting ? 'waiting for tap' : 'not started'
      return
    }
    if (clock != null && this.lastAudio >= 0 && clock > this.lastAudio) {
      if (this.pending) this.returns++
      this.pending = false
      this.sound = 'clock advancing'
      this.movedAt = ts
    } else if (this.movedAt < 0) {
      this.movedAt = ts
      this.sound = 'starting'
    } else if (ts - this.movedAt > 500) this.sound = 'clock stalled'
    if (clock != null) this.lastAudio = clock
  }

  report() {
    if (this.first < 0) return ''
    return '<details id="deviceCheck"><summary class="aqua" style="cursor:pointer;line-height:44px">Device check</summary>' +
      '<div class="stack" style="gap:10px"><small>' +
      (this.build && /^[a-f0-9]{1,16}$/.test(this.build) ? 'Build ' + this.build + '<br>' : '') +
      'Scene start to first frame ' + Math.max(0, this.first - this.start).toFixed() + ' ms</small>' +
      Array.from(this.intervals, ([key, data]) => data.row(key)).join('') +
      '<small>Slow means over 20.5 ms. Pauses are excluded.</small><div><strong>Sound · ' + this.sound + '</strong><small>' +
      '<br>Background pauses · ' + this.interruptions + ' · Audio returns · ' + this.returns +
      '<br>Resume sound shown · ' + (this.tap ? 'yes' : 'no') +
      '</small></div><small>An advancing clock cannot confirm audible sound. Results stay on this page.' +
      '</small></div></details>'
  }
}
