import type { RunnerSnapshot } from '@ifloom/engine'
// add and drawChoices, as in the vanilla template's src/main.ts.
import { add, drawChoices } from './runner.ts'

/** Each listed kind, with its entities the stats the player can see on each and the actions on it. */
export function drawEntities(parent: HTMLElement, { view }: RunnerSnapshot): void {
  for (const kind of view.entities) {
    if (!kind.entries.length) continue
    add(parent, 'h3', kind.plural)
    const list = add(parent, 'ul', '', 'entities')
    for (const entity of kind.entries) {
      const row = add(list, 'li', entity.name)
      row.dataset.entity = entity.ref
      // A kind's flags, such as { met: true }, to split or style the list by.
      for (const [flag, holds] of Object.entries(entity.flags)) if (holds) row.classList.add(flag)
      for (const stat of entity.stats) add(row, 'span', `${stat.label} ${stat.text}`, 'stat')
      // What the player can do to this one, such as giving them a raise.
      if (entity.actions.length) drawChoices(add(row, 'div', '', 'choices'), entity.actions)
    }
  }
}
