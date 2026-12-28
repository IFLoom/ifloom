/**
 * The core's own kinds, and the complete tables built from them and the
 * features' (`features/registry.ts`). The core keeps only what is no
 * feature's: the `all`, `any` and `not` conditions, which hold or fail by
 * their parts, the `cases` effect, which picks among others, and the custom calls that are the plugins' seam (a custom
 * condition, effect and command), plus the `start` command. Every other kind
 * is a feature's. The shared code (`holds`, `explain`, `applyEffect`, `run`,
 * `refusalIn`, `ownEffectsIn`, the reference resolver) looks a kind up in `TABLES`
 * and names no feature.
 *
 * Also the `FeatureContext` the core lends features: its helpers, built the
 * first time one is asked for, so nothing runs while the modules load.
 */
import { stringOf } from './strings.ts'
import { holds } from './condition.ts'
import { buildEffects, caseThatHolds, customCall, customCondition, customValue } from './custom.ts'
import { sceneOf } from './game.ts'
import { actionOf } from './action.ts'
import { defaultRuntime, renderScene } from './scene.ts'
import { fillArgs, fillTokens, namesOfMade } from './prose.ts'
import { amountOf } from './amount.ts'
import type { During } from './during.ts'
import { ownedCount, receiveIn, receiversOf, receiveThing, releaseIn, releaseThing } from './receivers.ts'
import {
  missingCall,
  pluginAudio,
  pluginCommand,
  pluginEffect,
  pluginMacro,
  pluginMoment,
  pluginMomentLabel,
  pluginStatModifiers,
  runStatHooks,
  runTurnDoneHooks,
  runTurnHooks,
} from './plugin.ts'
import { runEffects, runIn } from './reduce.ts'
import { billIn, effectsOf, ownEffectsIn, refusalIn } from './availability.ts'
import { draw, weighted } from './random.ts'
import type { Reference } from './references.ts'
import { type CommandContext, type EffectContext, type FeatureContext, type Rendering } from './features/feature.ts'
import { withCore, type FeatureCommands, type FeatureConditions, type FeatureEffects } from './features/registry.ts'
import type { Command, Condition, ConditionKey, CoreCommands, CoreConditions, CoreEffects, Effect, EffectKey, GameState } from './types.ts'
import type { CommandEntry, ConditionEntry, EffectEntry } from './features/feature.ts'

let context: FeatureContext | undefined

/** Returns the core's helpers that features get as `cx`, built the first time they are asked for. */
export function featureContext(): FeatureContext {
  return (context ??= {
    holds,
    runEffects,
    turnHooks: (state, game, before) => runTurnHooks(game, state, before),
    turnDoneHooks: (state, game, before) => runTurnDoneHooks(game, state, before),
    statHooks: (before, after, stat, by, game) => runStatHooks(game, before, after, stat, by),
    buildEffects: (game, refs) => buildEffects(game, refs),
    effectsOf: (state, game, command) => effectsOf(state, game, command),
    weighted,
    draw,
    customValue,
    amount: (state, game, amount) => amountOf(state, game, amount),
    fillTokens,
    fillArgs,
    namesOfMade,
    moment: (state, game) => pluginMoment(game, state),
    momentLabel: (state, game, moment) => pluginMomentLabel(game, state, moment),
    pluginAudio,
    statModifiers: (state, game) => pluginStatModifiers(game, state),
    sceneOf,
    actionOf: (state, game, id, of) => actionOf(state, game, id, of),
    renderScene: (state, game, scene) => renderScene(scene, state, defaultRuntime(game)),
    receivers: (game) => receiversOf(game).map((plugin) => plugin.id),
    receive: receiveThing,
    release: releaseThing,
    owned: ownedCount,
  })
}

const effectContexts = new WeakMap<During, EffectContext>()

/** Returns the context an effect applies with. What is already running goes on to everything the effect sets off. */
export function effectContext(during: During): EffectContext {
  let cx = effectContexts.get(during)
  if (!cx) {
    cx = {
      ...featureContext(),
      during,
      runEffects: (state, game, effects) => runEffects(state, game, effects, during),
      turnHooks: (state, game, before) => runTurnHooks(game, state, before, during),
      turnDoneHooks: (state, game, before) => runTurnDoneHooks(game, state, before, during),
      statHooks: (before, after, stat, by, game) => runStatHooks(game, before, after, stat, by, during),
      receive: (state, game, ref, count, to, via) => receiveIn(state, game, { ref, count, to, via }, during),
      release: (state, game, ref, count, from, via) => releaseIn(state, game, { ref, count, from, via }, during),
    }
    effectContexts.set(during, cx)
  }
  return cx
}

/** Returns the context a command is checked and run with, which renders the open scene once. */
export function commandContext(rendered: Rendering): CommandContext {
  return {
    ...featureContext(),
    rendered,
    whyNotCommand: (state, game, command) => refusalIn(rendered, state, game, command),
    billOf: (state, game, command) => billIn(rendered, state, game, command),
    effectsOfCommand: (state, game, command) => ownEffectsIn(rendered, state, game, command),
    runCommand: (state, game, command) => runIn(rendered, state, game, command),
  }
}

