import { resolve } from 'node:path'

export const root = resolve(import.meta.dir, '..')
export const entries = {
  game: 'src/app.ts',
  guide: 'src/guide/main.ts',
} as const

// One self-contained browser module per page. file:// builds use the
// same compiler and the same entry points as the hosted game.
export async function bundle(entry: string, minify = true): Promise<string> {
  const result = await Bun.build({
    entrypoints: [resolve(root, entry)],
    target: 'browser',
    format: 'esm',
    splitting: false,
    minify,
    throw: false,
  })
  if (!result.success) throw new AggregateError(result.logs, 'Failed to build ' + entry)
  if (result.outputs.length !== 1) throw Error('Expected a single module for ' + entry)
  return result.outputs[0].text()
}
