import * as T from 'three'

// Four neighbours share a current sample. A diamond section with two
// shoulders and a fork gives each fish a back, belly and two silver flanks
// for 18 triangles. Even edge-on the school keeps its volume.
export function sardineGeometry() {
  const position: number[] = [], uv: number[] = [], neighbour: number[] = [], index: number[] = []
  for (let i = 0; i < 4; ++i) {
    const k = position.length / 3
    function point(x: number, y: number, z = 0) {
      position.push(x,y,z)
      uv.push(x+.43,y)
      neighbour.push(i)
    }
    point(-.43,0)
    for (const [x,h,w] of [[-.16,.138,.057],[.232,.089,.039]]) {
      point(x,0,w)
      point(x,h)
      point(x,0,-w)
      point(x,-h)
    }
    point(.57,0)
    for (let side=0;side<4;++side) {
      const a=k+1+side, b=k+1+(side+1)%4
      index.push(k,a,b, a,a+4,b, b,a+4,b+4, a+4,k+9,b+4)
    }
    point(.466,0)
    point(.76,.156)
    point(.626,0)
    point(.76,-.156)
    index.push(k+10,k+11,k+12,k+10,k+12,k+13)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('neighbour',new T.Float32BufferAttribute(neighbour,1))
  g.setIndex(index)
  return g
}

// Offsets in water coordinates keep the group from wheeling as a rigid
// tetrahedron at the ends of the curtain. Cull per eye-to-fish distance.
export const sardineMotion = `
  float id = fishId * 4. + neighbour;
  vec3 scatter = fract(vec3(.71281,.32817,.41621)*id)-.5;
  vec3 shift = scatter*vec3(.39,.36,.54);
  shift.yz += .032*vec2(sin(2.1*t+id),cos(1.6*t+id));
  float lean = .18*scatter.x+.094*sin(t*2.4+id);
  mat2 twist = mat2(cos(lean),sin(lean),-sin(lean),cos(lean));
  p.yz = twist*p.yz;
  n.yz = twist*n.yz;
  p.xyz *= .99+.16*scatter.z;`

// Silver reflects the bright surface or the dark water underneath.
// Broad flashes sweep through the shoal when adjacent fish bank together.
// Keep the pupil, fork and dark back out of the silver return.
export function silverSkin(mat: T.ShaderMaterial, sardines: boolean) {
  mat.uniforms.shoalTime = mat.uniforms.t
  mat.fragmentShader = 'uniform float shoalTime;\n' + mat.fragmentShader.replace('vec3 result=fogMix(c,P);', `
    float dorsum = smoothstep(.015,.107,vUv.y);
    float scale = smoothstep(.025,.056,eye) * (1.-smoothstep(.79,.99,vUv.x)) * (1.-.83*dorsum);
    float bank = smoothstep(.06,.94,reflect(-v,n).y);
    float canopy = smoothstep(-.25,.58,v.y);
    float lightPass = (1.-dusk)*surface;
    // A moving patch of sky is visible in the sides of a turning group.
    float windowLight = .81+.19*sin(P.x*.48+P.z*.81-.91*shoalTime);
    c *= mix(vec3(1.),vec3(.26,.39,.44),dorsum);
    c *= 1.-canopy*${sardines ? '.9' : '.48'};
    ${sardines ? '' : 'c+=scale*lightPass*vec3(.13,.19,.21)*(1.-canopy);'}
    c += vec3(.82,.96,1.)*scale*lightPass*(bank*bank*.76+1.44*spec)*windowLight*(1.-canopy*.87);
    vec3 result=fogMix(c,P);`)
}
