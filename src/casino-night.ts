// The Casino on Catalina after dark, for the card in Explore. The night is
// drawn over the photograph of the place in its own coordinates: a dark
// grade, floodlight on the walls, lamps in the arcade and the houses, the
// moon, and what the harbour gives back of it all.

// The arches of the ballroom floor: middle, half width and crown.
const arches = [[732, 6, 284], [746, 7, 281], [763, 9, 278], [794, 11, 274], [817, 12, 272], [851, 14, 269], [882, 14, 267], [924, 16, 265],
  [957, 16, 264], [1000, 17, 262], [1036, 17, 262], [1079, 18, 261], [1115, 17, 261], [1160, 17, 262], [1197, 16, 263], [1239, 16, 264], [1272, 14, 266],
  [1305, 13, 268], [1331, 12, 270], [1360, 10, 273], [1381, 9, 275], [1402, 7, 278], [1418, 6, 281], [1431, 5, 284]]
const arch = ([x, half, top]: number[]) => {
  const foot = 316 + .00006 * (x - 1080) ** 2
  return `M${x - half} ${foot.toFixed(0)}V${top + half}a${half} ${half} 0 0 1 ${2 * half} 0V${foot.toFixed(0)}z`
}
const spots = (list: number[][], w: number, h: number) => list.map(([x, y]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('')
// Rooms with somebody at home, on the slope and along the harbour.
const homes = [[288, 296], [306, 296], [128, 350], [158, 344], [196, 342], [242, 362], [246, 378], [306, 358], [326, 372], [336, 328], [362, 328], [38, 392], [60, 410],
  [182, 540], [214, 544], [246, 540], [340, 518], [366, 538], [384, 520], [312, 492], [232, 468], [1514, 188], [1586, 184], [1602, 194]]
const stars = Array.from({ length: 60 }, (_, i) => [240 + 1690 * ((i * .754878) % 1), -174 + 190 * (((i * .56984) % 1) ** 1.2), 1 + (i * 7 % 5) ** 2 * .1])
  .filter(([x, y]) => Math.hypot(x - 1320, y + 78) > 80)
// The swell breaks the reflection of the walls into short strokes.
const ripples = Array.from({ length: 120 }, (_, i) => {
  const y = 616 + 100 * (i / 120) ** 1.25, side = ((i * .618034) % 1 - .5) * (680 - 2.2 * (y - 616)), w = 26 + (i * 47) % 60
  return `M${(1080 + side - w / 2).toFixed(0)} ${y.toFixed(1)}h${w}l-9 ${(1.6 + (y - 616) / 26).toFixed(1)}h-${w - 18}z`
}).join('')
const wall = 'M716 268Q1080 214 1444 272L1444 368L1420 396V572H736V396L716 372Z'

export const casinoNight = (photo: string) => `<svg class="surveyPhoto" viewBox="235 -180 1690 890" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The Casino at night, with its arcade lit">
<defs>
<filter id="cnDark" color-interpolation-filters="sRGB"><feColorMatrix values=".11 .02 -.02 0 0 .06 .10 .01 0 0 .02 .08 .17 0 .03 0 0 0 1 0"/></filter>
<filter id="cnFlood" color-interpolation-filters="sRGB"><feColorMatrix values=".80 .22 0 0 -.10 .52 .22 0 0 -.12 .20 .16 .06 0 -.08 0 0 0 1 0"/></filter>
<filter id="cnGlow" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="13"/></filter>
<filter id="cnSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
<linearGradient id="cnUp" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#777"/><stop offset=".74" stop-color="#bbb"/><stop offset="1" stop-color="#555"/></linearGradient>
<linearGradient id="cnLamp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset="1" stop-color="#ff9f3e"/></linearGradient>
<linearGradient id="cnSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040a1c"/><stop offset="1" stop-color="#0c1c3a"/></linearGradient>
<filter id="cnWave" x="-5%" y="-10%" width="110%" height="120%"><feGaussianBlur stdDeviation="3 1.1"/></filter>
<mask id="cnWall" maskUnits="userSpaceOnUse" x="700" y="200" width="760" height="380"><path d="${wall}" fill="url(#cnUp)"/></mask>
</defs>
<rect x="0" y="-180" width="2172" height="904" fill="url(#cnSky)"/>
<image href="${photo}" width="2172" height="724" filter="url(#cnDark)"/>
<rect x="0" y="-180" width="2172" height="184" fill="url(#cnSky)"/>
<path fill="#dbe7ff" d="${stars.map(([x, y, r]) => `M${(x - r).toFixed(0)} ${y.toFixed(0)}a${r} ${r} 0 1 0 ${(2 * r).toFixed(1)} 0a${r} ${r} 0 1 0 -${(2 * r).toFixed(1)} 0`).join('')}"/>
<circle cx="1320" cy="-78" r="74" fill="#9fc0ff" opacity=".16" filter="url(#cnGlow)"/><circle cx="1320" cy="-78" r="30" fill="#f3f1e2"/>
<image href="${photo}" width="2172" height="724" filter="url(#cnFlood)" mask="url(#cnWall)"/>
<path d="${arches.map(arch).join('')}" fill="#ffab4a" opacity=".85" filter="url(#cnGlow)"/>
<path d="${arches.map(arch).join('')}" fill="url(#cnLamp)" opacity=".92"/>
<path d="M1064 118V98a6 6 0 0 1 12 0v20zM1082 118V96a6 6 0 0 1 12 0v22zM1100 118V98a6 6 0 0 1 12 0v20z" fill="#ffdf9a"/><circle cx="1088" cy="106" r="42" fill="#ffb861" opacity=".34" filter="url(#cnGlow)"/>
<path d="${spots(homes, 9, 9)}" fill="#ffb861" filter="url(#cnSoft)"/><path d="${spots(homes, 8, 8)}" fill="#ffd489"/>
<path d="${ripples}" fill="#ffb45c" opacity=".55" filter="url(#cnWave)"/>
</svg>`
