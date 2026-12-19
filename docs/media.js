// The standalone edition substitutes object URLs for packaged assets.
export const asset = (path) => globalThis.oneBreathFiles?.[path] ?? path
