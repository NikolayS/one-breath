// Small silvery fish cross the sun shafts. One instanced draw, no per-frame
// buffer uploads. Position, tangent and flank glints all follow game time.
import * as T from './assets/three.module.min.js'
import { common, randGen } from './ocean.js'

const swim = `
uniform float t;
attribute vec4 member;
varying vec3 P;
varying float silver, back;
vec3 swimPath(float a,float u,float v){
 float bend=.41*sin(2.*a+t*.14);
 float ring=2.59+.65*u+.51*sin(1.85*a+t*.2);
 return vec3(ring*cos(a),.75*sin(1.27*a)+.54*v+.39*u+.28*cos(.78*t+a+u), ring*.69*sin(a)+bend);
}
void main() {
 float phase=member.x+.327*t+.11*sin(.59*t+member.y);
 vec3 center=swimPath(phase,member.y,member.z);
 vec3 f=normalize(swimPath(phase+.019,member.y,member.z)-center);
 vec3 lateral=normalize(cross(f,vec3(0.,1.,0.)));
 float bank=.35*sin(phase*3.1+t*.9+member.w);
 vec3 up=cross(lateral,f);
 vec3 flank=lateral*cos(bank)+up*sin(bank);
 vec3 fish=position;
 float cycle=t*(10.4+member.w*1.6)+member.y*59.;
 fish.z+=.127*sin(cycle+fish.x*5.)*pow(max(.0,.52-fish.x),2.);
 vec3 p=center+(.096+.076*member.w)*(f*fish.x + up*fish.y + flank*fish.z);
 P=(modelMatrix*vec4(p,1.)).xyz;
 vec3 view=normalize(cameraPosition-P);
 vec3 sun=normalize(vec3(-.43,1.,-.36));
 float shine=abs(dot(normalize(sun+view),normalize(flank+up*(.26+.6*member.y))));
 silver=pow(shine,11.)*(.86+.14*sin(cycle))+.13*member.w;
 back=position.y;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const colour =
  common +
  `
varying vec3 P;
varying float silver, back;
void main(){
 float body=mix(.51,.119,smoothstep(-.11,.07,back));
 vec3 c=vec3(.51,.85,1.)*body+vec3(.78,.91,.96)*silver;
 gl_FragColor=vec4(fogMix(c*(1.-.76*dusk)*(1.-.52*fade),P),1.);
}`

export function shoal({ scene, sea, dive, low }) {
  const { id, water, feature } = dive.site
  if (feature || !['dahab', 'reef', 'med'].includes(water)) return
  const rng = randGen(5389 + id * 33)
  const n = Math.floor((water === 'dahab' ? 385 : 195) * (low ? 0.42 : 1))
  const g = new T.InstancedBufferGeometry()
  // Forked tail, dark back and a compressed diamond cross section.
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0.5, 0, 0, 0.14, 0.11, 0, 0.14, 0, 0.045, 0.14, -0.095, 0, 0.14, 0, -0.045, -0.3, 0, 0, -0.51, 0.135,
        0, -0.405, 0, 0, -0.51, -0.135, 0,
      ],
      3,
    ),
  )
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4, 5, 6, 7, 5, 7, 8])
  const a = []
  for (let i = 0; i < n; i++) {
    const p = rng() - 0.5,
      theta = 2 * Math.PI * rng()
    const spread = Math.sqrt(rng()) * Math.sqrt(1 - 3.92 * p * p)
    a.push(3.3 * p + id * 1.74, Math.sin(theta) * spread, Math.cos(theta) * spread, rng())
  }
  g.instanceCount = n
  g.setAttribute('member', new T.InstancedBufferAttribute(new Float32Array(a), 4))
  const mat = new T.ShaderMaterial({
    uniforms: sea.u,
    side: T.DoubleSide,
    vertexShader: swim,
    fragmentShader: colour,
  })
  const fish = new T.Mesh(g, mat)
  fish.name = 'Silversides'
  fish.frustumCulled = false
  fish.position.set(-5.9 - 2.5 * rng(), -3.2 - rng() * 2.72, -5.9 + ((0.31 * id) % 3))
  scene.add(fish)
  return fish
}
