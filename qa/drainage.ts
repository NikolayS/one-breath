import assert from 'node:assert/strict'
import { Group, Points, Vector4 } from 'three'
import { drainCapacity, drainCount, drainFlight } from '../src/drainage.ts'
import { entryCloud, surfaceSpray } from '../src/effects.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { sites } from '../src/world.ts'
import { FLUID } from '../src/eyewear.ts'
import { cameraScene } from './camera-scene.ts'

for (const h of [.04,.18,.39]) for (const vy of [-.37,0,.23]) {
  const t = drainFlight(h,vy)
  assert(t>0 && t<.4 && Math.abs(h+vy*t-4.905*t*t)<1e-8)
}

// Exercise the real draw range, including a jump straight into the
// protocol, rewinding to entry and clearing the rings on a second dive.
let frames=0, peaks=0
for (const [site,code,target] of [[0,'CWT',30],[2,'FIM',30],[31,'CWTB',15],[4,'DYN',50]] as const) {
  for (const goggles of [false,true]) {
    const perks=goggles ? {optic:FLUID,clip:0x48e0e0} : {}
    const w=cameraScene(0,perks)
    w.low=goggles
    const rings=Array.from({length:drainCount},()=>new Vector4(0,0,0,0))
    w.horizon.uniforms={drips:{value:rings}}
    w.scene=new Group()
    w.sea.u.dusk={value:0}
    w.renderer.domElement={height:720}
    const d=w.dive=new Dive({code,site:sites[site],target,perks,system:'AIDA'})
    const film=timeline(demo(code,site,target,perks,'AIDA'))
    w.spray=surfaceSpray(w)
    const drops=w.scene.children.find(o=>o instanceof Points)
    w.bubbles=entryCloud(w)
    // The crown that the hood lifts is drawn on High and has long fallen by now.
    const crown=w.scene.children.filter(o=>o.name==='crown of water')
    assert.equal(crown.length,w.low?0:1)
    const submerged=w.scene.children.filter(o=>o!==drops && !crown.includes(o))
    assert.equal(submerged.length,d.pool?1:2)
    assert([...submerged,...crown].every(o=>o.renderOrder<drops.renderOrder))
    assert(drops.material.depthTest && !drops.material.depthWrite)
    const geo=drops.geometry
    const sample=(time: number) => {
      film.sample(d,film.finish+time)
      w.time=film.finish+time-film.start
      w.render(0)
      frames++
      const {start,count}=geo.drawRange
      const active=drops.visible && start>0
      assert(!active || crown.every(o=>!o.visible),'The crown stands while the mask drains')
      const water=w.player.suit.uniforms.waterY.value
      const {position,bead}=geo.attributes
      if (active) {
        assert(count>0 && count<=drainCapacity && start===(goggles?48:132))
        for(let j=start;j<start+count;j++){
          const height=position.getY(j)-water
          assert(height>=-.0001 && height<.68,'Drop outside flight at '+site+' '+time+' '+height)
          assert(bead.getX(j)>.002 && bead.getX(j)<.007 && bead.getY(j)>=0)
        }
      }
      for (const ring of rings) if (ring.w) {
        assert(ring.z>=0 && ring.z<.38)
        const root=w.player.root.position
        assert(Math.hypot(ring.x-root.x,ring.y-root.z)<1)
      }
      return {rings:rings.map(r=>r.w?r.toArray():[]),
        points:active?[...position.array.slice(start*3,(start+count)*3)]:[]}
    }
    const events=new Set<number>()
    let peak=0, at=0
    for (let j=0;j<252;j++) {
      const time=j/60
      const frame=sample(time)
      if(frame.points.length>peak){peak=frame.points.length;at=time}
      frame.rings.forEach((r,i)=>{if(r.length)events.add(i)})
    }
    assert(peak>0 && events.size===(goggles?3:4),[code,goggles,peak,...events].join('/'))
    peaks+=peak/3
    const before=sample(at)
    w.state.motion=false
    assert(!sample(at).points.length && rings.every(r=>!r.w))
    w.state.motion=true
    // The lane camera goes under earlier and the wall push comes later.
    sample((d.pool ? .24 : .39) - film.finish)
    assert(drops.visible)
    if (!d.pool) assert(submerged.every(o=>o.visible))
    assert.equal(geo.drawRange.start,0)
    sample(.11)
    assert(drops.visible && geo.drawRange.start===0)
    assert.deepEqual(sample(at),before)
    w.state.view=2
    assert.deepEqual(sample(at),before,'Changing camera moved the droplets')
    sample(4.75)
    assert(!drops.visible && rings.every(r=>!r.w))
  }
}
console.log(frames,'drainage frames, combined peak count',peaks,'across eight surface sequences')
