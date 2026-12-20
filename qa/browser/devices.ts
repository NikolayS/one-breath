// Same game and controls as production. Keep the frame dimensions in CSS
// pixels so keyboard, pointer capture and wrapping can be checked together.
for (const [width, height] of [
  [390, 679],
  [320, 568],
  [430, 780],
]) {
  const screen = document.createElement('iframe')
  screen.width = String(width)
  screen.height = String(height)
  screen.title = width + ' × ' + height
  screen.src = '../docs/' + (location.hash || '#float-2')
  document.querySelector('main').append(screen)
}
