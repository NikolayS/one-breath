import { existsSync } from 'node:fs'
import { asset } from '../src/media.ts'

// A picture ships as a file on Pages or embedded in the program itself.
export function packaged(name: string) {
  const path = 'assets/' + name + '.webp', url = asset(path)
  if (url === path) return existsSync(new URL('../docs/' + path, import.meta.url))
  const [head, body = ''] = url.split(','), bytes = Buffer.from(body, 'base64')
  return head === 'data:image/webp;base64' && bytes.subarray(0, 4).toString() === 'RIFF' &&
    bytes.readUInt32LE(4) + 8 === bytes.length && bytes.subarray(8, 12).toString() === 'WEBP'
}
