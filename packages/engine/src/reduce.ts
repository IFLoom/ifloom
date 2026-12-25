import { NOTHING_RUNNING, type During } from './during.ts'
import { stringOf } from './strings.ts'
import { billIn, rendering, warningIn, whyNotIn, type Rendering } from './availability.ts'
import type { Game } from './game.ts'
import type { Command, Effect, GameState } from './types.ts'
import { screen } from './screen.ts'
import { pluginScene, runCommandHooks } from './plugin.ts'
import { defaultRuntime, renderScene } from './scene.ts'
import { everyBlock } from './features/flows.ts'
import { buildEffects, commandOf, type CommandRef, type EffectRef } from './custom.ts'
import { startingState } from './intake.ts'
import { payCost } from './features/actions.ts'
import { LoadCheckpoint, StartOver, commandContext, commandEntry, effectContext, effectEntry, featureContext } from './core.ts'
import { draw } from './random.ts'
import { afterSteps, screenSteps } from './features/registry.ts'

/** Returns `n` held between `min` and `max`, 0 and 100 if left out. */
export function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n))
}

/**
 * The answer `apply` gives for a command, a `Result` with the state on both sides. When `ok` is false, the command was
 * refused, `state` is unchanged and `reason` says why.
 *
 * `newGame` is true when the command was a `newGame` and `state` is the new game's first state. `carry` is then the
 * state the game ended on, when the command carried it into a New Game+.
 *
 * `load` is the checkpoint's id when the command was a `load`, and `state` is then unchanged. A runner loads the save.
 */
export type Applied =
  | { ok: true; state: GameState; reason?: never; newGame?: true; carry?: GameState; load?: string }
  | { ok: false; state: GameState; reason: string }

class Refused extends Error {
  readonly detail: string

  constructor(detail: string) {
    super(detail)
    this.name = 'Refused'
    this.detail = detail
  }
}

/** Bail out of a command. Nothing changes, and the caller is told why. */
function refuse(detail: string): never {
  throw new Refused(detail)
}

/**
 * Record what the screen now shows that the save doesn't hold yet, such as the
 * pool picks and what each background channel has started playing: each
 * feature's `fromScreen`, from one `screen` of the state. So the view stays
 * pure and the scene is rendered once here. Only a game a feature wants a
 * screen for pays for it.
 */
function noteShown(state: GameState, game: Game): GameState {
  const steps = screenSteps.filter((step) => step.wants(game))
  if (!steps.length) return state
  const shown = screen(state, game)
  return steps.reduce((next, step) => step.record(next, shown, game, featureContext()), state)
}

/**
 * Count the variants a room dealt, once the player is done with them: when a
 * scene, a minigame or another room takes its place, or a turn ends in it. A
 * scene's choices count its draws, and a room has none. Until then the count
 * stays, so the room's words hold still under the commands sent from it.
 */
function noteRoomLeft(before: GameState, after: GameState, game: Game): GameState {
  if (before.sceneId || before.minigame) return after
  const room = pluginScene(game, before)
  if (!room?.body || !everyBlock(room.body).some(({ block }) => 'variants' in block)) return after
  const stays = !after.sceneId && !after.minigame && after.turn === before.turn && pluginScene(game, after)?.id === room.id
  if (stays) return after
  const { remember } = renderScene({ id: room.id, body: [...room.body], choices: [] }, before, defaultRuntime(game))
  // A count the command moved itself stands.
  const own = remember.filter((effect) => 'kv' in effect && after.kv[effect.kv] === before.kv[effect.kv])
  return applyEffects(after, game, own)
}

/**
 * The steps after a command took, in order: the features' steps that come
 * before the plugins' `onCommand` hooks (the game's triggers fire, then a new
 * showing is seen), those hooks, the features' steps after them (a level
 * gained is noticed), then the draws of a room left, then what the new state's
 * screen shows.
 */
