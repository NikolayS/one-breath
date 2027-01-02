// Visual analogues for the local fauna, not a census. Species, shoal
// numbers, depths and swimming speeds are art direction in game metres.
// Site references live alongside each entry in world.ts and field-study.ts.
type Guild = keyof typeof fish
export const fish = {
  grunt:    [0x84b5c5, 0xffca40, 1.12, .145, .298, 1],
  yellowtail:[0x96aeb0, 0xffdb24, 1.04, .206, .412, 12],
  anthias:  [0xff7827, 0xffcb53, 1.12, .069, .141, 2],
  salema:   [0xa7c8c5, 0xf8c449, 1.15, .173, .307, 1],
  bream:    [0x90aeb2, 0x21374a, 1.39, .144, .268, 3],
  fusilier: [0x418bdf, 0xfee23d,  .93, .162, .285, 4],
  damselfish:[0x5fc7d6,0x193546, 1.45, .089, .154, 3],
  tang:     [0xffca21, 0xf7ef87, 1.77, .114, .197, 5],
  garibaldi:[0xff6a19, 0xff9333, 1,    .201, .299, 5],
  perch:    [0x90a869, 0x243d36, 1.21, .124, .283, 3],
  cichlid:  [0x9eaa6a, 0x273133, 1.34, .091, .179, 3],
  tetra:    [0x8ca89b, 0x334b4b,  .96, .054, .112, 6],
  smelt:    [0x89a8a7, 0xc2d6cf,  .64, .081, .148, 6],
  jack:     [0x829da0, 0xadbb8b, 1.01, .340, .570, 6],
  bait:     [0x87aebe, 0xc3decd,  .71, .126, .218, 6],
  // Mediterranean. Two-banded bream, damselfish, barracuda and dusky grouper.
  twoband:  [0xa9b3ad, 0x14171b, 1.34, .160, .270, 7],
  chromis:  [0x3f3a3c, 0x1c1a20, 1.36, .105, .150, 4],
  barracuda:[0x93a6ad, 0xc8b45a,  .44, .520, .840, 6],
  grouper:  [0x6e5236, 0xc4b187, 1.20, .640, .880, 8],
  // Hawaii. Pyramid butterflyfish, black durgon and chocolate-dip chromis.
  pyramid:  [0xf4f3ea, 0xffc52e, 1.78, .145, .180, 9],
  durgon:   [0x0e141b, 0xa9d8f2, 1.32, .210, .290, 10],
  dip:      [0x3b271c, 0xf3f0e6, 1.42, .062, .088, 11],
  topsmelt: [0x8fa59b, 0xdbe8e0, 1,    .152, .196, 6],
  bohar:    [0x964435, 0xb0361d, 1.16, .39, .66, 13],
  blackfin: [0x9da9a7, 0x172938,  .47, .58, .96, 14],
  wrasse:   [0x79dffa, 0x141c27,  .59, .083, .133, 16],
  trevally: [0x798b91, 0x385d61, 1.14, .39, .57, 15],
} as const

