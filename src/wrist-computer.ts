import * as T from 'three'
import { cube, cyl, group, mesh, type Sea } from './ocean.ts'

// The face is in the same draw as the wristband. Work in millimetres
// across the crystal, with twelve o'clock on the little-finger side.
export const crystal = `
#ifdef COMPUTER
varying vec2 dial;
float lcd(vec2 p, float metres, float pixel){
  // Select one digit and test its nearest horizontal and vertical
  // segments. Keep the radix between the metres and tenths below 100 m.
  float tenth=floor(metres*10.+.5);
  bool decimal=tenth<1000.;
  float value=decimal?tenth:min(999.,floor(metres+.5));
  bool small=decimal&&value<100.;
  if(small)p.x+=4.25;
  if(decimal)p.x+=.95;
  float radix=length(vec2(p.x-5.2,p.y+5.87));
  float ones=step(decimal?5.2:4.25,p.x);
  float place=1.-ones+step(p.x,-4.25);
  p.x-=8.5*(1.-place);
  if(decimal)p.x-=1.9*ones;
  float n=mod(floor(value/(place>1.5?100.:place>.5?10.:1.)),10.);
  float mask=n<.5?63.:n<1.5?6.:n<2.5?91.:n<3.5?79.:n<4.5?102.:
    n<5.5?109.:n<6.5?125.:n<7.5?7.:n<8.5?127.:111.;
  if(small&&place>1.5)mask=0.;
  float a=abs(p.y)<2.95?6.:p.y>0.?0.:3.;
  float b=p.x>0.?(p.y>0.?1.:2.):(p.y>0.?5.:4.);
  float h=length(vec2(max(0.,abs(p.x)-2.18),p.y-clamp(floor(p.y/5.9+.5),-1.,1.)*5.9));
  float v=length(vec2(abs(p.x)-2.94,max(0.,abs(abs(p.y)-2.95)-2.14)));
  float width=max(.14,pixel*.52);
  float bars=max((1.-smoothstep(.71-width,.71+width,h))*mod(floor(mask/exp2(a)),2.),
                 (1.-smoothstep(.71-width,.71+width,v))*mod(floor(mask/exp2(b)),2.));
  return max(bars,decimal?1.-smoothstep(.89-width,.89+width,radix):0.);
}
vec3 readout(vec2 p,vec3 r,float edge,float pixel){
  // Filter fine markings as they recede. A grazing sky reflection
  // lifts the black of the glass without bleaching out the display.
  float near=1.-smoothstep(1.1,3.7,pixel);
  vec3 tint=vec3(.018,.055,.066);
  float sky=smoothstep(-.37,.74,r.y);
  tint+=vec3(.105,.181,.217)*(.30*sky+edge);
  tint+=vec3(.12,.17,.21)*smoothstep(-.12,.02,r.y)*(1.-smoothstep(.02,.22,r.y));
  float rad=length(p);
  float angle=atan(p.y,p.x+.00001)*1.90986;
  float tick=length(vec2(rad-16.85,max(0.,abs(fract(angle+.5)-.5)*9.-.22)));
  float marks=1.-smoothstep(.63-.48*pixel,.63+.48*pixel,tick);
  float numeral=lcd(p,max(0.,depth),pixel);
  // Small lower-case unit below the value. Fade out the label before
  // the main numerals so the crystal stays clean in the orbit view.
  vec2 m=vec2(abs(p.x),p.y+11.);
  float stems=length(vec2(min(m.x,abs(m.x-2.6)),max(0.,abs(m.y+.25)-1.35)));
  float arches=abs(length(vec2(m.x-1.3,max(0.,m.y-.12)))-1.3);
  float label=1.-smoothstep(.38-.5*pixel,.38+.5*pixel,min(stems,m.y>0.?arches:9.));
  marks+=label*(1.-smoothstep(.47,1.25,pixel));
  // The digits are lit from behind. The glass only mirrors the water.
  ownLight=near*(marks*vec3(.49,.73,.78)+numeral*vec3(.77,.98,.93));
  return tint;
}
#endif
`

