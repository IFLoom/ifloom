/**
 * What is already running while effects apply, so that nothing sets itself off again without end: a turn can't end
 * inside its own end, and an `onStat` hook isn't asked about a change it makes.
 */

/** What is already running while effects apply. */
export type During = {
  /** Whether a turn is ending, so a `turn` effect does nothing. */
  readonly ending: boolean
  /** The ids of the plugins whose `onStat` hook is running, which aren't asked about what it changes. */
  readonly statHooks: readonly string[]
}

/** Nothing is running yet, as when a command starts applying its effects. */
export const NOTHING_RUNNING: During = { ending: false, statHooks: [] }