// The last four values are shoal centres. Separate the shallow grazers
// from the larger passing fish and leave the deep layers empty. Egypt's sea
// goldies live over their corals in reef-life.ts, not out in the blue.
export type Stock = [Guild, Guild, number, number, number, number, number]
export const schools: Record<number, Stock> = {
  0:  ['yellowtail','jack', 32, 3, 5, 8, 11],
  1:  ['fusilier','fusilier', 48, 3, 6, 9, 14],
  2:  ['tetra','tetra', 11, 1, 1.8, 2.7, 4],
  3:  ['grunt','bait', 66, 3, 6, 11, 18],
  5:  ['salema','bream', 35, 4, 9, 13, 19],
  6:  ['bait','bait', 38, 3, 5, 13, 14],
  7:  ['bream','salema', 47, 2, 6, 8, 15],
  8:  ['fusilier','bait', 268, 8, 10, 4, 5],
  9:  ['fusilier','damselfish', 76, 7, 9, 3, 4],
  10: ['bait','fusilier', 34, 2, 5, 12, 16],
  11: ['salema','bait', 37, 3, 4, 11, 17],
  12: ['cichlid','cichlid', 21, 1, 3, 5, 8],
  13: ['bait','bait', 31, 4, 6, 13, 15],
  14: ['fusilier','bait', 43, 3, 6, 14, 21],
  19: ['perch','bait', 18, 2, 4, 7, 11],
  20: ['smelt','smelt', 33, 2, 3, 7, 8],
  21: ['bait','bait', 6, 2, 3, 4, 6],
  22: ['salema','bream', 51, 3, 7, 12, 18],
  23: ['bait','bream', 27, 3, 6, 12, 14],
  24: ['fusilier','fusilier', 56, 2, 6, 10, 19],
  25: ['grunt','bait', 82, 3, 6, 10, 14],
  26: ['bream','bait', 38, 4, 7, 9, 17],
  27: ['bream','salema', 43, 3, 8, 13, 17],
  28: ['damselfish','fusilier', 85, 3, 6, 9, 17],
  29: ['fusilier','barracuda', 81, 4, 7, 11, 14],
  30: ['garibaldi','garibaldi', 10, 1, 3, 5, 7],
  31: ['topsmelt','topsmelt', 8, 5, 5, 6, 6],
  32: ['cichlid','tetra', 9, 1, 2, 3, 5],
  33: ['tetra','tetra', 8, 1, 2, 3, 4],
  34: ['grunt','jack', 54, 7, 15, 20, 26],
  35: ['tetra','tetra', 10, 1, 2, 4, 5],
  36: ['tetra','cichlid', 34, 1, 1.4, 2, 2.8],
  37: ['tetra','tetra', 7, 1, 2, 3, 4],
  38: ['tetra','tetra', 12, 1, 2, 3, 5],
  39: ['garibaldi','garibaldi', 10, 2, 4, 6, 8],
  40: ['pyramid','durgon', 46, 3, 6, 9, 16],
  41: ['tang','damselfish', 58, 3, 5, 8, 11],
  42: ['grunt','bait', 29, 2, 4, 6, 9],
  43: ['wrasse','fusilier', 28, 9, 10, 4, 5],
  44: ['bait','bait', 2450, 4, 6, 8, 10],
  45: ['fusilier','bohar', 172, 4, 6, 11, 18],
  46: ['fusilier','blackfin', 136, 5, 7, 12, 22],
  47: ['trevally','trevally', 623, 5, 7, 9, 11],
  64: ['cichlid','cichlid', 71, 2, 3, 5, 6],
  70: ['topsmelt','topsmelt', 12, 6, 7, 7, 8],
  71: ['salema','twoband', 36, 4, 7, 11, 17],
}

