import type { Dive } from './engine.ts'
import type { Rescue } from './rescue.ts'

// A depth plot for browsers without a WebGL 2 context. The same simulation,
// controls, fixed steps, film, recovery and judges drive both views.
export class InstrumentDive {
  time = 0
  rescue: Rescue | null = null
  private plot = document.createElement('div')
  private marker: HTMLElement
  private label: HTMLElement
  private progress = -1

  constructor(host: HTMLElement, private dive: Dive) {
    this.plot.className = 'instrumentDive'
    this.plot.setAttribute('aria-hidden', 'true')
    this.plot.innerHTML = '<div class="depthLine">' +
      '<i class="floatRing"></i><span class="waterMark">Surface</span>' +
      Array.from({ length: 9 }, (_, i) => '<i class="depthMark" style="top:' + (i+1)*10 +
        '%">' + (i%2 ? (i+1) + ' m' : '') + '</i>').join('') +
      '<span class="goalTag">10 m · Tag</span><div class="depthPin">' +
      '<svg viewBox="0 0 24 24"><path d="M4 6 12 11 20 6v7l-8 5-8-5Z"/></svg></div></div>'
    this.marker = this.plot.querySelector('.depthPin')
    this.label = this.plot.querySelector('.goalTag')
    host.prepend(this.plot)
    this.render(0)
  }

  render(dt: number) {
    this.time += dt
    const { d, target, up, tag, phase } = this.dive
    const position = Math.round(Math.max(0, Math.min(d / target, 1)) * 10000)
    if (position !== this.progress) {
      this.marker.style.top = position / 100 + '%'
      this.progress = position
    }
    this.marker.classList.toggle('returning', up)
    this.plot.classList.toggle('recovered', phase === 'protocol' || this.dive.surfaceAccepted)
    if (tag && !this.label.classList.contains('taken')) {
      this.label.classList.add('taken')
      this.label.textContent = '10 m · Collected'
    }
  }

  dispose() {
    this.plot.remove()
  }
}