const none = (): Reference[] => []

/** The core's conditions. `all`, `any` and `not` are asked part by part in `holds` and `explain` too. */
const conditions: { [K in keyof CoreConditions]: ConditionEntry<CoreConditions[K]> } = {
  all: {
    holds: (state, condition, game, cx) => condition.all.every((entry) => cx.holds(state, game, entry)),
    explain: (_state, condition) => `all of ${condition.all.length}`,
    references: (condition) => condition.all.map((when) => ({ when })),
  },
  any: {
    holds: (state, condition, game, cx) => condition.any.some((entry) => cx.holds(state, game, entry)),
    explain: (_state, condition) => `any of ${condition.any.length}`,
    references: (condition) => condition.any.map((when) => ({ when })),
  },
  not: {
    holds: (state, condition, game, cx) => !cx.holds(state, game, condition.not),
    explain: () => 'not',
    references: (condition) => [{ when: condition.not }],
  },
}

/**
 * A call in short, a plugin's or the game's own: `{ 'quests/done': { quest: 'bakery' } }`,
 * `{ 'game/tired': true }`. It has no kind key; its one key is the name.
 */
const callCondition: ConditionEntry<Condition> = {
  // An undeclared one is a content fault the checker reports; here it simply
  // does not apply, so a broken mod hides content rather than crashing.
  holds: (state, condition, game) => {
    const call = customCall(condition)
    const fn = call && customCondition(game, call.custom)
    return fn ? fn(state, call.with ?? {}) : false
  },
  explain: (_state, condition, game) => {
    const call = customCall(condition)
    if (!call) return 'a call with no name'
    return customCondition(game, call.custom) ? `condition ${call.custom}` : missingCall(game, 'condition', call.custom)
  },
  references: (condition) => {
    const call = customCall(condition)
    return call ? [{ call: 'conditions', name: call.custom, with: call.with }] : []
  },
}

/** How deep macros are running inside each other: ten deep is a loop, not a design. */
let customDepth = 0

/** The core's one effect, which picks among others by their conditions. A call by name is `callEffect`. */
const effects: { [K in keyof CoreEffects]: EffectEntry<CoreEffects[K]> } = {
  cases: {
    apply: (state, effect, game, cx) => cx.runEffects(state, game, cx.buildEffects(game, caseThatHolds(state, game, effect.cases)?.effects ?? [])),
    references: (effect) => {
      const open = effect.cases.findIndex((entry) => entry.when === undefined)
      return [
        ...(effect.cases.length ? [] : [{ problem: 'cases lists no effects, so it does nothing' }]),
        ...(open >= 0 && open < effect.cases.length - 1 ? [{ problem: `case ${open + 1} has no when, so the cases after it never run` }] : []),
        ...effect.cases.flatMap((entry): Reference[] => [{ when: entry.when }, { effects: entry.effects }]),
      ]
    },
  },
}

/**
 * An effect in short: a plugin's, or the game's own worked out now, on the
 * state the effects before it left. It has no key of the engine's; its one
 * key is the name.
 */
const callEffect: EffectEntry<Effect> = {
  apply: (state, effect, game, cx) => {
    const call = customCall(effect)
    if (!call) return state
    const fromPlugin = pluginEffect(game, call.custom, cx.during)
    if (fromPlugin) return fromPlugin(state, call.with ?? {})
    // A plugin the game no longer has does nothing, as an unknown effect of the game's does.
    const fn = pluginMacro(game, call.custom)
    if (!fn || customDepth >= 10) return state
    customDepth += 1
    try {
      return cx.runEffects(state, game, buildEffects(game, fn(state, call.with ?? {})))
    } finally {
      customDepth -= 1
    }
  },
  references: (effect) => {
    const call = customCall(effect)
    return call ? [{ call: 'effects', name: call.custom, with: call.with }] : []
  },
}

/**
 * The error the `newGame` command throws from wherever it runs, on its own or sent by a choice. `apply` catches it and
 * makes the new game. Internal.
 */
export class StartOver extends Error {
  /** The state the run ended on, for a New Game+ that carries from it. */
  readonly carry: GameState | undefined

  constructor(carry?: GameState) {
    super('newGame')
    this.carry = carry
    this.name = 'StartOver'
  }
}

/**
 * The error the `load` command throws from wherever it runs, on its own or sent by a choice. `apply` catches it and
 * reports the checkpoint for the runner to load. Internal.
 */
export class LoadCheckpoint extends Error {
  /** The id of the checkpoint to go back to. */
  readonly id: string

  constructor(id: string) {
    super('load')
    this.id = id
    this.name = 'LoadCheckpoint'
  }
}