// Constant palette selected at scene creation. Derive the group from the
// source instance id, which survives frustum compaction on mobile.
export const livery = `
uniform vec3 flankA, flankB, trimA, trimB;
uniform vec2 markings;
varying float individual;
vec3 flankPaint(vec2 uv) {
  float groupB=step(1.5,mod(individual,4.));
  float type=mix(markings.x,markings.y,groupB);
  vec3 body=mix(flankA,flankB,groupB), trim=mix(trimA,trimB,groupB);
  float x=uv.x, y=uv.y;
  float line=y-.027*sin(x*3.3);
  float mask=smoothstep(.18,.31,x)*(1.-smoothstep(.89,.99,x));
  float tail=smoothstep(.87,1.02,x);
  float mark;
  if(type<1.5){
    float band=line*29.;
    mark=.79*mask*(1.-smoothstep(.12,.32,abs(fract(band)-.5)))*(1.-smoothstep(.14,.7,fwidth(band)))+.79*tail;
  }else if(type<2.5){
    mark=smoothstep(.014,.13,y)+.44*tail;
    body.r*=.88+.28*fract(individual*.692);
  }else if(type<3.5){
    float bar=x*5.5-y*.55;
    mark=.77*smoothstep(-.11,.024,y)*(1.-smoothstep(.14,.28,abs(fract(bar)-.5)))*(1.-smoothstep(.9,1.,x));
  }else if(type<4.5){
    mark=smoothstep(.003,.031,line+.15*smoothstep(.48,1.,x))*smoothstep(.18,.67,x)+tail;
  }else if(type<5.5){
    mark=.69*tail+.96*(1.-smoothstep(.009,.025,distance(uv,vec2(.838,.0))));
  }else if(type>15.5){
    mark=1.-smoothstep(.02,.04,abs(y-.02)-.039*x);
    body=mix(vec3(.95,.88,.58),body,smoothstep(.1,.47,x));
  }else if(type>14.5){
    // The blunt shoulder of a bigeye trevally and the dark scutes
    // along the straight rear part of the lateral line.
    float arch=.047*(1.-smoothstep(.29,.56,x));
    mark=.7*tail+.63*smoothstep(.5,.75,x)*(1.-smoothstep(.006,.02,abs(y-arch)));
    body=mix(vec3(.87,.9,.87),body,smoothstep(-.11,.05,y));
  }else if(type>13.5){
    float bars=abs(fract(17.*x-4.*y)-.5);
    mark=.85*tail+.76*mask*smoothstep(-.05,.05,y)*(1.-smoothstep(.09,.3,bars));
    body=mix(vec3(.82,.86,.85),body,smoothstep(-.06,.07,y));
  }else if(type>12.5){
    mark=.94*tail+.54*smoothstep(.045,.1,y);
    body*=.91+.28*fract(individual*.32);
    float spot=min(distance(uv,vec2(.43,.107)),distance(uv,vec2(.59,.086)));
    body+=.56*(1.-smoothstep(.008,.023,spot))*step(.78,fract(individual*.618));
  }else if(type>11.5){
    // Yellowtail snapper. The band widens from snout to fork, with
    // small gold spots above it and a nearly white belly below.
    float band=abs(y-.021*(1.-x));
    float gold=1.-smoothstep(.010+.026*x,.024+.026*x,band);
    float dash=sin(62.*x)*sin(130.*y);
    mark=max(tail,max(gold,.75*mask*smoothstep(.62,.94,dash)*smoothstep(.04,.08,y)));
    body=mix(vec3(.84,.86,.78),body,smoothstep(-.11,.04,y));
  }else if(type>10.5){
    // Brown in front, white behind, as if it had been dipped.
    mark=smoothstep(.585,.615,x);
  }else if(type>9.5){
    // Pale blue lines at the roots of the long fins.
    mark=.9*smoothstep(.30,.36,x)*(1.-smoothstep(.80,.86,x))*smoothstep(.076,.084,abs(y))*(1.-smoothstep(.094,.104,abs(y)));
  }else if(type>8.5){
    // A white pyramid with a dark head before it and yellow above its sides.
    float head=1.-smoothstep(.235,.265,x+.10*y);
    mark=(1.-head)*smoothstep(-.008,.012,y-.115+.42*abs(x-.55))*(1.-smoothstep(.84,.88,x));
    body=mix(body,vec3(.115,.062,.030),head);
  }else if(type>7.5){
    // Pale blotches over brown, and a light edge to the tail.
    vec2 q=vec2(x*7.+.7*sin(y*30.),y*22.);
    mark=.62*mask*smoothstep(.45,.95,sin(q.x*2.1+individual)*sin(q.y+1.7*sin(q.x)))+.30*smoothstep(1.06,1.16,x);
  }else if(type>6.5){
    // One dark band behind the head and one before the tail.
    float nape=smoothstep(.215,.235,x+.12*y)*(1.-smoothstep(.285,.31,x+.12*y))*smoothstep(-.06,.02,y);
    float stalk=smoothstep(.76,.79,x)*(1.-smoothstep(.86,.89,x));
    mark=.94*max(nape,stalk);
  }else{
    mark=.82*mask*(1.-smoothstep(.004,.023,abs(line)))+.33*tail;
  }
  float gill=abs(length((uv-vec2(.12,.056))*vec2(.76,1.))-.117);
  float fold=1.-.37*(1.-smoothstep(.002,.013,gill))*smoothstep(.16,.24,x);
  float fleck=.93+.1*fract(individual*.713);
  return mix(body,trim,clamp(mark,0.,1.))*fold*fleck*mix(1.30,.68,smoothstep(-.107,.117,y));
}`
