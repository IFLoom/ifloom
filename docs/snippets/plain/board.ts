import type { RunnerSnapshot } from '@ifloom/engine'
// add, as in the vanilla template's src/main.ts.
import { add } from './runner.ts'

const SVG = 'http://www.w3.org/2000/svg'

/** The staff and the dishes round a circle, a line from each to what they cook, and the same in words. */
export function drawBoard(parent: HTMLElement, { view }: RunnerSnapshot): void {
  const cards = view.entities.filter((kind) => ['staff', 'dish'].includes(kind.id)).flatMap((kind) => kind.entries)
  const at = new Map(
    cards.map((card, n) => {
      const angle = (n / cards.length) * 2 * Math.PI
      return [card.ref, { x: 50 + 35 * Math.sin(angle), y: 50 - 35 * Math.cos(angle) }]
    }),
  )
  const board = document.createElementNS(SVG, 'svg')
  board.setAttribute('viewBox', '0 0 100 100')
  board.setAttribute('aria-hidden', 'true')
  parent.append(board)
  const list = add(parent, 'ul')
  for (const card of cards) {
    for (const link of card.links) {
      for (const far of link.entries) {
        const [from, to] = [at.get(card.ref)!, at.get(far.ref)]
        if (!to) continue
        const line = document.createElementNS(SVG, 'line')
        for (const [name, value] of Object.entries({ x1: from.x, y1: from.y, x2: to.x, y2: to.y })) line.setAttribute(name, String(value))
        line.setAttribute('stroke', 'currentColor')
        board.append(line)
        add(list, 'li', `${card.name} · ${link.label}: ${far.name} ${far.stats.map((stat) => stat.text).join(', ')}`)
      }
    }
  }
  // The names go on last, over the lines.
  for (const card of cards) {
    const name = document.createElementNS(SVG, 'text')
    name.setAttribute('x', String(at.get(card.ref)!.x))
    name.setAttribute('y', String(at.get(card.ref)!.y))
    name.setAttribute('text-anchor', 'middle')
    name.setAttribute('font-size', '4')
    name.textContent = card.name
    board.append(name)
  }
}
