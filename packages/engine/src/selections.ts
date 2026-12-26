/**
 * Selections for a plugin whose content has one of its own, such as whom a project can take: the entities it picks,
 * content bound to one of them, and what the checker reads. The feature's versions are in `features/entities.ts`.
 */
import { featureContext } from './core.ts'
import type { EntityRef } from './entities.ts'
import * as entities from './features/entities.ts'
import type { Select } from './features/entities.ts'
import type { Game } from './game.ts'
import type { Reference } from './references.ts'
import type { GameState } from './types.ts'

const asSelect = (select: string | Select): Select => (typeof select === 'string' ? { of: select } : select)

/**
 * Returns the entities a selection picks now, a kind's id or a `Select`, in the game's order or the selection's own.
 * A plugin calls it for a selection in its own content.
 */
export function selectedEntities(state: GameState, game: Game, select: string | Select): EntityRef[] {
  return entities.selected(state, game, asSelect(select), featureContext())
}

/**
 * Returns true when a selection picks this entity now.
 *
 * It costs less than looking for the entity in `selectedEntities`, since the others are looked at only when the
 * selection orders or takes.
 */
export function isSelected(state: GameState, game: Game, select: string | Select, ref: EntityRef): boolean {
  return entities.selects(state, game, asSelect(select), ref, featureContext())
}

/**
 * Returns content bound to one entity a selection picked, with it in place of `'$'` and of the `$name` the selection's
 * `as` gives.
 *
 * A `$name` in words the player reads becomes the entity's name. Inside a selection of the content's own, under `each`,
 * `count` or `over`, `'$'` stays that selection's, and the `$name` still reaches in.
 */
export function bindSelected<T>(state: GameState, game: Game, value: T, select: string | Select, ref: EntityRef): T {
  return entities.boundTo(value, asSelect(select), ref, state, game, featureContext())
}

/**
 * Returns content bound to any entity a selection could pick, `kind:*`, for the content checker. A plugin's
 * `references` calls it before naming what the content names.
 */
export function bindAnySelected<T>(value: T, select: string | Select): T {
  return entities.boundToAny(value, asSelect(select))
}

/** Returns the references a selection in a plugin's content makes, its kind, trait and link and what its conditions and amounts name. */
export function selectionReferences(select: string | Select): Reference[] {
  return entities.selectReferences(asSelect(select))
}
