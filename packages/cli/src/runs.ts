/**
 * Many playtests of one game, each with a seed of its own, and what their
 * numbers have in common: `ifloom playtest --runs`.
 */
import type { Command, Game, GameState } from '@ifloom/engine'
import { explorer, playtest, type Playtest, type PlaytestOptions, type Policy, type TurnMetrics } from './playtest.ts'

/** Settings for `playtestRuns`. Each is optional. */
export type RunsOptions = PlaytestOptions & {
  /** The number of runs from each start, with the seeds 1, 2 and so on. 1 if left out. */
  runs?: number
  /** The function that makes each run's policy from its seed. `explorer` if left out. */
  policy?: (seed?: number) => Policy
}

/** One run of many, with where it started, its seed and its numbers. */
export type PlaytestRun = {
  /** The name of the state it started from. */
  from: string
  /** The run's seed, from 1. */
  seed: number
  /** Each turn's numbers, in order. */
  turns: TurnMetrics[]
  /** The turn and scene the game was first finished in, or null for a run that never finished. */
  finished: Playtest['finished']
  /** The commands the game refused. */
  refusals: { turn: number; command: Command; reason: string }[]
}

/** The run that ended lowest or highest on a number, with its transcript. */
export type KeptRun = {
  /** The name of the state it started from. */
  from: string
  /** The run's seed. */
  seed: number
  /** The number's value as the run ended. */
  value: number
  /** The run's transcript. */
  transcript: string
}

/** The result of `playtestRuns`, with every run's numbers and the transcripts of two. */
export type PlaytestRuns = {
  /** Every run, by start and then by seed. */
  runs: PlaytestRun[]
  /** True when the game has an ending to reach, its `finished` condition. */
  ends: boolean
  /**
   * The runs that ended lowest and highest on `by`, the first metric, or the player's first stat when there are none.
   * Null for a game with neither.
   */
  kept: { by: string; lowest: KeptRun; highest: KeptRun } | null
}

/** The numbers to compare: the metrics, or the player's stats and counts when a game names none. */
const numbersOf = (turn: TurnMetrics): Record<string, number> => (Object.keys(turn.metrics).length ? turn.metrics : turn.stats)

/**
 * Returns the numbers of many playtests, `runs` from each of `starts`. The same game and options give the same runs.
 *
 * Each run has its own seed, for the game's draws and for its policy, which is made afresh.
 */
export function playtestRuns(game: Game, starts: readonly { name: string; state: GameState }[], options: RunsOptions = {}): PlaytestRuns {
  const { runs = 1, policy = explorer, ...each } = options
  const out: PlaytestRun[] = []
  let kept: PlaytestRuns['kept'] = null
  for (const { name: from, state } of starts) {
    for (let seed = 1; seed <= runs; seed += 1) {
      const { turns, finished, refusals, transcript } = playtest(game, { ...state, seed }, policy(seed), each)
      out.push({ from, seed, turns, finished, refusals })
      const last = Object.entries(turns.length ? numbersOf(turns.at(-1)!) : {})[0]
      if (!last) continue
      const [by, value] = last
      const run: KeptRun = { from, seed, value, transcript }
      kept ??= { by, lowest: run, highest: run }
      if (value < kept.lowest.value) kept.lowest = run
      if (value > kept.highest.value) kept.highest = run
    }
  }
  return { runs: out, ends: game.finished !== undefined, kept }
}

/** The middle of some numbers in order: the mean of the two when there's an even number of them. */
function middle(sorted: readonly number[]): number {
  const half = sorted.length / 2
  return Number.isInteger(half) ? (sorted[half - 1]! + sorted[half]!) / 2 : sorted[Math.floor(half)]!
}

const rounded = (value: number): string => String(Math.round(value * 100) / 100)
const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`

/** Rows as columns, each as wide as its widest cell. */
function table(rows: readonly string[][]): string[] {
  const widths = rows[0]!.map((_, at) => Math.max(...rows.map((row) => row[at]!.length)))
  return rows.map((row) =>
    row
      .map((cell, at) => cell.padEnd(widths[at]!))
      .join('  ')
      .trimEnd(),
  )
}

/** Five turns to show of a long run, evenly apart with the first and the last, or every turn of a short one. */
function points(first: number, last: number): number[] {
  const steps = Math.min(4, last - first)
  return steps < 1 ? [first] : Array.from({ length: steps + 1 }, (_, n) => first + Math.round(((last - first) * n) / steps))
}

/**
 * Returns many playtests' numbers as text, as `ifloom playtest --runs` prints them.
 *
 * For each start it has each number's lowest, middle and highest at up to five turns, then how many runs finished and
 * where, in a game that can be. A turn counts only the runs that got that far.
 */
export function runsText({ runs, ends: canEnd }: PlaytestRuns): string {
  const blocks: string[] = []
  for (const from of new Set(runs.map((run) => run.from))) {
    const mine = runs.filter((run) => run.from === from)
    const played = mine.filter((run) => run.turns.length)
    const lines = [`From ${from}: ${plural(mine.length, 'run')}`]
    if (played.length) {
      const at = points(Math.min(...played.map((run) => run.turns[0]!.turn)), Math.max(...played.map((run) => run.turns.at(-1)!.turn)))
      // A command that ends several turns at once has one entry for them all, so a turn reads the last one up to it.
      const reads = at.map((turn) =>
        played.filter((run) => run.turns.at(-1)!.turn >= turn).map((run) => numbersOf(run.turns.findLast((entry) => entry.turn <= turn)!)),
      )
      const names = Object.keys(numbersOf(played[0]!.turns[0]!))
      lines.push(
        ...table([
          ['turn', ...at.map(String)],
          ...names.map((name) => [
            name,
            ...reads.map((found) => {
              const sorted = found.map((numbers) => numbers[name]!).sort((a, b) => a - b)
              return sorted.length ? [sorted[0]!, middle(sorted), sorted.at(-1)!].map(rounded).join(' / ') : '-'
            }),
          ]),
          ['runs', ...reads.map((found) => String(found.length))],
        ]),
      )
    }
    if (!canEnd) {
      blocks.push(lines.join('\n'))
      continue
    }
    const ends = mine.flatMap((run) => (run.finished ? [run.finished] : []))
    lines.push(
      `Finished: ${ends.length} of ${mine.length}${ends.length ? `, the middle one on turn ${rounded(middle(ends.map((end) => end.turn).sort((a, b) => a - b)))}` : ''}`,
    )
    const scenes = new Map<string, number>()
    for (const { scene } of ends) scenes.set(scene ?? 'no scene', (scenes.get(scene ?? 'no scene') ?? 0) + 1)
    lines.push(...[...scenes].sort((a, b) => b[1] - a[1]).map(([scene, count]) => `  ${scene}: ${count}`))
    blocks.push(lines.join('\n'))
  }
  return blocks.join('\n\n')
}
