import { expect, test } from 'bun:test'

// Each simulation has its own clock, DOM stand-ins and Three.js caches.
// Run them in separate Bun processes, just like a single "bun qa/…" run.
export function suite(cases: readonly string[]) {
  for (const spec of cases) {
    const [name, ...flags] = spec.split(' ')
    test(spec, async () => {
      const proc = Bun.spawn([process.execPath, import.meta.dir + '/' + name + '.ts', ...flags], {
        cwd: import.meta.dir + '/..',
        stdout: 'inherit',
        stderr: 'inherit',
      })
      expect(await proc.exited).toBe(0)
    }, 180_000)
  }
}
