import { clock, events, pretty } from './engine.ts'

// Points as in the AIDA rules (version 17.4, 10.5 and 10.9). Only full metres
// and seconds count. What is missing from the announcement comes off at the
// same rate, and a depth dive without its tag loses one more point.
type Result = { code: string, target: number, reached: number, card: string, tag: boolean, faults: number }
export type Score = { full: number, tag: boolean, faults: number }
const unit = (code: string) => code === 'STA' ? .2 : events[code].pool ? .5 : 1
const round = (points: number) => Math.round(10 * points) / 10
export function scoreDive({ code, target, reached, card, tag, faults }: Result) {
  const full = Math.min(target, Math.floor(reached + .001)), noTag = !events[code].pool && !tag
  const points = unit(code) * (2 * full - target) - Number(noTag) - faults
  return { points: card === 'red' ? 0 : Math.max(0, round(points)), score: { full, tag: !noTag, faults } as Score }
}

// The same sum for the player. Cards from before it was kept show the total.
export function scoreLines(log: { code: string, target: number, card: string, points: number, score?: Score }): [string, number][] {
  const { code, target, card, points, score } = log
  if (!score) return []
  if (card === 'red') return [['Red card', 0], ['Points', 0]]
  const { full, tag, faults } = score, each = unit(code), missing = target - full, sta = code === 'STA'
  const rate = each === 1 ? 'one point each' : sta ? '0.2 points a second' : 'half a point each'
  const lines: [string, number][] = [[sta ? clock(full) + ' held, ' + rate :
    missing ? full + ' full metres' + (each === 1 ? '' : ', ' + rate) : pretty(code, full) + ', ' + rate, round(each * full)]]
  if (missing) lines.push([(sta ? clock(missing) : missing + ' m') + ' short of ' + pretty(code, target), -round(each * missing)])
  if (!tag) lines.push(['No tag', -1])
  if (faults) lines.push([sta ? 'Missed judge check' : 'Pressure limit exceeded', -faults])
  const sum = lines.reduce((total, [, n]) => total + n, 0)
  return [...lines, [sum < 0 ? 'Points, never below zero' : 'Points', points]]
}
