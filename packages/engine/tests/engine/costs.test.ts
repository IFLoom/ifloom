import { describe, expect, it } from 'vitest'
import { effectsOf, whyNot } from '../../src/availability.ts'
import { definePlugin } from '../../src/plugin.ts'
import { apply } from '../../src/reduce.ts'
import { renderAction } from '../../src/screen.ts'
import { view } from '../../src/view.ts'
import type { ActionDef, Game } from '../../src/game.ts'
import type { Choice } from '../../src/scene.ts'
import type { GameState } from '../../src/types.ts'
import { begin, fixture } from '../fixtures/town.ts'

/** A stall whose commands only say what they cost, with a price note for time passing. */
const stall = definePlugin({
  id: 'stall',
  version: 1,
  price: (_state, { effects }) => (effects.some((effect) => 'kv' in effect && effect.kv === 'queued') ? ['a short wait'] : []),
  actions: (state) =>
    (state.stats.coins ?? 0) >= 8 ? [{ id: 'cake', label: 'Buy a cake', cost: { stats: { coins: 8 } }, effects: [{ kv: 'cake', to: true }] }] : [],
  commands: {
    apple: {
      cost: (_state, args) => ({ stats: { coins: Number(args.price ?? 1) } }),
      effectsOf: () => [{ kv: 'queued', to: true }],
      run: (state, _args, { apply: run, before }) =>
        run([
          { kv: 'queued', to: true },
          { kv: 'had', to: before.stats.coins },
          { kv: 'left', to: state.stats.coins },
        ]),
    },
    look: { run: (state) => state },
  },
})

const apple = (price: number) => ({ type: 'custom', name: 'stall/apple', with: { price } }) as const

function game(more: Partial<Game> = {}): Game {
  return { ...fixture(), plugins: [stall], ...more }
}

/** The game with its open scene offering one choice, and the player with some coins. */
function counter(choice: Partial<Choice>, coins: number): { game: Game; state: GameState } {
  const g = game()
  const made = { ...g, scenes: [...g.scenes, { id: 'counter', body: [], choices: [{ id: 'buy', label: 'Buy', effects: [], ...choice }] }] }
  return { game: made, state: withCoins({ ...begin(made), sceneId: 'counter' }, coins) }
}

const withCoins = (state: GameState, coins: number): GameState => ({ ...state, stats: { ...state.stats, coins } })

describe('what a plugin’s command costs', () => {
  it('is its button’s price, written through the stat’s format', () => {
    const g = game()
    const button = renderAction(begin(g), g, { id: 'apple', label: 'Buy an apple', command: apple(2) })
    expect(button.price).toEqual({ stats: [{ id: 'coins', amount: 2, text: '2c' }], notes: ['a short wait'], text: '2c · a short wait' })
    expect(renderAction(begin(g), g, { id: 'look', label: 'Look', command: { type: 'custom', name: 'stall/look' } }).price).toBeUndefined()
  })

  it('is refused by the engine when the player can’t pay, and taken before it runs', () => {
    const g = game()
    expect(whyNot(withCoins(begin(g), 1), g, apple(2))).toBe('Not enough coins.')
    const { state } = apply(withCoins(begin(g), 9), g, apple(2))
    expect(state.stats.coins).toBe(7)
    expect(state.kv).toMatchObject({ had: 9, left: 7 })
  })
})

describe('one bill for a command and the one it sends', () => {
  it('counts the sent command’s cost once in a choice’s price, and keeps its notes', () => {
    const { game: g, state } = counter({ command: apple(8) }, 10)
    expect(view(state, g).scene.choices[0].price).toMatchObject({ stats: [{ id: 'coins', amount: 8 }], notes: ['a short wait'] })
    expect(apply(state, g, { type: 'choose', id: 'buy' }).state.stats.coins).toBe(2)
  })

  it('refuses a choice or an action the player can’t pay for in full, naming the total', () => {
    const lacking = { stats: fixture().stats!.map((stat) => (stat.id === 'coins' ? { ...stat, lacking: 'You need {n} coins.' } : stat)) }
    const both: Partial<ActionDef> = { cost: { stats: { coins: 5 } }, command: apple(8) }
    const choice = counter(both, 10)
    const g = { ...choice.game, ...lacking, actions: [{ id: 'trip', label: 'Trip', ...both }] }
    expect(view(choice.state, g).scene.choices[0]).toMatchObject({ price: { stats: [{ amount: 13 }] }, disabled: 'You need 13 coins.' })
    const room = { ...choice.state, sceneId: null }
    for (const [state, command] of [
      [choice.state, { type: 'choose', id: 'buy' }],
      [room, { type: 'action', id: 'trip' }],
    ] as const) {
      expect(apply(state, g, command)).toMatchObject({ ok: false, reason: 'You need 13 coins.' })
      // More than the sent command costs alone, so its own cost isn't what the line names.
      expect(whyNot(withCoins(state, 6), g, command)).toBe('You need 13 coins.')
      expect(apply(withCoins(state, 13), g, command).state).toMatchObject({ stats: { coins: 0 }, kv: { had: 13, left: 0 } })
      expect(effectsOf(state, g, command).filter((effect) => 'stat' in effect)).toEqual([{ stat: 'coins', by: -13 }])
    }
  })

  it('does a plugin’s action offered only while the player has what it costs', () => {
    const g = game()
    const { state } = apply(withCoins(begin(g), 8), g, { type: 'action', id: 'stall/cake' })
    expect(state).toMatchObject({ stats: { coins: 0 }, kv: { cake: true } })
  })

  it('takes a stat no lower than its min, and refuses what that can’t cover', () => {
    const stats = fixture().stats!.map((stat) => (stat.id === 'coins' ? { ...stat, min: 10 } : stat))
    const g = game({ stats })
    expect(whyNot(withCoins(begin(g), 15), g, apple(10))).toBeTruthy()
    expect(apply(withCoins(begin(g), 15), g, apple(5)).state.stats.coins).toBe(10)
  })

  it('is taken before the effects, which read what is left', () => {
    const g = game({ rules: { macros: { note: (state: GameState) => [{ kv: 'seen', to: state.stats.coins }] } } })
    const made: Game = { ...g, actions: [{ id: 'tea', label: 'Tea', cost: { stats: { coins: 3 } }, effects: [{ 'game/note': true }] }] }
    expect(apply(withCoins(begin(made), 9), made, { type: 'action', id: 'tea' }).state.kv.seen).toBe(6)
  })
})