/** The core's commands. `start` is handled by `apply` before any of these are asked. */
const commands: { [K in keyof CoreCommands]: CommandEntry<CoreCommands[K]> } = {
  start: {
    whyNot: (_state, _command, game) => stringOf(game, 'notSupported'),
    run: (state) => state,
    references: none,
  },
  newGame: {
    // Always offered: the game decides where, by the choices and buttons that send it.
    whyNot: () => undefined,
    // The run in play ends here, so nothing after it in a choice runs; `apply` starts the next, a New Game+ from this
    // state when it carries.
    run: (state, command) => {
      throw new StartOver(command.carry ? state : undefined)
    },
    // No lock keeps a player in a run that's over.
    ignoresLocks: () => true,
    references: none,
  },
  load: {
    // The state doesn't know which saves there are: the runner refuses one that isn't there.
    whyNot: () => undefined,
    run: (_state, command) => {
      throw new LoadCheckpoint(command.id)
    },
    // Loading a save is never locked, from content or from a menu.
    ignoresLocks: () => true,
    references: (command) => [{ checkpoint: command.id }],
  },
  custom: {
    whyNot: (state, command, game) => {
      const fn = pluginCommand(game, command.name)
      if (!fn) return stringOf(game, 'noSuchAction')
      return fn.whyNot(state, command.with ?? {})
    },
    run: (state, command, game, cx) => pluginCommand(game, command.name)!.run(state, command.with ?? {}, cx.rendered.state),
    effectsOf: (state, command, game) => pluginCommand(game, command.name)?.effectsOf(state, command.with ?? {}) ?? [],
    cost: (state, command, game) => pluginCommand(game, command.name)?.cost(state, command.with ?? {}),
    // A plugin command that says it ignores locks: a debugger's.
    ignoresLocks: (command, game) => Boolean(pluginCommand(game, command.name)?.ignoresLocks),
    references: (command) => [{ call: 'commands', name: command.name, with: command.with }],
  },
}

/**
 * The tables of every kind of condition, effect and command, the core's and the features', by key. Internal.
 *
 * They are typed complete, so a kind with no entry fails to compile here.
 */
export const TABLES = withCore<CoreConditions, CoreEffects, CoreCommands>({ conditions, effects, commands })

// No kind is both the core's and a feature's. Each line is `true` only while that is so.
// Each Extract is `never` while that holds, which is the point; the type-aware lint reads it as a redundant union.
/* oxlint-disable typescript/no-redundant-type-constituents, typescript/no-duplicate-type-constituents */
/** A compile-time check that no kind is both the core's and a feature's. Internal. */
export const coreAndFeaturesApart: [
  | Extract<keyof CoreConditions, keyof FeatureConditions>
  | Extract<keyof CoreEffects, keyof FeatureEffects>
  | Extract<keyof CoreCommands, keyof FeatureCommands>,
] extends [never]
  ? true
  : false = true
/* oxlint-enable typescript/no-redundant-type-constituents, typescript/no-duplicate-type-constituents */

/** The keys of every kind of condition. */
export const CONDITION_KEYS = Object.keys(TABLES.conditions) as ConditionKey[]
/** The keys of every effect. */
export const EFFECT_KEYS = Object.keys(TABLES.effects) as EffectKey[]
/** The types of every command. */
export const COMMAND_TYPES = Object.keys(TABLES.commands) as CoreCommandType[]
type CoreCommandType = keyof CoreCommands | keyof FeatureCommands

/**
 * Returns the kind keys a condition has, one for a well-formed condition and none or several for one the checker
 * reports. A call in the short form (`{ 'quests/done': … }`) has none.
 */
export function conditionKeys(condition: Condition): ConditionKey[] {
  return Object.keys(condition).filter((key): key is ConditionKey => Object.hasOwn(TABLES.conditions, key))
}

/** Returns the table entry for a condition's one kind, or a call's. Returns undefined for a condition with no kind or several. */
export function conditionEntry(condition: Condition): ConditionEntry<Condition> | undefined {
  const kinds = conditionKeys(condition)
  if (kinds.length === 1) return TABLES.conditions[kinds[0]] as ConditionEntry<Condition>
  return !kinds.length && customCall(condition) ? callCondition : undefined
}

/** Returns the keys an effect has that tell effects apart, one for a well-formed effect and none for a call in the short form. */
export function effectKeys(effect: object): EffectKey[] {
  return Object.keys(effect).filter((key): key is EffectKey => Object.hasOwn(TABLES.effects, key))
}

/** Returns the table entry for an effect's one key, or a call's. Returns undefined for an effect with no key or several. */
export function effectEntry(effect: Effect): EffectEntry<Effect> | undefined {
  const keys = effectKeys(effect)
  if (keys.length === 1) return TABLES.effects[keys[0]] as EffectEntry<Effect>
  return !keys.length && customCall(effect) ? callEffect : undefined
}

/** Returns the table entry for a command's type, or undefined for a type the engine doesn't have. */
export function commandEntry(command: { type: string }): CommandEntry<Command> | undefined {
  return Object.hasOwn(TABLES.commands, command.type) ? (TABLES.commands[command.type as CoreCommandType] as CommandEntry<Command>) : undefined
}
