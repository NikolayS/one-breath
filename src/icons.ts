const paths = {
  rings: '<ellipse cx="11" cy="15" rx="9" ry="4"/><path d="M6 15q2-2 7-1.5"/><circle cx="17" cy="5" r="2.5"/><circle cx="7" cy="7" r="1.3"/>',
  speed: '<path d="M2 4v16h20M5 14l4-6 4 5 4-9 5 6"/>',
  pulse: '<path d="M3 11C-1 3 8 1 12 6c4-5 13-3 9 5M5 15l7 6 7-6"/><path d="M2 12h6l2-3 3 6 2-3h7"/>',
  lungs: '<path d="M12 2v8m0 0-5 5m5-5 5 5M9 7C6 5 2 13 2 19c0 4 7 1 7-1v-3m6-8c3-2 7 6 7 12 0 4-7 1-7-1v-3"/>',
  link: '<path d="M10 14l4-4M8.6 9.8l-3.1 3.1a4.1 4.1 0 0 0 5.8 5.8l3-3m1.1-1.5 3.1-3.1a4.1 4.1 0 0 0-5.8-5.8l-3 3"/>',
  weather: '<path d="M4 12a4 4 0 0 1 4-4 5.5 5.5 0 0 1 10 1.5 3.6 3.6 0 0 1 .8 7.1"/><path d="M2 16h10a2.4 2.4 0 1 0-2.2-3.4M5 19h9a2 2 0 1 1-1.8 2.8"/>',
  bag: '<path d="M4 7h16l1 14H3L4 7Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 4.7Q6 2 8.5 3.6L21 11q1.6 1 0 2L8.5 20.4Q6 22 6 19.3Z"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.65"/>',
  depth: '<path d="M2 5q2-2 5 0t5 0 5 0 5 0M12 9v12m-5-5 5 5 5-5"/>',
  water: '<path d="M2 6q2-2 5 0t5 0 5 0 5 0M2 12q2-2 5 0t5 0 5 0 5 0M2 18q2-2 5 0t5 0 5 0 5 0"/>',
  thermo:
    '<path d="M9 4a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 10v7m6-12h2m-2 4h1.5"/><circle cx="12" cy="17" r="1" fill="currentColor"/>',
  eye: '<path d="M1.5 12Q12-3 22.5 12q-10.5 15-21 0Z"/><circle cx="12" cy="12" r="3"/>',
  sliders:
    '<path d="M2 7h4m5 0h11M2 17h11m5 0h4"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3Zm14 1 5 5m0-5-5 5"/>',
  sound: '<path d="M2 9h4l5-4v14l-5-4H2Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  resumeSound: '<path d="M2 9h4l5-4v14l-5-4H2Z"/><path fill="currentColor" stroke="none" d="M15 6.5 23 12l-8 5.5Z"/>',
  settings:
    '<path d="m10 2-.6 2.2-2 .9-2-.9-2.7 4 1.8 1.7-.1 3.3-2 1.9 2.8 4.4 2.3-.8 1.9 1 .6 2.3h4l.6-2.3 1.9-1 2.3.8 2.8-4.4-2-1.9-.1-3.3 1.8-1.7-2.7-4-2 .9-2-.9L14 2Z"/><circle cx="12" cy="12" r="3.3"/>',
  credits:
    '<g stroke="#ffda78"><circle cx="12" cy="12" r="10" fill="#e6a23c"/><circle cx="12" cy="12" r="7" fill="#c78c28" stroke-width="1"/><path fill="#ffe994" stroke="none" d="m12 6 4.3 8-4.3 3.5L7.7 14Z"/></g>',
  help: '<circle cx="12" cy="12" r="9.7"/><path d="M9.3 9a2.8 2.8 0 1 1 4.2 2.4Q12 12.2 12 13.7m0 3.3h.01"/>',
  full: '<path d="M8 3H3v5m0 8v5h5m8 0h5v-5m0-8V3h-5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  check: '<path d="m4 12 5.5 5.5L20 6"/>',
  menu: '<path d="M2 6h20M2 12h20M2 18h20"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  broadcast:
    '<circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16"/>',
  camera: '<path d="M2 8h4l2-3h8l2 3h4v12H2Z"/><circle cx="12" cy="13" r="4"/>',
  goal: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 6 6"/>',
  book: '<path d="M12 6Q7 2 2 5v15q5-3 10 0 5-3 10 0V5Q17 2 12 6v14"/>',
  trophy: '<path d="M7 3h10v6q0 7-5 7T7 9ZM7 5H3q0 7 4 7m10-7h4q0 7-4 7m-5 4v5m-4 0h8"/>',
  clock: '<circle cx="12" cy="13" r="8.5"/><path d="M9 1h6m-3 0v3m0 5v5l3 2"/>',
  suit: '<path d="M8 3 3 7l2 4 2-1v11h4l1-6 1 6h4V10l2 1 2-4-5-4-2 2h-4Z"/>',
  fin: '<path d="m6 19 3-6 5-11 7 4-9 11-2.5 4Q4 24 6 19Zm3-6 4 2"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  rotate: '<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/>',
}
export function icon(key, size = 22) {
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">' +
    (paths[key] || '') +
    '</svg>'
  )
}
export const hydrate = () =>
  document.querySelectorAll<HTMLElement>('i[data-icon]').forEach((i) => (i.outerHTML = icon(i.dataset.icon)))
