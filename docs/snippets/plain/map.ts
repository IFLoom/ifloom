import type { RunnerSnapshot } from '@ifloom/engine'
// add and drawChoices, as in the vanilla template's src/main.ts.
import { add, drawChoices } from './runner.ts'

const SVG = 'http://www.w3.org/2000/svg'
/** The region the player has chosen: your UI's to remember, never the save's. */
let chosen = ''

/** Each street as a region of a map, deeper the more regulars it has, and the chosen one's buttons under it. */
export function drawMap(parent: HTMLElement, { view }: RunnerSnapshot): void {
  const streets = view.entities.find((kind) => kind.id === 'street')?.entries ?? []
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  const card = document.createElement('div')
  parent.append(svg, card)
  const drawCard = () => {
    card.replaceChildren()
    const street = streets.find((entry) => entry.ref === chosen)
    if (!street) return
    add(card, 'h3', street.name)
    for (const stat of street.stats) add(card, 'p', `${stat.label} ${stat.text}`)
    drawChoices(add(card, 'div', '', 'choices'), street.actions)
  }
  for (const street of streets) {
    // The hint is as content wrote it, so check it's an outline before using it.
    const outline: unknown = street.ui?.region
    if (typeof outline !== 'string') continue
    const regulars = street.stats.find((stat) => stat.key === 'regulars')
    const share = regulars ? (regulars.value - regulars.min) / (regulars.max - regulars.min) : 0
    const region = document.createElementNS(SVG, 'path')
    region.setAttribute('d', outline)
    region.setAttribute('fill', `rgb(40 90 60 / ${0.15 + share * 0.85})`)
    region.setAttribute('stroke', 'currentColor')
    region.setAttribute('vector-effect', 'non-scaling-stroke')
    // A button for the keyboard and a screen reader too, which says what the colour does.
    region.setAttribute('role', 'button')
    region.setAttribute('tabindex', '0')
    region.setAttribute('aria-label', regulars ? `${street.name}: ${regulars.label} ${regulars.text}` : street.name)
    const choose = () => {
      chosen = street.ref
      drawCard()
    }
    region.addEventListener('click', choose)
    region.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') choose()
    })
    svg.append(region)
  }
  drawCard()
}
