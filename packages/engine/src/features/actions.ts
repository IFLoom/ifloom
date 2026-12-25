/**
 * Actions: what the player can do, as buttons. The game's own are content's
 * `actions`, offered in every room while no scene is open; a plugin's are its
 * buttons (a place's) or answered by its `action` (an app's). One with a
 * cost, effects or `once` is run by the `action` command, by its id.
 */
import { reasonOf, stringOf } from '../strings.ts'
import { bothOf } from './phrases.ts'
import type { ActionDef, Blocked, Game, Once, Reason } from '../game.ts'
import type { Command, Condition, Effect, GameState } from '../types.ts'
import { commandOf } from '../calls.ts'
import type { Reference } from '../references.ts'
import { byId, defineFeature, listWords, mergedById, type CommandContext, type FeatureContext } from './feature.ts'
import { lockedBy } from './locks.ts'
import { clampStat, keptValue, lackingLine, payable, statOf } from './stats.ts'

/** A cost a choice or an action declares in its `cost`, the stats it spends. The engine refuses it while the player has too little of one. */
export type ActionCost = {
  /** The stats the cost spends, by id, in the order the button lists them. */
  stats?: Record<string, number>
  /** The refusal lines by stat id, used in place of the stat's own line when the player has too little. */
  reasons?: Record<string, string>
}

/** The actions feature's command, content key and reference, as types. */
export type ActionsShape = {
  commands: {
    /**
     * A command that does an action by its id. That's the game's id (`{ type: 'action', id: 'wait' }`), or a
     * plugin's with the plugin's id in front (`'places/coffee'`).
     */
    action: { type: 'action'; id: string }
  }
  game: {
    /**
     * The game's actions, by id. None if left out.
     *
     * An action with a `label` is a button in the room while no scene is open, and one with no label is done only by
     * `{ type: 'action', id }`.
     */
    actions?: ActionDef[]
  }
  pack: {
    /** The pack's actions, by id. A later pack's action replaces an earlier one with the same id. */
    actions?: ActionDef[]
  }
  lists: 'action'
  references: {
    /** A reference to the action an `action` command does, by its id. */
    action: { action: string }
  }
}

/**
 * Returns a `blocked` entry written the other way round, refused with `reason` unless `when` holds. For example
 * `need('Not on an empty stomach.', { stat: 'energy', gte: 2 })`.
 */
export function need(reason: Reason, when: Condition): Blocked {
  return { when: { not: when }, reason }
}

/** Returns true when the action's button sends `{ type: 'action' }`, and false when it sends only the action's command. */
export function runsAsAction(action: ActionDef): boolean {
  return Boolean(action.effects?.length || action.cost || action.once || !action.command)
}

/** The state with an action counted in `chosen` under its id, on this turn: how its `once` knows. */
function countedOnce(state: GameState, id: string): GameState {
  const was = state.chosen?.[id]
  const times = was ? { n: was.n + 1, first: was.first, last: state.turn } : { n: 1, first: state.turn, last: state.turn }
  return { ...state, chosen: { ...state.chosen, [id]: times } }
}

/**
 * Returns true when a choice's or an action's `once` is spent. `state.chosen` counts it under `key`, an action's id
 * or a choice's `<scene>#<id>`.
 *
 * A `once` per game is spent after the first time, and one per turn is spent for the rest of that turn. With no `once`
 * it's never spent.
 */
export function onceSpent(state: GameState, key: string, once: Once | undefined): boolean {
  const chosen = state.chosen?.[key]
  if (!once || !chosen) return false
  return once.per === 'game' ? chosen.n > 0 : chosen.last === state.turn
}

/**
 * Returns the reason the player can't do this action now. Undefined when they can, and `id` is the id the `action`
 * command names it by.
 *
 * @remarks
 * The checks run in the order the player would notice them: an open scene, its `when`, a lock, its own `blocked`,
 * its `once`, then the command it sends. The engine checks the cost after these, with the sent command's.
 */
