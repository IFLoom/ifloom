import { describe, expect, it } from 'vitest'
import {
  apply,
  createRunner,
  holds,
  loadGame,
  loadState,
  replay,
  statValue,
  view,
  whyNot,
  type Command,
  type Game,
  type GameRules,
  type GameState,
  type Content,
} from '@ifloom/engine'
import { freshState, loadChecked, play } from '@ifloom/engine/testing'
import { statuses, type StatusDef, type StatusesView } from '../src/index.ts'

const caffeinated: StatusDef = {
  id: 'caffeinated',
  name: 'Caffeinated',
  turns: 2,
  modifiers: [{ stat: 'energy', add: 10 }],
  effects: { start: [{ kv: 'buzzing', to: true }], end: [{ kv: 'buzzing', to: false }] },
}
/** A cold: a stack per sneeze, at most three, each taking a fifth off energy and a coin a turn for tissues. */
const cold: StatusDef = {
  id: 'cold',
  name: 'A cold',
  turns: 3,
  reapply: 'stack',
  max: 3,
  modifiers: [{ stat: 'energy', multiply: 0.8 }],
  effects: { start: [{ stat: 'sneezes', by: 1 }], turn: [{ stat: 'coins', by: -1 }], end: [{ stat: 'recovered', by: 1 }] },
}

function game(extra: StatusDef[] = [], rules: GameRules = {}): Game {
  const town: Content = {
    name: 'town',
    stats: [
      { id: 'energy', label: 'Energy', start: 50, spendable: true },
      { id: 'coins', label: 'Coins', start: 20, max: 999 },
      { id: 'sneezes', label: 'Sneezes' },
      { id: 'recovered', label: 'Recovered' },
      { id: 'stamina', label: 'Stamina', derive: { scale: 'energy', by: 2 }, max: 1000 },
    ],
    actions: [
      { id: 'coffee', effects: [statuses.apply('caffeinated')] },
      { id: 'sneeze', effects: [statuses.apply('cold')] },
      { id: 'rest', effects: [{ turn: true }] },
      { id: 'cure', effects: [statuses.remove('cold')] },
      { id: 'cureFully', effects: [statuses.remove('cold', true)] },
      { id: 'climb', cost: { stats: { energy: 55 } } },
      { id: 'tire', effects: [{ stat: 'energy', by: -10 }] },
    ],
    data: { statuses: { statuses: [caffeinated, cold, ...extra] } },
  }
  return loadChecked([town], { id: 'g', title: 'g', plugins: [statuses()], rules })
}

/** Each action in turn, by id. */
const run = (state: GameState, g: Game, ...ids: string[]): GameState => play(state, g, ...ids.map((id) => ({ type: 'action', id }) as const))

const shown = (state: GameState, g: Game) => view(state, g).plugins.statuses as StatusesView

