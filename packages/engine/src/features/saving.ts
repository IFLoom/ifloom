/**
 * Saving: when the game lets the player save. The engine keeps no saves
 * itself (the runner and `saves` do); this is the game's say in it, as
 * `blocked` entries, refused while `when` holds, like a choice's. The view
 * shows it so a UI can grey out its Save button with the reason, and the
 * runner refuses `save` and skips its autosave while it holds.
 *
 * It also holds the game's `checkpoints`: moments in the story the runner
 * saves at by itself, each in a slot of its own, so a "Try again" can go back
 * to one. Nothing in the state says a checkpoint was reached, so a replay
 * is the same with a runner or without.
 */
import type { Blocked, Game } from '../game.ts'
import { reasonOf } from '../strings.ts'
import type { Condition, GameState } from '../types.ts'
import { appended, byId, defineFeature, listWords, mergedById, together } from './feature.ts'

/** The player's leave to save as the player sees it, in `view.saving`. A UI greys out or hides its Save button from it. */
export type SavingView = {
  /** The leave to save, false while one of the game's `saveable` entries holds. */
  allowed: boolean
  /** The reason of the first `saveable` entry that holds. Null when saving is allowed. */
  reason: string | null
  /** The Save button's visibility, false while the entry that holds has `hide`. A UI then leaves Save off the screen rather than greying it out. */
  visible: boolean
}

/**
 * A moment in the story the game declares in `checkpoints`, where the runner saves by itself. The runner writes the save
 * when `when` starts to hold, and the `load` command goes back to it.
 */
export type CheckpointDef = {
  /** The checkpoint's id, which is also the slot its save is written to. The `load` command names it. */
  id: string
  /** The save's name on a load page, with its tokens filled. The save is named as an autosave is if left out. */
  name?: string
  /**
   * The checkpoint's moment. The runner saves after the command that makes the condition hold, and again each time it
   * starts to hold after it didn't.
   */
  when: Condition
}

/** The saving feature's content keys, view and reference, as types. */
export type SavingShape = {
  game: {
    /**
     * The game's reasons to refuse saving, as `blocked` entries refused while their `when` holds. The first entry
     * that holds gives the reason, and saving is always allowed if left out.
     */
    saveable?: Blocked[]
    /** The moments the runner saves at by itself, each in a slot of its own. None if left out. */
    checkpoints?: CheckpointDef[]
  }
  pack: {
    /** The pack's reasons to refuse saving, added after the content's. An entry with the `id` of an earlier one replaces it. */
    saveable?: Blocked[]
    /** The pack's checkpoints. One with the `id` of an earlier one replaces it. */
    checkpoints?: CheckpointDef[]
  }
  view: {
    /** The player's leave to save now, with the reason when it's refused. */
    saving: SavingView
  }
  lists: 'saveable' | 'checkpoint'
  references: {
    /** A reference to a checkpoint the game declares in `checkpoints`, by id. */
    checkpoint: { checkpoint: string }
  }
}

const ALLOWED: SavingView = Object.freeze({ allowed: true, reason: null, visible: true })

/** Returns the player's leave to save in this state, from the game's `saveable`. Saving is allowed when no entry holds. */
export function savingIn(state: GameState, game: Game, holds: (state: GameState, game: Game, condition: Condition | undefined) => boolean): SavingView {
  const entry = game.saveable?.find((blocked) => holds(state, game, blocked.when))
  return entry ? { allowed: false, reason: reasonOf(game, entry.reason), visible: !entry.hide } : ALLOWED
}

/** The saving feature, which refuses saving while a `saveable` entry holds and names the checkpoints to save at. */
export const saving = defineFeature<SavingShape>({
  name: 'saving',
  pack: together<SavingShape['game'], SavingShape['pack']>(
    appended<SavingShape['game'], SavingShape['pack'], Blocked & { id?: string }>(
      'saveable',
      (pack) => pack.saveable,
      (game, list) => {
        game.saveable = list
      },
    ),
    mergedById<SavingShape['game'], SavingShape['pack'], CheckpointDef>(
      { pack: (pack) => pack.checkpoints },
      (game, list) => {
        if (list.length) game.checkpoints = list
      },
      (entry) => entry.id,
      'checkpoint',
    ),
  ),
  content: {
    // Saveable entries are added, each file its own, so none is declared twice.
    saveable: { declares: null, words: listWords('saveable', 'saveable', { reason: true }) },
    checkpoints: { declares: byId('checkpoint'), words: listWords('checkpoints', 'checkpoint', { name: true }) },
  },
  lists: ['saveable', 'checkpoint'],
  check: (game, tools) => {
    ;(game.saveable ?? []).forEach((entry, index) => tools.check({ list: 'saveable', id: String(index) }, 'saveable', [{ when: entry.when }]))
    const list = game.checkpoints ?? []
    tools.twice(
      'checkpoint',
      'checkpoints',
      list.map((entry) => entry.id),
    )
    for (const entry of list) {
      const source = { list: 'checkpoint', id: entry.id } as const
      const where = `checkpoint ${entry.id}`
      if (entry.when === undefined) tools.problem(source, where, 'a checkpoint needs a when, the moment to save at')
      if (entry.id === 'auto') tools.problem(source, where, "'auto' is the autosave's slot, which would write over this one; give the checkpoint another id")
      tools.check(source, where, [{ when: entry.when }, { words: entry.name, field: 'name' }])
    }
  },
  resolve: (game) => {
    const ids = new Set((game.checkpoints ?? []).map((entry) => entry.id))
    return { checkpoint: (ref) => (ids.has(ref.checkpoint) ? [] : [`unknown checkpoint "${ref.checkpoint}"`]) }
  },
  view: (state, game, _shown, cx) => ({ saving: savingIn(state, game, cx.holds) }),
  runner: {
    // The runner refuses `save`, and skips its autosave, while the game's `saveable` refuses saving.
    refusesSave: (state, game, cx) => savingIn(state, game, cx.holds).reason ?? undefined,
    reached: (before, after, game, cx) =>
      (game.checkpoints ?? [])
        .filter((entry) => cx.holds(after, game, entry.when) && !(before && cx.holds(before, game, entry.when)))
        .map((entry) => ({ slot: entry.id, ...(entry.name !== undefined ? { name: cx.fillTokens(after, game, entry.name) } : {}) })),
  },
})
