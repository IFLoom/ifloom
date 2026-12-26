import type { RunnerSnapshot } from '@ifloom/engine'
// add, as in the vanilla template's src/main.ts.
import { add } from './runner.ts'

/** What happened, newest first, with each date once above what was written then. */
export function drawJournal(parent: HTMLElement, { view }: RunnerSnapshot): void {
  const journal = view.plugins.journal
  if (!journal) return
  add(parent, 'h3', 'Journal')
  let when = ''
  for (const entry of journal.entries) {
    if (entry.when !== when) add(parent, 'h4', entry.when)
    when = entry.when
    if (entry.title) add(parent, 'strong', entry.title)
    add(parent, 'p', entry.text)
  }
}