describe('timed statuses', () => {
  it('end early, every stack at once, once their until holds after a command', () => {
    const jitters: StatusDef = {
      id: 'jitters',
      name: 'The jitters',
      turns: 5,
      reapply: 'stack',
      until: { kv: 'calm' },
      effects: { end: [{ stat: 'recovered', by: 1 }] },
    }
    const g = game([jitters])
    const calm = {
      ...g,
      actions: [...(g.actions ?? []), { id: 'jitter', effects: [statuses.apply('jitters')] }, { id: 'breathe', effects: [{ kv: 'calm', to: true }] }],
    }
    const jittery = run(freshState(calm), calm, 'jitter', 'jitter')
    expect(holds(jittery, calm, statuses.active('jitters', { gte: 2 }))).toBe(true)
    const after = run(jittery, calm, 'breathe')
    expect(holds(after, calm, statuses.active('jitters'))).toBe(false)
    // Its end effects ran once for each stack.
    expect(after.stats.recovered).toBe(2)
  })

  it('change what a stat reads while they last, and never write it', () => {
    const g = game()
    const state = run(freshState(g), g, 'coffee')
    expect(statValue(state, g, 'energy')).toBe(60)
    expect(state.stats.energy).toBe(50)
    expect(holds(state, g, { stat: 'energy', gte: 60 })).toBe(true)
    expect(view(state, g).statsById.energy.value).toBe(60)
    // A derived stat reads the changed value.
    expect(statValue(state, g, 'stamina')).toBe(120)
    // A cost is checked against what the stat reads.
    expect(whyNot(state, g, { type: 'action', id: 'climb' })).toBeUndefined()
    expect(whyNot(freshState(g), g, { type: 'action', id: 'climb' })).toBeTruthy()
    // Effects write the kept value underneath.
    const tired = run(state, g, 'tire')
    expect(tired.stats.energy).toBe(40)
    expect(statValue(tired, g, 'energy')).toBe(50)
  })

  it('run their start effects, count down at the end of each turn, and run their end effects when they run out', () => {
    const g = game()
    let state = run(freshState(g), g, 'coffee')
    expect(state.kv.buzzing).toBe(true)
    expect(shown(state, g).active).toEqual([
      { id: 'caffeinated', name: 'Caffeinated', description: '', turnsLeft: 2, stacks: 1, modifiers: [{ stat: 'energy', add: 10 }] },
    ])
    state = run(state, g, 'rest')
    expect(shown(state, g).active[0].turnsLeft).toBe(1)
    expect(holds(state, g, statuses.active('caffeinated'))).toBe(true)
    state = run(state, g, 'rest')
    expect(shown(state, g).active).toEqual([])
    expect(holds(state, g, statuses.active('caffeinated'))).toBe(false)
    expect(state.kv.buzzing).toBe(false)
    expect(statValue(state, g, 'energy')).toBe(50)
  })

  it('refresh by default: applied again, the turns start over and its start effects do not run again', () => {
    const g = game([{ id: 'count', name: 'Counted', turns: 2, effects: { start: [{ stat: 'sneezes', by: 1 }] } }])
    let state = run(freshState(g), g, 'rest')
    state = apply(state, g, { type: 'custom', name: 'statuses/apply', with: { id: 'count' } }).state
    state = run(state, g, 'rest')
    state = apply(state, g, { type: 'custom', name: 'statuses/apply', with: { id: 'count' } }).state
    expect(shown(state, g).active[0]).toMatchObject({ turnsLeft: 2, stacks: 1 })
    expect(state.stats.sneezes).toBe(1)
  })

  it('stack up to their max, each stack with its own turns, modifiers and hooks', () => {
    const g = game()
    let state = run(freshState(g), g, 'sneeze', 'rest', 'sneeze')
    expect(shown(state, g).active[0]).toMatchObject({ stacks: 2, turnsLeft: 3, modifiers: [{ stat: 'energy', multiply: 0.8 * 0.8 }] })
    expect(statValue(state, g, 'energy')).toBeCloseTo(32)
    expect(state.stats.sneezes).toBe(2)
    expect(holds(state, g, statuses.active('cold', { gte: 2 }))).toBe(true)
    expect(holds(state, g, statuses.active('cold', { gte: 3 }))).toBe(false)
    // One coin a turn for the first stack's first turn, then two a turn.
    expect(state.stats.coins).toBe(19)
    state = run(state, g, 'sneeze', 'sneeze')
    // At three, a fourth takes the oldest off and puts a fresh one on: no start effects.
    expect(shown(state, g).active[0]).toMatchObject({ stacks: 3 })
    expect(state.stats.sneezes).toBe(3)
    // The oldest stacks run out first, each running its end effects.
    state = run(state, g, 'rest', 'rest')
    expect(state.stats.coins).toBe(19 - 3 - 3)
    expect(state.stats.recovered).toBe(0)
    state = run(state, g, 'rest')
    expect(state.stats.recovered).toBe(3)
    expect(shown(state, g).active).toEqual([])
  })

  it('come off with statuses/remove, running the end effects only when asked', () => {
    const g = game()
    const sick = run(freshState(g), g, 'sneeze', 'sneeze')
    const cured = run(sick, g, 'cure')
    expect(holds(cured, g, statuses.active('cold'))).toBe(false)
    expect(cured.stats.recovered).toBe(0)
    const fully = run(sick, g, 'cureFully')
    expect(fully.stats.recovered).toBe(2)
  })

  it('last the turn that is starting when a hook applies them as a turn ends', () => {
    const rested: StatusDef = { id: 'rested', name: 'Rested', turns: 1, effects: { turn: [{ stat: 'coins', by: 1 }], end: [{ stat: 'recovered', by: 1 }] } }
    // Turns 1 and 2 begin rested; the refresh into turn 2 keeps it on.
    const g = game([rested], { onTurn: (state, { apply }) => (state.turn <= 2 ? apply([statuses.apply('rested')], state) : state) })
    let state = run(freshState(g), g, 'rest')
    expect(shown(state, g).active).toMatchObject([{ id: 'rested', turnsLeft: 1, stacks: 1 }])
    // It wasn't on during the turn that ended, so its `turn` effects wait for the end of this one.
    expect(state.stats.coins).toBe(20)
    state = run(state, g, 'rest')
    expect(shown(state, g).active).toMatchObject([{ id: 'rested', turnsLeft: 1 }])
    expect(state.stats).toMatchObject({ coins: 21, recovered: 0 })
    state = run(state, g, 'rest')
    expect(shown(state, g).active).toEqual([])
    expect(state.stats).toMatchObject({ coins: 22, recovered: 1 })
  })

  it('last the turn that is starting when another status’s turn or end effects apply them', () => {
    const after: StatusDef = { id: 'after', name: 'After', turns: 1 }
    for (const when of ['turn', 'end'] as const) {
      const g = game([after, { id: 'first', name: 'First', turns: 1, effects: { start: [], [when]: [statuses.apply('after')] } }])
      let state = apply(freshState(g), g, { type: 'custom', name: 'statuses/apply', with: { id: 'first' } }).state
      state = run(state, g, 'rest')
      expect(shown(state, g).active).toMatchObject([{ id: 'after', turnsLeft: 1 }])
      expect(shown(run(state, g, 'rest'), g).active).toEqual([])
    }
  })

  it('load a save from before a stack kept the turn it ends at', () => {
    const g = game()
    const now = run(freshState(g), g, 'rest', 'sneeze', 'rest', 'sneeze')
    const old = { ...now, plugins: { ...now.plugins, statuses: { version: 1, state: { active: [{ id: 'cold', left: [2, 3] }] } } } }
    expect(loadState(JSON.parse(JSON.stringify(old)), g)).toEqual({ ok: true, value: now })
  })

  it('take commands, refused for an unknown status or one that is not active', () => {
    const g = game()
    const remove: Command = { type: 'custom', name: 'statuses/remove', with: { id: 'cold' } }
    expect(whyNot(freshState(g), g, remove)).toBe('That isn’t affecting you.')
    expect(whyNot(freshState(g), g, { type: 'custom', name: 'statuses/apply', with: { id: 'flu' } })).toBe('Nothing like that can happen.')
    const sick = run(freshState(g), g, 'sneeze')
    expect(holds(apply(sick, g, remove).state, g, statuses.active('cold'))).toBe(false)
  })

  it('replay exactly from a command log', () => {
    const g = game()
    const runner = createRunner(g, freshState(g))
    for (const id of ['sneeze', 'coffee', 'rest', 'sneeze', 'rest', 'rest']) runner.apply({ type: 'action', id })
    expect(replay(g, runner.log())).toEqual({ ok: true, value: runner.state })
  })

  it('load an old save that has no state for the plugin', () => {
    const g = game()
    const { plugins: _none, ...old } = freshState(g)
    const loadedRead = loadState(JSON.parse(JSON.stringify({ ...old, plugins: {} })), g)
    if (!loadedRead.ok) throw new Error(loadedRead.reason)
    const loaded = loadedRead.value
    expect(shown(loaded, g).active).toEqual([])
    expect(statValue(run(loaded, g, 'coffee'), g, 'energy')).toBe(60)
  })

  it('report statuses that name what the game does not have, and their own mistakes', () => {
    const loaded = loadGame(
      [
        {
          name: 'mod',
          stats: [{ id: 'energy', label: 'Energy' }],
          actions: [{ id: 'x', effects: [statuses.apply('flu')] }],
          data: {
            statuses: {
              statuses: [
                {
                  id: 'bad',
                  name: 'Bad',
                  turns: 0,
                  max: 2,
                  modifiers: [{ stat: 'luck', add: 1 }],
                  effects: { end: [{ create: 'thing' }] },
                },
              ],
            },
          },
        },
      ],
      { id: 'g', title: 'g', plugins: [statuses()] },
    )
    expect(loaded.problems.map((problem) => `${problem.where}: ${problem.what}`)).toEqual([
      'action x: unknown status "flu"',
      'statuses bad: unknown stat "luck"',
      'statuses bad: effects.end: unknown kind "thing"',
      'statuses bad: turns must be 1 or more',
      'statuses bad: max only applies with reapply: "stack"',
    ])
  })
})
