import { vedraCard } from './assets/es-vedra.ts'
// The standalone edition substitutes object URLs for packaged assets.
declare global {
  var oneBreathFiles: Record<string, string> | undefined
}
// Pictures rendered from the game itself and kept in the program.
const embedded: Record<string, string> = { 'assets/es-vedra.webp': vedraCard }
export const asset = (path: string): string => globalThis.oneBreathFiles?.[path] ?? embedded[path] ?? path