function after(before: GameState, ran: GameState, game: Game, command: Command): GameState {
  const cx = featureContext()
  let next = ran
  for (const step of afterSteps.beforePlugins) next = step(before, next, game, cx, command)
  next = runCommandHooks(game, before, next)
  for (const step of afterSteps.afterPlugins) next = step(before, next, game, cx, command)
  return noteShown(noteRoomLeft(before, next, game), game)
}

/**
 * Runs a command and returns the next state. A refused command returns the state unchanged, with the reason.
 *
 * A null state, or a `start` command, returns the game's starting state.
 */
export function apply(state: GameState | null, game: Game, ref: CommandRef): Applied {
  const command = commandOf(ref)
  if (command.type === 'start') {
    return {
      state: startingState(game, { seed: command.seed, kv: command.kv }),
      ok: true,
    }
  }
  if (!state) return { state: startingState(game), ok: true }
  // Every state comes in through `startingState` or `loadState`, so it is
  // already in this engine's and this game's shape.
  const current = state
  try {
    return { state: after(current, run(current, game, command), game, command), ok: true }
  } catch (error) {
    if (error instanceof Refused) {
      return { state: current, ok: false, reason: error.detail }
    }
    if (error instanceof StartOver) {
      const started = startedOver(current, game, error.carry)
      return error.carry ? { state: started, ok: true, newGame: true, carry: error.carry } : { state: started, ok: true, newGame: true }
    }
    if (error instanceof LoadCheckpoint) return { state: current, ok: true, load: error.id }
    throw error
  }
}

/**
 * The new game a `newGame` command starts when `apply` runs it on its own:
 * the play settings of the run that ended, and a seed drawn from its seed and
 * turn, so the same log always starts the same game, carrying from `carry`
 * for a New Game+. A runner starts its own instead, with the player's
 * settings and a fresh seed.
 */
function startedOver(current: GameState, game: Game, carry: GameState | undefined): GameState {
  const seed = draw(2 ** 31, 'newGame', current.seed, current.turn)
  return startingState(game, carry ? { seed, settings: current.settings, carry } : { seed, settings: current.settings })
}

function run(current: GameState, game: Game, command: Command): GameState {
  // The open scene, rendered once for the refusal, the warning and the choice.
  const rendered = rendering(current, game)
  const why = whyNotIn(rendered, current, game, command)
  if (why) refuse(why)
  const warning = warningIn(rendered, current, game, command)
  if (warning) refuse(warning)
  // The whole bill, its own cost and the command's it sends, is taken once, before anything runs.
  const paid = payCost(current, game, billIn(rendered, current, game, command), featureContext())
  return runIn(rendered, paid, game, command)
}

/**
 * Returns the state after a command already allowed and paid for, run by its entry. A choice runs the command it sends this way.
 * Internal.
 */
export function runIn(rendered: Rendering, current: GameState, game: Game, command: Command): GameState {
  const entry = commandEntry(command)
  if (!entry) return refuse(stringOf(game, 'notSupported'))
  return entry.run(current, command, game, commandContext(rendered))
}

/**
 * Returns the state after a list of effects, the engine's and plugins' short calls alike
 * (`{ 'quests/start': { quest: 'bread' } }`). A call to an effect no plugin declares is skipped.
 *
 * A plugin's `context.apply` runs effects the same way.
 */
export function applyEffects(state: GameState, game: Game, effects: readonly EffectRef[]): GameState {
  return runEffects(state, game, buildEffects(game, effects))
}

/**
 * Returns the state after a list of effects, as `applyEffects` does, told what is already running: a turn ending, or an
 * `onStat` hook. An effect's context and a plugin's pass it on.
 */
export function runEffects(state: GameState, game: Game, effects: readonly Effect[], during: During = NOTHING_RUNNING): GameState {
  let next = state
  for (const effect of effects) {
    next = applyEffect(next, game, effect, during)
  }
  return next
}

/** One effect, by its kind's entry. A kind the engine doesn't have does nothing; the content checker reports it. */
function applyEffect(state: GameState, game: Game, effect: Effect, during: During): GameState {
  const entry = effectEntry(effect)
  return entry ? entry.apply(state, effect, game, effectContext(during)) : state
}
