import { describe, expect, it } from 'vitest'
import { loadGame, startingState, type Game } from '@ifloom/engine'
import { defineGame, explorer, gameFrom, metricsText, playtest, playtestRuns, probe, runsText } from '../src/index.ts'

/** A stall: sell something for a drawn price or have a rest, till there's enough to stop. */
const build = () =>
  loadGame(
    [
      {
        name: 'stall',
        stats: [
          { id: 'coins', label: 'Coins', max: 1000 },
          { id: 'double', label: 'Double', derive: { scale: 'coins', by: 2 }, max: 2000 },
        ],
        actions: [
          {
            id: 'sell',
            label: 'Sell',
            once: { per: 'turn' },
            effects: [
              { kv: 'price', random: [1, 9] },
              { stat: 'coins', by: { kv: 'price' } },
            ],
          },
          { id: 'close', label: 'Close up', effects: [{ turn: true }] },
        ],
        triggers: [{ id: 'enough', when: { stat: 'coins', gte: 20 }, effects: [{ scene: 'rich' }] }],
        scenes: [{ id: 'rich', title: 'Enough', body: [{ text: 'That will do.' }], choices: [{ id: 'on', label: 'Carry on', effects: [{ scene: null }] }] }],
        finished: { seen: 'rich' },
      },
    ],
    { id: 'stall', title: 'Stall' },
  )
const starts = (game: Game) => [{ name: 'start', state: startingState(game) }]

describe('many playtests', () => {
  const { game, problems } = build()

  it('differ by their seed, and come out the same each time', () => {
    expect(problems).toEqual([])
    const options = { runs: 12, turns: 10, metrics: { money: 'coins' } }
    const result = playtestRuns(game, starts(game), options)
    expect(result.runs.map((run) => run.seed)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    const ends = result.runs.map((run) => run.turns.at(-1)!.metrics.money!)
    expect(new Set(ends).size).toBeGreaterThan(4)
    expect(result.runs.flatMap((run) => run.refusals)).toEqual([])
    expect(playtestRuns(game, starts(game), options)).toEqual(result)
    // The two worth reading, by the first metric.
    expect(result.kept).toMatchObject({ by: 'money', lowest: { value: Math.min(...ends) }, highest: { value: Math.max(...ends) } })
    expect(result.kept!.highest.transcript).toContain('== Turn 10')
  })

  it('say when and where each finished', () => {
    const { runs } = playtestRuns(game, starts(game), { runs: 12, turns: 30 })
    const done = runs.filter((run) => run.finished)
    expect(done.length).toBeGreaterThan(0)
    for (const run of done) {
      expect(run.finished!.scene).toBe('rich')
      // It held from the turn the coins reached 20.
      expect(run.turns.find((turn) => turn.stats.coins! >= 20)!.turn).toBe(run.finished!.turn)
    }
  })

  it('give each run a policy of its own', () => {
    const seeds: (number | undefined)[] = []
    playtestRuns(game, starts(game), {
      runs: 3,
      turns: 1,
      policy: (seed) => {
        seeds.push(seed)
        return explorer()
      },
    })
    expect(seeds).toEqual([1, 2, 3])
  })

  it('are told as the lowest, middle and highest at a few turns', () => {
    const turn = (n: number, money: number) => ({ turn: n, stats: { coins: 0 }, metrics: { money }, scenes: [], refused: 0 })
    const run = (seed: number, each: number[], finished: { turn: number; scene: string | null } | null = null) => ({
      from: 'start',
      seed,
      turns: each.map((money, n) => turn(n + 1, money)),
      finished,
      refusals: [],
    })
    // The last stops a turn early, so turn 3 has three runs.
    const runs = [
      run(1, [1, 2, 3], { turn: 3, scene: 'won' }),
      run(2, [1, 4, 9.126]),
      run(3, [2, 6, 5], { turn: 2, scene: 'won' }),
      run(4, [3, 8], { turn: 2, scene: 'lost' }),
    ]
    expect(runsText({ runs, ends: true, kept: null }).split('\n')).toEqual([
      'From start: 4 runs',
      'turn   1            2          3',
      'money  1 / 1.5 / 3  2 / 5 / 8  3 / 5 / 9.13',
      'runs   4            4          3',
      'Finished: 3 of 4, the middle one on turn 2',
      '  won: 2',
      '  lost: 1',
    ])
    expect(runsText({ runs, ends: false, kept: null })).not.toContain('Finished')
  })

  it('start from each probe', () => {
    const rich = probe('rich', game, [{ stat: 'coins', to: 100 }])
    const text = runsText(playtestRuns(game, [probe('poor', game, []), rich], { runs: 2, turns: 2 }))
    expect(text).toContain('From poor: 2 runs')
    expect(text).toContain('From rich: 2 runs')
  })
})

describe('metrics', () => {
  it('are a column each, beside the player’s stats, a derived one worked out', () => {
    const { game } = build()
    const { turns } = playtest(game, startingState(game), explorer(), { turns: 2, metrics: { half: { scale: 'coins', by: 0.5 } } })
    expect(metricsText(turns).split('\n')[0]).toBe('turn\tcoins\tdouble\thalf\tscenes\trefused')
    expect(turns[1]!.stats.double).toBe(turns[1]!.stats.coins! * 2)
    expect(turns[1]!.metrics.half).toBe(turns[1]!.stats.coins! / 2)
  })

  it('are checked with the game', () => {
    const wrong = defineGame({ build, metrics: { gold: 'gold', money: 'coins' } })
    expect(gameFrom({ default: wrong }).problems).toEqual(['src/game.ts · metric gold · unknown stat "gold"'])
  })
})
