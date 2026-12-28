// One graphics policy per document, shared by the game, films and shop.
// A failed WebGL request should never downgrade a saved profile or another tab.
let reduced = false
const lost = new WeakSet<HTMLCanvasElement>()
export const lightGraphics = () => reduced
export const retiredCanvas = (canvas: HTMLCanvasElement) => lost.has(canvas)

export function retireCanvas(canvas: HTMLCanvasElement) {
  lost.add(canvas)
  reduced = true
}

// Ask on the actual game canvas. A separate feature probe could consume the
// very last context on the device. Three gets the same context on this canvas.
export function openCanvas(create = () => document.createElement('canvas')) {
  const canvas = create()
  const options: WebGLContextAttributes = {
    alpha: true, antialias: !reduced, powerPreference: reduced ? 'default' : 'high-performance',
  }
  let gl: WebGL2RenderingContext | null = null
  try {
    gl = canvas.getContext('webgl2', options)
  } catch {
    // Some privacy configurations throw instead of returning null.
  }
  if (!gl || gl.isContextLost()) {
    if (reduced) throw Error('WebGL 2 could not start with lighter graphics.')
    reduced = true
    return openCanvas(create)
  }
  canvas.addEventListener('webglcontextlost', () => retireCanvas(canvas), { once: true })
  return { canvas, antialias: options.antialias, powerPreference: options.powerPreference }
}

export function graphicsDetails(stopped: boolean) {
  // No renderer identifier, full user agent, account details or network report.
  const reason = stopped ? 'WebGL 2 context lost' : 'WebGL 2 could not start'
  const resolution = window.innerWidth + ' × ' + window.innerHeight + ' at ' + window.devicePixelRatio + '×'
  return '<details class="graphicsReport"><summary>Technical details</summary><p>' +
    reason + ' · ' + resolution + '</p><p>' +
    (stopped ? 'Retry starts a new view with fewer effects and a smaller drawing buffer.' :
      'The browser declined a WebGL 2 view even with reduced settings. Check whether graphics acceleration is available, or try a different browser.') +
    '</p></details>'
}