export function actionBlocked(
  state: GameState,
  game: Game,
  action: ActionDef,
  cx: FeatureContext & Partial<CommandContext>,
  id = action.id,
): string | undefined {
  if (state.sceneId) return stringOf(game, 'finishFirst')
  if (!cx.holds(state, game, action.when)) return stringOf(game, 'notOnOffer')
  const locked = lockedBy(state, game, { type: 'action', id }, cx)
  if (locked) return locked
  for (const entry of action.blocked ?? []) {
    if (cx.holds(state, game, entry.when)) return reasonOf(game, entry.reason)
  }
  if (onceSpent(state, id, action.once)) return reasonOf(game, action.once!.reason ?? { string: 'done' })
  if (action.command && commandOf(action.command).type === 'choose') return stringOf(game, 'notOnOffer')
  const sends = sent(action, id)
  return sends && cx.whyNotCommand ? deeper(() => cx.whyNotCommand!(state, game, sends)) : undefined
}

/** Returns the reason a cost can't be paid now, for the first stat it can't all be taken from. Undefined when it can be paid. */
export function costRefusal(state: GameState, game: Game, cost: ActionCost | undefined, cx: FeatureContext): string | undefined {
  for (const [stat, amount] of Object.entries(cost?.stats ?? {})) {
    if (amount > 0 && payable(state, game, stat, cx) < amount) {
      return cost?.reasons?.[stat] ?? lackingLine(game, stat, amount)
    }
  }
  return undefined
}

/** Returns the state with a cost paid, each stat clamped to its range. A derived stat is never written. */
export function payCost(state: GameState, game: Game, cost: ActionCost, cx: FeatureContext): GameState {
  let next = state
  for (const [id, amount] of Object.entries(cost.stats ?? {})) {
    // A derived stat is never written; the loader reports one spent.
    if (!amount || statOf(game, id)?.derive !== undefined) continue
    const value = clampStat(next, game, id, keptValue(next, game, id) - amount, cx)
    next = { ...next, stats: { ...next.stats, [id]: value } }
  }
  return next
}

/** Returns two costs as one, each stat's amounts added up. The first's stats are listed first, and its reasons win. */
export function addCosts(first: ActionCost | undefined, second: ActionCost | undefined): ActionCost {
  const stats = { ...first?.stats }
  for (const [id, amount] of Object.entries(second?.stats ?? {})) stats[id] = (stats[id] ?? 0) + amount
  return { stats, reasons: { ...second?.reasons, ...first?.reasons } }
}

/** Returns a cost as the stat effects it applies, so guards, prices and locks see it. */
export const costEffects = (cost: ActionCost | undefined): Effect[] =>
  Object.entries(cost?.stats ?? {})
    .filter(([, amount]) => amount)
    .map(([stat, amount]): Effect => ({ stat, by: -amount }))

/**
 * The command an action sends, if it sends one that isn't a choice, nor the
 * action itself, nor another action while actions are already that deep in
 * each other: ten deep is a loop, not a design.
 */
const sent = (action: ActionDef, id: string): Command | undefined => {
  const command = action.command && commandOf(action.command)
  if (!command || command.type === 'choose') return undefined
  if (command.type === 'action' && (command.id === id || depth >= 10)) return undefined
  return command
}

/** How deep actions are running each other's commands. */
let depth = 0

/** `fn`, one action deeper. */
function deeper<T>(fn: () => T): T {
  depth += 1
  try {
    return fn()
  } finally {
    depth -= 1
  }
}

