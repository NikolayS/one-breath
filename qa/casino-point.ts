import assert from 'node:assert/strict'
import * as T from 'three'
import { sites } from '../src/world.ts'
import { avalonSky, avalonStation, tower } from '../src/avalon.ts'
import { coastMatte, coastPlates, matteStep, skylineRows } from '../src/coast-depth.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { Dive } from '../src/engine.ts'
import { casinoSurveyDepth } from '../src/catalina-bed.ts'
import { shoreViews } from '../src/horizon.ts'
import { littoral } from '../src/littoral.ts'
import { V } from '../src/ocean.ts'
import { reefReady } from '../src/survey.ts'

const loaded={value:{image:{}}},loading={value:{image:null}}
assert.equal(reefReady({stone:loading}),false)
assert.equal(reefReady({stone:loaded}),true)
assert.equal(reefReady({grit:loaded,rock:loading}),false)
assert.equal(reefReady({grit:loaded,rock:loaded}),true)
assert.equal(reefReady({grit:loaded}),true)

const site = sites[39]
assert.equal(site.hero,'casino-point')
assert.deepEqual(shoreViews(site.id).map(v=>v.path),['assets/casino-point.webp','assets/avalon-bay.webp'])
assert.equal(avalonStation(0).stairs,avalonStation(10).stairs)
let maxCount=0, minRange=Infinity
for(const low of [true,false]) for(const target of [5,10,15,20]) {
  const scene=new T.Scene()
  const u={t:{value:0},dusk:{value:0},lensPlane:{value:new T.Vector4()},mirrorPass:{value:0}}
  const shore=littoral({scene,dive:{site,target},sea:{u},low})
  assert.ok(shore instanceof T.Mesh && shore.layers.isEnabled(1))
  assert.equal(scene.children.length,1)
  assert.equal(shore.children.length,0)
  const {stairs,casino,scale}=avalonStation(target)
  assert.equal(shore.userData.wash.x,stairs)
  assert.equal(shore.material.uniforms.t,u.t)
  assert.ok(casino>stairs && scale>0)
  const g=shore.geometry
  assert.ok(g.index.array instanceof Uint16Array)
  assert.ok(g.index.count/3 < (low?6300:20000))
  maxCount=Math.max(maxCount,g.index.count/3)
  const p=g.attributes.position, n=g.attributes.normal, code=g.attributes.finish
  const tops=new Set<number>(), rails=new Set<number>()
  let floats=0, flag=0, beacon=0
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const r=Math.hypot(x,z)
    minRange=Math.min(minRange,r)
    assert.ok(Number.isFinite(r+y+n.getX(i)+n.getY(i)+n.getZ(i)))
    assert.ok(r>23.6 && r<127)
    if(code.getX(i)===6 && y>-.9) tops.add(Math.round(y*1000))
    if(code.getX(i)===2 && Math.abs(y-2.83)<.051 && Math.abs(z+stairs)<.05)
      rails.add(Math.round((x+1.55)/1.78))
    if(code.getX(i)===3)floats++
    if(code.getX(i)===5 && y>4 && x<0)flag++
    if(code.getX(i)===4 && y>6 && x< -55)beacon++
  }
  assert.deepEqual([...tops],Array.from({length:14},(_,k)=>1860-165*k))
  assert.deepEqual([...rails],[-1,0,1])
  assert.ok(floats>0 && flag>0 && beacon>0)
  // Each tread must be visible looking down a lane between handrails.
  const ray=new T.Raycaster()
  for(let i=0;i<14;i++) {
    ray.set(V(-.71,4,-stairs+.35*(i+.5)),V(0,-1,0))
    const hit=ray.intersectObject(shore,false)[0]
    assert.ok(hit && Math.abs(hit.point.y-(1.86-.165*i))<1e-5)
  }
  g.dispose()
  shore.material.dispose()
}
// The hillside behind the ballroom is filled from open slopes, never from
// the building, the flagpole or a palm. Ridge lines sit below the mask.
{
  const { image }=coastMatte(39), { width:w, height:h }=image, data=image.data as Uint8Array
  const { width, height, skylines }=coastPlates[39]
  assert.equal(w,Math.ceil(width/matteStep))
  assert.equal(h,Math.ceil(height/matteStep)+skylineRows)
  assert.ok(data.length<720_000)
  const rows=h-skylineRows
  let hidden=0
  for(let y=0;y<rows;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x), move=data[i+3]-128
    assert.ok(data[i]<=data[i+1] && data[i+1]<=data[i+2])
    if(!move)continue
    hidden++
    assert.ok(x+move>=0 && x+move<w)
    // Only the core of the tower, a full 15 m swim from any edge, is out of reach.
    const reach=Math.abs(x*matteStep-tower.axis)
    if(reach>tower.wall-130 && y*matteStep>230)
      assert.equal(data[4*(y*w+x+move)+3],128,'Hill filled from something in front of it')
  }
  assert.ok(hidden>20000)
  for(const [k,line] of skylines.entries())for(const x of [120,480,960,1440]){
    const seen=data[4*((rows+1)*w+x/matteStep)+k]*matteStep
    assert.ok(Math.abs(seen-line[x/24])<=matteStep+3,'Skyline table out of register')
  }
  // Four decimals once shifted this lookup by a twelfth of the picture.
  const scale=Number(avalonSky.match(/leaves,vec2\(x\*([\d.]+),/)?.[1])
  assert.ok(Math.abs(scale*w*matteStep-1)<1e-4)
}
// The solid tower is no wider than what the mask removes from the hill.
assert.ok(tower.wall<tower.gallery && tower.drum<tower.gallery)
assert.ok(tower.axis-tower.gallery>702 && tower.axis+tower.gallery<1458)
// Swimming in ends well short of the stairs, over water of a safe depth.
for(const target of [5,10,15,20]){
  const swim=new SurfaceSwim(new Dive({code:'CWTB',site,target})), {stairs}=avalonStation(target)
  for(let i=0;i<360;i++){
    const a=i*Math.PI/180, x=Math.sin(a), z=Math.cos(a), edge=swim.edge(x,z)
    assert.ok(edge>=15 && edge<=32)
    if(z>-.4)assert.equal(edge,15)
    assert.ok(stairs+edge*z>14)
    assert.ok(casinoSurveyDepth(x*edge,z*edge-(stairs-avalonStation(10).stairs))>=3)
  }
  assert.equal(swim.edge(0,-1),32)
}
console.log('PASS · Four Casino Point stations at both qualities. One draw,', maxCount, 'triangles max, nearest marker at',minRange.toFixed(1),'m')
