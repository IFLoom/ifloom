import type { RenderedChoice } from '@ifloom/engine'
import type {} from '../hints.ts'

/** Some of the room's actions, under one heading, or under none. */
export type ActionGroup = { id: string | undefined; actions: RenderedChoice[] }

/** The actions by their `ui.group`: those with none first, then each group where its first action comes. */
export function groupActions(actions: readonly RenderedChoice[]): ActionGroup[] {
  const groups = new Map<string | undefined, RenderedChoice[]>([[undefined, []]])
  for (const action of actions) {
    const id = action.ui?.group
    const group = groups.get(id)
    if (group) group.push(action)
    else groups.set(id, [action])
  }
  return [...groups].filter(([, list]) => list.length).map(([id, list]) => ({ id, actions: list }))
}
