/**
 * Undo and redo: the steps back and forward, as deep as the game says, and
 * the barriers no undo goes back past. Internal; `createRunner` composes it.
 */
import { holds, type Condition } from '../condition.ts'
import type { Game } from '../game.ts'
import { inlineChoices } from '../screen.ts'
import type { Command, GameState } from '../types.ts'
import type { View } from '../view.ts'
import type { BacklogEntry } from './backlog.ts'

/**
 * Settings for undo and redo. Undo is off unless `createRunner` is given these or `true`, and never steps back past a
 * barrier these set.
 */
export type HistoryOptions = {
  /** The number of steps back undo reaches. 50 if left out. */
  depth?: number
  /** The setting that stops undo at a choice marked `irreversible`. On unless set to false. */
  stopAtIrreversible?: boolean
  /** The setting that stops undo at the start of a new turn. Off if left out. */
  stopAtNewTurn?: boolean
  /** A condition that stops undo at any state where it holds, tested after each command. */
  stopWhen?: Condition
}

/** A point in play that undo or redo goes to, with its state, its backlog and the commands that led there. */
export type Step = { state: GameState; backlog: BacklogEntry[]; commands: Command[] }

/** The steps back and forward from a point in play. A value: each move gives new ones, so a runner can put them in play with the rest. */
export type Steps = { readonly back: readonly Step[]; readonly forward: readonly Step[] }

/** No steps either way, for a state put in play from scratch. */
export const NO_STEPS: Steps = { back: [], forward: [] }

/** How a runner's undo and redo steps move. */
export type History = {
  /** True when the game turned undo on. */
  readonly on: boolean
  /**
   * Returns the steps after a command ran from `prior`. At a barrier nothing before it can be undone. Otherwise `prior`
   * is a step back, unless the command was a tick or closed a notice, which are no steps of their own. `shown` is the
   * view the command was sent from.
   */
  ran(steps: Steps, prior: Step, after: GameState, command: Command, shown: View): Steps
  /** Returns the step to go back to from `current` and the steps left then, or undefined with none. */
  undo(steps: Steps, current: Step): { step: Step; steps: Steps } | undefined
  /** Returns the step to go forward to from `current` after an undo and the steps left then, or undefined with none. */
  redo(steps: Steps, current: Step): { step: Step; steps: Steps } | undefined
}

/** Returns how the undo and redo steps move in a game, off when `given` is false or left out. */
export function history(game: Game, given: HistoryOptions | boolean | undefined): History {
  const options: HistoryOptions | null = given === true ? {} : given ? given : null
  const depth = options?.depth ?? 50

  function barrier(before: GameState, after: GameState, command: Command, shown: View): boolean {
    if (!options) return false
    if (options.stopAtIrreversible !== false && command.type === 'choose') {
      const scene = shown.scene
      const choice = [...scene.choices, ...inlineChoices(scene.beats)].find((entry) => entry.id === command.id)
      if (choice?.irreversible) return true
    }
    if (options.stopAtNewTurn && after.turn !== before.turn) return true
    if (options.stopWhen && holds(after, game, options.stopWhen)) return true
    return false
  }

  return {
    on: options !== null,
    ran(steps, prior, after, command, shown) {
      if (!options) return steps
      if (barrier(prior.state, after, command, shown)) return NO_STEPS
      // A tick and a notice closed are no steps of their own: one undo goes back to before the last command that was neither.
      if (command.type === 'tick' || command.type === 'dismiss') return steps
      return { back: [...steps.back, prior].slice(-depth), forward: [] }
    },
    undo({ back, forward }, current) {
      const step = back.at(-1)
      return step && { step, steps: { back: back.slice(0, -1), forward: [...forward, current] } }
    },
    redo({ back, forward }, current) {
      const step = forward.at(-1)
      return step && { step, steps: { back: [...back, current].slice(-depth), forward: forward.slice(0, -1) } }
    },
  }
}