/** The actions feature, which runs the `action` command. */
export const actions = defineFeature<ActionsShape>({
  name: 'actions',
  commands: {
    action: {
      whyNot: (state, command, game, cx) => {
        const action = cx.actionOf(state, game, command.id)
        if (!action) return stringOf(game, 'noSuchAction')
        return actionBlocked(state, game, action, cx, command.id)
      },
      // Its cost is taken already. Counted first when it's once a turn, then its command, then its effects.
      run: (state, command, game, cx) => {
        // As it was offered: a plugin may offer it only while the player has what it costs.
        const action = cx.actionOf(cx.rendered.state, game, command.id)!
        const counted = action.once ? countedOnce(state, command.id) : state
        const sends = sent(action, command.id)
        const ran = sends ? deeper(() => cx.runCommand(counted, game, sends)) : counted
        return cx.runEffects(ran, game, cx.buildEffects(game, action.effects ?? []))
      },
      effectsOf: (state, command, game, cx) => {
        const action = cx.actionOf(state, game, command.id)
        if (!action) return []
        const sends = sent(action, command.id)
        return [...(sends ? deeper(() => cx.effectsOfCommand(state, game, sends)) : []), ...cx.buildEffects(game, action.effects ?? [])]
      },
      cost: (state, command, game, cx) => {
        const action = cx.actionOf(state, game, command.id)
        const sends = action && sent(action, command.id)
        return sends
          ? addCosts(
              action.cost,
              deeper(() => cx.billOf(state, game, sends)),
            )
          : action?.cost
      },
      references: (command) => [{ action: command.id }],
    },
  },
  // What the base game declares isn't merged: its actions come from its content and packs.
  pack: mergedById<ActionsShape['game'], ActionsShape['pack'], ActionDef>(
    { pack: (pack) => pack.actions },
    (game, list) => {
      if (list.length) game.actions = list
    },
    undefined,
    'action',
  ),
  content: { actions: { declares: byId('action'), words: listWords('actions', 'action', 'button') } },
  lists: ['action'],
  check: (game, tools) => {
    tools.twice(
      'action',
      'actions',
      (game.actions ?? []).map((entry) => entry.id),
    )
    const statsById = new Map((game.stats ?? []).map((stat) => [stat.id, stat]))
    for (const action of game.actions ?? []) {
      const source = { list: 'action', id: action.id }
      const where = `action ${action.id}`
      tools.check(source, where, actionReferences(action))
      for (const id of Object.keys(action.cost?.stats ?? {})) {
        const def = statsById.get(id)
        if (!def) tools.problem(source, where, `spends unknown stat "${id}"`)
        else if (def.derive !== undefined) tools.problem(source, where, `spends stat "${id}", which is derived and never written`)
      }
      const sends = action.command && commandOf(action.command)
      if (sends?.type === 'choose') tools.problem(source, where, "an action's command can't be a choice")
      if (sends?.type === 'action' && sends.id === action.id)
        tools.problem(source, where, "an action's command can't be the action itself; give it the effects")
    }
  },
  resolve: (game) => {
    const ids = new Set((game.actions ?? []).map((action) => action.id))
    // A plugin's action is its own to answer for, in this state; only the game's are known before play.
    return { action: (ref) => (ref.action.includes('/') || ids.has(ref.action) ? [] : [`unknown action "${ref.action}"`]) }
  },
})

/**
 * Returns the references an action makes, for the content checker. They cover its words, conditions, effects, command
 * and hints.
 *
 * A plugin whose content holds actions (a location's, an app's) passes these to its `references`.
 */
export function actionReferences(action: ActionDef): Reference[] {
  return [
    { words: action.label, field: 'label', shownWhen: action.when },
    ...(action.labels ?? []).flatMap((entry) => [{ words: entry.label, field: 'label', shownWhen: bothOf(action.when, entry.when) }, { when: entry.when }]),
    { when: action.when },
    ...(action.blocked ?? []).flatMap((entry): Reference[] => [{ when: entry.when }, { reason: entry.reason }]),
    { reason: action.once?.reason },
    { effects: action.effects },
    { command: action.command },
    { ui: action.ui, on: 'choice', id: action.id },
  ]
}
