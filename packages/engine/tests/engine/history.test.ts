import { describe, expect, it } from 'vitest'
import { amountOf } from '../../src/amount.ts'
import { describeProblem } from '../../src/check.ts'
import { loadState, startingState } from '../../src/intake.ts'
import { loadGame, type Content } from '../../src/loader.ts'
import { applyEffects } from '../../src/reduce.ts'
import { statHistory, type StatDef } from '../../src/stats.ts'
import type { Amount, Effect, GameState } from '../../src/types.ts'
import { view } from '../../src/view.ts'

const town = (mood: Partial<StatDef> = {}, more: Partial<Content> = {}) =>
  loadGame(
    [
      {
        name: 'town',
        kinds: [{ id: 'street', label: 'Street', unique: true }],
        links: [{ id: 'next', from: 'street', to: 'street', both: true, label: 'Next to' }],
        stats: [
          { id: 'mood', label: 'Mood', start: 50, history: 3, ...mood },
          { id: 'coins', label: 'Coins', start: 5 },
          { id: 'rent', label: 'Rent', of: 'street', start: 10, history: 2 },
          { id: 'noise', label: 'Noise', of: 'next', start: 1, history: 2 },
        ],
        entities: [
          { id: 'high', of: 'street', name: 'High Street', links: { next: ['mill'] } },
          { id: 'mill', of: 'street', name: 'Mill Lane' },
        ],
        ...more,
      },
    ],
    { id: 'town', title: 'Town' },
  )
const down: Effect = { stat: 'mood', by: -5 }
const turn: Effect = { turn: true }
const ago = (n: number): Amount => ({ stat: 'mood', ago: n })

describe('a stat’s history', () => {
  it('keeps what it read as each turn began, from the start of the game', () => {
    const { game, problems } = town()
    expect(problems).toEqual([])
    const start = startingState(game)
    expect(statHistory(start, game, 'mood')).toEqual([50])
    const state = applyEffects(start, game, [down, turn, down, turn, down])
    expect(statHistory(state, game, 'mood')).toEqual([50, 45, 40])
    expect([1, 2, 3, 9].map((n) => amountOf(state, game, ago(n)))).toEqual([40, 45, 50, 50])
    // Three turns back, and the one beginning.
    expect(statHistory(applyEffects(state, game, [{ turn: { by: 3 } }]), game, 'mood')).toEqual([40, 35, 35, 35])
    expect(statHistory(state, game, 'coins')).toEqual([])
    expect(view(state, game).statsById.mood).toMatchObject({ value: 35, history: [50, 45, 40] })
    expect(view(state, game).statsById.coins).not.toHaveProperty('history')
  })

  it('is kept for each entity and each link, and goes with them', () => {
    const { game } = town()
    const state = applyEffects(startingState(game), game, [
      { stat: 'rent', of: 'street:mill', by: 5 },
      { stat: 'noise', of: 'street:mill', toward: 'street:high', by: 2 },
      turn,
    ])
    expect(state.history).toEqual({
      mood: { player: [50, 50] },
      rent: { 'street:high': [10, 10], 'street:mill': [10, 15] },
      noise: { 'street:high street:mill': [1, 3] },
    })
    expect(amountOf(state, game, { stat: 'rent', of: 'street:mill', ago: 2 })).toBe(10)
    expect(amountOf(state, game, { stat: 'noise', of: 'street:mill', toward: 'street:high', ago: 1 })).toBe(3)
    const mill = view(state, game).entities[0]!.entries[1]!
    expect([mill.stats[0]!.history, mill.links[0]!.entries[0]!.stats[0]!.history]).toEqual([
      [10, 15],
      [1, 3],
    ])
    const closed = applyEffects(state, game, [{ remove: 'street:mill' }])
    expect(amountOf(closed, game, { stat: 'rent', of: 'street:mill', ago: 2 })).toBe(0)
    expect(Object.keys(applyEffects(closed, game, [turn]).history.rent!)).toEqual(['street:high'])
  })

  it('starts from now in a save from before it', () => {
    const { game } = town()
    const { history: _none, ...old } = applyEffects(startingState(game), game, [down, turn])
    const loaded = loadState(old, game)
    if (!loaded.ok) throw new Error(loaded.reason)
    const state: GameState = loaded.value
    expect(amountOf(state, game, ago(2))).toBe(45)
    expect(statHistory(applyEffects(state, game, [down, turn]), game, 'mood')).toEqual([40])
  })

  it('lets a derived stat follow its own past', () => {
    // Halfway to the coins each turn.
    const { game, problems } = town({ start: undefined, derive: { scale: { sum: [{ stat: 'mood', ago: 1 }, 'coins'] }, by: 0.5 } })
    expect(problems).toEqual([])
    const state = applyEffects(startingState(game), game, [{ stat: 'coins', to: 80 }, turn, turn])
    expect(statHistory(state, game, 'mood')).toEqual([2.5, 41.25, 60.625])
  })

  it('is reported when it cannot be read', () => {
    const asks = (amount: unknown, mood: Partial<StatDef> = {}) =>
      town(mood, { triggers: [{ id: 't', when: { stat: 'coins', gte: amount as Amount }, effects: [] }] }).problems.map((one) =>
        describeProblem(one).split(' · ').at(-1),
      )
    expect(asks({ stat: 'mood', ago: 4 })).toEqual([])
    expect(asks({ stat: 'mood', ago: 5 })).toEqual(['stat "mood" keeps 3 turns, so ago: 5 reads no further back'])
    expect(asks({ stat: 'coins', ago: 1 })).toEqual(['stat "coins" keeps no history: give it one to read it with ago'])
    expect(asks({ stat: 'mood', ago: 0 })).toEqual(['ago is a whole number of turns, from 1, not 0'])
    expect(asks(1, { history: 0 })).toEqual(['history is a whole number of turns, from 1; this one is 0'])
  })
})
