// The standalone edition substitutes object URLs for packaged assets.
declare global {
  var oneBreathFiles: Record<string, string> | undefined
}
export const asset = (path: string): string => globalThis.oneBreathFiles?.[path] ?? path