// Case and strap share a carrier aligned with the forearm. The bezel
// is an annulus, so the tilted camera sees a real lip above the LCD.
export function wristComputer(carrier: T.Group, sea: Sea, accent: number) {
  const casework = sea.mat(0x1c2732, .50)
  const steel = sea.mat(0x71808c, .94)
  const gasket = sea.mat(0x070e16, .17)
  const rubber = sea.mat(0x14202a, .29)
  const trim = sea.mat(accent, .50, .055)
  const pod = group(carrier, 0, 0, .034)
  const profile = (mat: T.Material, points: number[][], segments = 40) => {
    const path = points.map(([r,z]) => new T.Vector2(r*.001,z*.001))
    mesh(pod, new T.LatheGeometry(path, segments), mat).rotation.x = Math.PI/2
  }
  profile(casework, [[0,-6.6],[22,-6.6],[24.8,-4.8],[25.7,-3.6],[25.7,4.5],[24.8,6],[20,6]])
  profile(steel, [[25.65,1.5],[26,1.8],[26,2.5],[25.65,2.9]])
  profile(gasket, [[24.6,5.3],[25.5,5.6],[25.5,6.8],[21,6.8]])
  profile(steel, [[24.9,6.5],[25.6,7.2],[25.4,8.3],[24.2,9.4],[23.3,9.5]])
  profile(trim, [[23.7,9.48],[23.3,9.77],[21.35,9.77],[21,9.45]])
  profile(casework, [[21.1,9.5],[20.1,9.2],[19.4,7.65],[19.2,6.5]])
  const glass = mesh(pod, new T.CircleGeometry(.0195,40), gasket, 0,0,.0076)
  glass.userData.dial = true
  for (const side of [-1,1]) {
    // Soft rolled edges wrap around the wrist. Paired lugs carry the
    // strap up to the spring bar just under the shoulder of the case.
    const radius = .039-.00087*side
    cyl(carrier,rubber,0,.0105*side,0,radius+.00076,.0027,radius+.00076,32).scale.z=.825
    for (const edge of [-1,1]) {
      const ear = cube(pod, casework, side*.023, edge*.0116, -.0036, .012, .0038, .008)
      ear.rotation.y = .43*side
    }
    const seat = cube(pod,rubber,.026*side,0,-.0084,.014,.021,.006)
    seat.rotation.y = .61*side
    cyl(pod,steel,side*.0265,0,-.0046,.00152,.0278,.00152,12)
    for (let i=0; i<3; i++) {
      const a = (.99 + .115*i)*side
      const rib = cube(carrier,rubber,.039*Math.sin(a),0,.032*Math.cos(a),.0025,.019,.0021)
      rib.rotation.y=a
    }
  }
  // A keeper and buckle across the inner wrist, visible to a judge
  // when the palm turns out. Follow the oval section of the band.
  const buckle = group(carrier, .007,0,-.0312)
  buckle.rotation.y=-.16
  for (const side of [-1,1]) {
    cube(buckle,steel,0,side*.0124,-.0007,.013,.0023,.0028)
    cube(buckle,steel,side*.0064,0,-.001,.0027,.026,.0038)
  }
  cube(buckle,steel,.0005,0,-.0025,.012,.0026,.0018)
  const keeper = cube(carrier,rubber,-.010,0,-.0308,.006,.027,.005)
  keeper.rotation.y=.21
  for (let i=0; i<3; i++) {
    const a = .48+.171*i
    cyl(carrier,gasket,-.039*Math.sin(a),0,-.032*Math.cos(a),.0016,.0006,.0016,8)
      .rotation.set(Math.PI/2,a,0,'YXZ')
  }
  // The pushers sit in recessed collars angled out from the dial.
  for (const angle of [-.52,.52,Math.PI]) {
    const button = group(pod, .025*Math.sin(angle),.025*Math.cos(angle),-.0004)
    button.rotation.z=-angle
    cyl(button,gasket,0,.0002,0,.004,.003,.0044,14)
    cyl(button,steel,0,.002,0,.0034,.0022,.0037,14)
    cyl(button,angle===Math.PI?trim:rubber,0,.0033,0,.00255,.0007,.0028,14)
  }
}
