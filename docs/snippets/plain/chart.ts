import type { RunnerSnapshot } from '@ifloom/engine'
// add, as in the vanilla template's src/main.ts.
import { add } from './runner.ts'

const SVG = 'http://www.w3.org/2000/svg'

/** A stat's past turns and its value now as a line, with what it did in words for everyone. */
export function drawChart(parent: HTMLElement, { view }: RunnerSnapshot, id: string): void {
  const stat = view.statsById[id]
  // A stat with no `history` in content has none here either.
  if (!stat?.history?.length) return
  const values = [...stat.history, stat.value]
  const low = Math.min(...values)
  const spread = Math.max(...values) - low || 1
  const points = values.map((value, at) => `${(at / (values.length - 1)) * 100},${100 - ((value - low) / spread) * 100}`)
  add(parent, 'p', `${stat.label} ${stat.text}, from ${values[0]} ${values.length - 1} turns ago`)
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  // Stretched to its box, with the line kept the same width.
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('aria-hidden', 'true')
  const line = document.createElementNS(SVG, 'polyline')
  line.setAttribute('points', points.join(' '))
  line.setAttribute('fill', 'none')
  line.setAttribute('stroke', 'currentColor')
  line.setAttribute('stroke-width', '2')
  line.setAttribute('vector-effect', 'non-scaling-stroke')
  svg.append(line)
  parent.append(svg)
}
