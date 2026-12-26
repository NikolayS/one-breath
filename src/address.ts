// Where the game lives. It is shown small, wherever a picture or a page of the
// game can travel without the browser's address bar.
export const siteName = 'freediver.dev'
export const homepage = 'https://' + siteName + '/'

/** The address in the lower right corner of a picture. */
export function sign(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const size = Math.max(12, Math.min(.022 * Math.max(width, height), .034 * Math.min(width, height)))
  ctx.save()
  ctx.font = '700 ' + size + 'px Manrope, Arial, sans-serif'
  ctx.textAlign = 'right'
  // A soft edge keeps white letters legible over foam and sand.
  ctx.shadowColor = 'rgba(1, 20, 36, .75)'
  ctx.shadowBlur = .4 * size
  ctx.fillStyle = 'rgba(255, 255, 255, .86)'
  ctx.fillText(siteName, width - size, height - size)
  ctx.restore()
}
/** A copy of what a canvas shows now, with the address on it. */
export function signedCopy(source: HTMLCanvasElement) {
  const copy = document.createElement('canvas')
  copy.width = source.width
  copy.height = source.height
  const ctx = copy.getContext('2d', { alpha: false })!
  ctx.drawImage(source, 0, 0)
  sign(ctx, copy.width, copy.height)
  return copy
}
