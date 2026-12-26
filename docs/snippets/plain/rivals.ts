import type { RunnerSnapshot } from '@ifloom/engine'
// add, as in the vanilla template's src/main.ts.
import { add } from './runner.ts'

/** What the rivals did as the last turn ended, as far as the player knows. */
export function drawRivals(parent: HTMLElement, { view }: RunnerSnapshot): void {
  const moves = view.plugins.rivals?.last ?? []
  if (!moves.length) return
  add(parent, 'h3', 'Meanwhile')
  for (const move of moves) add(parent, 'p', move.text)
}
