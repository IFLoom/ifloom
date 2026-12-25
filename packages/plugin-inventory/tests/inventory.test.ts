import { describe, expect, it } from 'vitest'
import { applyEffects, holds, loadGame, startingState, statValue, view, whyNot, type Content, type Game, type GameState } from '@ifloom/engine'
import type { Plugin } from '@ifloom/engine/plugin'
import { freshState, loadChecked, play } from '@ifloom/engine/testing'
import { cast } from '@ifloom/plugin-cast'
import { places, type PlacesView } from '@ifloom/plugin-places'
import { shop } from '@ifloom/plugin-shop'
import { wardrobe } from '@ifloom/plugin-wardrobe'
import { heldBy, heldCount, holderOf, inventory } from '../src/index.ts'

/** A picnic: food that stacks, a torch that is kept, a stone that does nothing, a friend who holds things and a ring that is one of a kind. */
const picnic: Content = {
  name: 'picnic',
  stats: [{ id: 'energy', label: 'Energy', start: 10 }],
  kinds: [
    { id: 'food', label: 'Food', listed: false },
    { id: 'gear', label: 'Gear', listed: false },
    { id: 'friend', label: 'Friend', unique: true, listed: false },
    { id: 'ring', label: 'Ring', unique: true, listed: false },
  ],
  entities: [
    {
      id: 'apple',
      of: 'food',
      name: 'apple',
      description: 'Crisp.',
      traits: { ...inventory.at({ player: 2 }), ...inventory.usable('Eat the apple', [{ stat: 'energy', by: 5 }]) },
    },
    {
      id: 'torch',
      of: 'gear',
      name: 'torch',
      traits: { ...inventory.at('player'), ...inventory.usable('Switch it on', [{ kv: 'lit', to: true }], { keep: true }) },
    },
    { id: 'stone', of: 'gear', name: 'stone', traits: { ...inventory.at('player') } },
    { id: 'kim', of: 'friend', name: 'Kim' },
    { id: 'band', of: 'ring', name: 'band', traits: { ...inventory.at('friend:kim') } },
  ],
}

function game(extra: Content[] = [], plugins: Plugin[] = [inventory()], base: { receivers?: string[] } = {}): Game {
  return loadChecked([picnic, ...extra], { id: 'picnic', title: 'Picnic', plugins, ...base })
}

const shown = (g: Game, state: GameState) => view(state, g).plugins.inventory!

describe('the inventory alone', () => {
  it('starts things where their inventory/at trait says, with nothing in the save', () => {
    const g = game()
    const state = startingState(g)
    expect(state.plugins.inventory.state).toEqual({ held: {} })
    expect(heldBy(state, g, 'player')).toEqual([
      { ref: 'food:apple', count: 2 },
      { ref: 'gear:torch', count: 1 },
      { ref: 'gear:stone', count: 1 },
    ])
    expect(holderOf(state, g, 'ring:band')).toBe('friend:kim')
  })

  it('shows what you hold, with a button for each thing that does something', () => {
    const g = game()
    const things = shown(g, freshState(g)).things
    expect(things.map((thing) => [thing.ref, thing.count, thing.use?.label ?? null])).toEqual([
      ['food:apple', 2, 'Eat the apple'],
      ['gear:torch', 1, 'Switch it on'],
      ['gear:stone', 1, null],
    ])
    expect(things[0]).toMatchObject({ name: 'apple', description: 'Crisp.', image: null, at: 'player' })
    expect(things[0].use?.command).toEqual({ type: 'custom', name: 'inventory/use', with: { id: 'food:apple' } })
  })

  it('takes what receive gives, gives back what release takes, and counts it for owned', () => {
    const g = game()
    let state = applyEffects(startingState(g), g, [
      { receive: 'food:apple', by: 3 },
      { receive: 'food:apple', to: 'friend:kim' },
    ])
    expect(heldCount(state, g, 'food:apple')).toBe(5)
    expect(heldCount(state, g, 'food:apple', 'friend:kim')).toBe(1)
    expect(holds(state, g, { owned: 'food:apple', gte: 5 })).toBe(true)
    expect(holds(state, g, { owned: 'food:apple', of: 'friend:kim', gte: 1, lte: 1 })).toBe(true)
    state = applyEffects(state, g, [
      { release: 'food:apple', by: 4 },
      { release: 'food:apple', by: 9, from: 'friend:kim' },
    ])
    expect(heldCount(state, g, 'food:apple')).toBe(1)
    expect(heldCount(state, g, 'food:apple', 'friend:kim')).toBe(0)
  })

  it('moves and sets counts with its own effects, and reads them as a value', () => {
    const g = game()
    let state = applyEffects(startingState(g), g, [inventory.move('food:apple', 'friend:kim', { by: 1 }), inventory.set('gear:stone', 4)])
    expect(heldCount(state, g, 'food:apple')).toBe(1)
    expect(heldCount(state, g, 'food:apple', 'friend:kim')).toBe(1)
    expect(heldCount(state, g, 'gear:stone')).toBe(4)
    expect(holds(state, g, { value: 'inventory/count', with: { entity: 'gear:stone' }, is: 4 })).toBe(true)
    expect(holds(state, g, { value: 'inventory/count', with: { entity: 'food:apple', at: 'friend:kim' }, is: 1 })).toBe(true)
    // Never below 0, never into itself.
    state = applyEffects(state, g, [inventory.set('gear:stone', -3), inventory.move('ring:band', 'ring:band', { from: 'friend:kim' })])
    expect(heldCount(state, g, 'gear:stone')).toBe(0)
    expect(holderOf(state, g, 'ring:band')).toBe('friend:kim')
  })

  it('keeps a unique thing in one place, taking it from whoever had it', () => {
    const g = game()
    const state = applyEffects(startingState(g), g, [{ receive: 'ring:band', by: 2 }])
    expect(heldCount(state, g, 'ring:band')).toBe(1)
    expect(heldCount(state, g, 'ring:band', 'friend:kim')).toBe(0)
  })

  it('forgets what a removed entity held, and a removed thing', () => {
    const g = game()
    const state = applyEffects(startingState(g), g, [{ remove: 'friend:kim' }, { remove: 'gear:stone' }])
    expect(holderOf(state, g, 'ring:band')).toBeUndefined()
    expect(heldBy(state, g, 'player').map((entry) => entry.ref)).toEqual(['food:apple', 'gear:torch'])
  })

  it('uses one: its effects run and one is spent, unless it is kept', () => {
    const g = game()
    const ate = play(freshState(g), g, inventory.use('food:apple'))
    expect(statValue(ate, g, 'energy')).toBe(15)
    expect(heldCount(ate, g, 'food:apple')).toBe(1)
    const lit = play(ate, g, inventory.use('gear:torch'))
    expect(lit.kv.lit).toBe(true)
    expect(heldCount(lit, g, 'gear:torch')).toBe(1)
    const gone = play(ate, g, inventory.use('food:apple'))
    expect(shown(g, gone).things.map((thing) => thing.ref)).toEqual(['gear:torch', 'gear:stone'])
  })

  it('says why it can’t', () => {
    const g = game()
    const state = freshState(g)
    expect(whyNot(state, g, inventory.use('gear:stone'))).toBe('The stone does not do anything.')
    expect(whyNot(state, g, inventory.use('food:pear'))).toBe('There is no such thing.')
    const none = play(state, g, inventory.drop('gear:stone'))
    expect(whyNot(none, g, inventory.drop('gear:stone'))).toBe('You have no stone.')
    expect(whyNot(state, g, inventory.give('food:apple', 'food:apple'))).toBe('You can’t give things to apple.')
    expect(whyNot(state, g, inventory.give('food:apple', 'you'))).toBe('You already have it.')
  })

  it('drops one, which is gone with nowhere to put it', () => {
    const g = game()
    const dropped = play(freshState(g), g, inventory.drop('food:apple'))
    expect(heldCount(dropped, g, 'food:apple')).toBe(1)
  })

  it('gives one to someone who can hold things', () => {
    const g = game()
    const given = play(freshState(g), g, inventory.give('food:apple', 'friend:kim'))
    expect(heldCount(given, g, 'food:apple')).toBe(1)
    expect(heldCount(given, g, 'food:apple', 'friend:kim')).toBe(1)
    expect(shown(g, given).things[0].count).toBe(1)
  })

  it('shows only the kinds the content asks for', () => {
    const g = game([{ name: 'gear only', data: { inventory: { kinds: [{ id: 'gear' }] } } }])
    expect(shown(g, freshState(g)).things.map((thing) => thing.ref)).toEqual(['gear:torch', 'gear:stone'])
  })

  it('works on a thing made in play like another, through its trait', () => {
    const g = game([
      { name: 'bag', actions: [{ id: 'pick', effects: [{ create: 'food', like: 'food:apple', with: { id: 'windfall' }, effects: [{ receive: '$' }] }] }] },
    ])
    const picked = play(freshState(g), g, { type: 'action', id: 'pick' })
    const windfall = shown(g, picked).things.find((thing) => thing.ref === 'food:windfall')
    expect(windfall?.use?.label).toBe('Eat the apple')
    expect(statValue(play(picked, g, inventory.use('food:windfall')), g, 'energy')).toBe(15)
  })

  it('carries what carryOver lists into a New Game+, with things made in play', () => {
    const made = (g: Game) =>
      applyEffects(startingState(g), g, [
        { create: 'food', like: 'food:apple', with: { id: 'jam' }, effects: [{ receive: '$', by: 2 }] },
        inventory.set('food:apple', 7),
      ])
    const some = game([], [inventory({ carryOver: ['food:apple'] })])
    let plus = startingState(some, { carry: made(some) })
    expect(heldCount(plus, some, 'food:apple')).toBe(7)
    expect(heldCount(plus, some, 'food:jam')).toBe(0)
    const all = game([], [inventory({ carryOver: 'all' })])
    plus = startingState(all, { carry: made(all) })
    expect(heldCount(plus, all, 'food:jam')).toBe(2)
    expect(plus.entities.food?.jam).toEqual({ like: 'food:apple' })
    // Without carryOver, it starts fresh.
    const none = game()
    expect(heldCount(startingState(none, { carry: made(none) }), none, 'food:apple')).toBe(2)
  })

  it('reports what content gets wrong', () => {
    const loaded = loadGame(
      [
        { name: 'base', actions: [{ id: 'x', label: 'x', command: inventory.use('food:plum') }] },
        picnic,
        {
          name: 'broken',
          kinds: [{ id: 'box', label: 'Box', unique: true }],
          entities: [
            { id: 'pear', of: 'food', name: 'pear', traits: { 'inventory/usable': { label: '', effects: [{ stat: 'joy', by: 1 }] } } },
            { id: 'quince', of: 'food', name: 'quince', traits: { ...inventory.at({ you: 1, 'food:apple': 1, 'food:quince': 2.5 }) } },
            { id: 'a', of: 'box', name: 'A', traits: { ...inventory.at('box:b') } },
            { id: 'b', of: 'box', name: 'B', traits: { ...inventory.at('box:a') } },
            { id: 'lost', of: 'ring', name: 'lost', traits: { ...inventory.at({ player: 1, 'friend:kim': 1 }) } },
          ],
          actions: [{ id: 'eat', effects: [] }],
          data: { inventory: { kinds: [{ id: 'drink' }] } },
        },
      ],
      { id: 'picnic', title: 'Picnic', plugins: [inventory()] },
    )
    const problems = loaded.problems.map((problem) => `${problem.where}: ${problem.what}`)
    for (const expected of [
      'trait inventory/usable on food:pear: a usable thing needs a label for its button',
      'unknown stat "joy"',
      'kinds drink: unknown kind "drink"',
      'unknown entity "food:plum"',
      'inventory/at can\'t be "you" where a thing starts',
      'inventory/at names the entity itself',
      'a count is a whole number above 0',
      '"food:apple" isn\'t someone: its kind "food" isn\'t unique',
      'holders go round in a cycle',
      'a unique thing starts in one place, one of it',
    ])
      expect(
        problems.some((line) => line.includes(expected)),
        `${expected}\n${problems.join('\n')}`,
      ).toBe(true)
  })
})

describe('the inventory with places', () => {
  const park: Content = {
    name: 'park',
    entities: [
      places.location({ id: 'lawn', name: 'Lawn', description: 'Park', exits: ['pond'], body: [] }),
      places.location({ id: 'pond', name: 'Pond', description: 'Park', exits: ['lawn'], body: [] }),
    ],
  }

  it('drops a thing where you are, where it lies until it is picked up again', () => {
    const g = game([park], [inventory(), places({ start: 'lawn' })])
    const dropped = play(freshState(g), g, inventory.drop('gear:stone'))
    expect(heldCount(dropped, g, 'gear:stone')).toBe(0)
    const lying = (state: GameState) => (view(state, g).plugins.places as PlacesView).things.map((thing) => thing.ref)
    expect(lying(dropped)).toEqual(['gear:stone'])
    // Somewhere else it isn't there; back on the lawn, it is.
    expect(lying(play(dropped, g, places.go('pond')))).toEqual([])
    const back = play(dropped, g, places.go('pond'), places.go('lawn'), places.pickUp('gear:stone'))
    expect(heldCount(back, g, 'gear:stone')).toBe(1)
    expect(lying(back)).toEqual([])
  })
})

describe('the inventory with the cast', () => {
  const town: Content = {
    name: 'town',
    stats: [{ id: 'friendship', label: 'Friendship', of: 'character' }],
    scenes: [{ id: 'ava.hi', body: [{ prose: 'ava.hi' }], choices: [{ id: 'bye', label: 'Bye', effects: [{ scene: null }] }] }],
    prose: { 'ava.hi': 'Hi.' },
    entities: [cast.person({ id: 'ava', name: 'Ava', talk: 'ava.hi' })],
  }

  it('gives a thing to a character, who holds it', () => {
    const g = game([town], [inventory(), cast()])
    const given = play(freshState(g), g, inventory.give('food:apple', cast.character('ava')))
    expect(heldCount(given, g, 'food:apple', cast.character('ava'))).toBe(1)
  })

  it('gives to the protagonist being played, and spends theirs before the player’s', () => {
    const g = game([{ ...town, actions: [{ id: 'be', effects: [{ you: cast.character('ava') }, { receive: 'food:apple' }] }] }], [inventory(), cast()])
    const played = play(freshState(g), g, { type: 'action', id: 'be' })
    expect(shown(g, played).things.map((thing) => [thing.ref, thing.at])).toEqual([
      ['food:apple', 'character:ava'],
      ['food:apple', 'player'],
      ['gear:torch', 'player'],
      ['gear:stone', 'player'],
    ])
    // What you own counts the protagonist's and the player's own.
    expect(holds(played, g, { owned: 'food:apple', gte: 3, lte: 3 })).toBe(true)
    const ate = play(played, g, inventory.use('food:apple'))
    expect(heldCount(ate, g, 'food:apple', cast.character('ava'))).toBe(0)
    expect(heldCount(ate, g, 'food:apple', 'player')).toBe(2)
    // Released, the protagonist's go first, then the player's.
    const spent = applyEffects(played, g, [{ release: 'food:apple', by: 2 }])
    expect(heldCount(spent, g, 'food:apple', cast.character('ava'))).toBe(0)
    expect(heldCount(spent, g, 'food:apple', 'player')).toBe(1)
  })
})

describe('the inventory with the shop and the wardrobe', () => {
  const market: Content = {
    name: 'market',
    stats: [{ id: 'coins', label: 'Coins', start: 20, spendable: true }],
    kinds: [{ id: 'clothing', label: 'Clothing', unique: true, listed: false }],
    entities: [
      { id: 'scarf', of: 'clothing', name: 'scarf', traits: { ...wardrobe.wearable('neck'), ...shop.sellable({ coins: 8 }) } },
      { id: 'pie', of: 'food', name: 'pie', traits: { ...inventory.usable('Eat the pie', [{ stat: 'energy', by: 20 }]), ...shop.sellable({ coins: 3 }) } },
      shop.vendor({ id: 'stall', name: 'Stall', goods: [{ entity: 'clothing:scarf', stock: 1 }, { entity: 'food:pie' }] }),
    ],
    data: {
      wardrobe: { slots: [{ id: 'neck', label: 'Neck' }] },
    },
  }

  it('sends clothes bought to the wardrobe and the rest to the inventory, each plugin knowing nothing of the others', () => {
    const g = game([market], [inventory(), shop(), wardrobe()], { receivers: ['wardrobe', 'inventory'] })
    let state = play(freshState(g), g, shop.buy('stall', 'clothing:scarf'), shop.buy('stall', 'food:pie'), wardrobe.wear('clothing:scarf'))
    expect(state.stats.coins).toBe(9)
    expect(holds(state, g, wardrobe.wearing('clothing:scarf'))).toBe(true)
    expect(heldCount(state, g, 'clothing:scarf')).toBe(0)
    expect(shown(g, state).things.find((thing) => thing.ref === 'food:pie')?.use?.label).toBe('Eat the pie')
    state = play(state, g, inventory.use('food:pie'))
    expect(statValue(state, g, 'energy')).toBe(30)
  })

  it('leaves each one working without the others', () => {
    for (const plugins of [[shop()], [wardrobe()], [inventory()], [shop(), wardrobe()]] as Plugin[][]) {
      // Each one's data only where the game has it; the traits of the ones it lacks ride along unread.
      const data = Object.fromEntries(Object.entries(market.data ?? {}).filter(([id]) => plugins.some((plugin) => plugin.id === id)))
      // The stall is the shop's: its kind comes with the shop.
      const has = (id: string) => plugins.some((plugin) => plugin.id === id)
      const entities = (market.entities ?? []).filter((entity) => entity.of !== 'vendor' || has('shop'))
      const loaded = loadGame([picnic, { ...market, data, entities }], { id: 'picnic', title: 'Picnic', plugins })
      // A shop with nothing to keep what it sells is told so: its goods would need `deliver: false` and flags.
      const keeps = has('inventory') || has('wardrobe')
      const problems = loaded.problems.filter((problem) => keeps || !problem.what.includes('no plugin of the game keeps things'))
      expect(problems, plugins.map((plugin) => plugin.id).join()).toEqual([])
    }
  })
})

describe('the label of a usable thing', () => {
  it('has its tokens checked', () => {
    const { problems } = loadGame(
      [
        {
          kinds: [{ id: 'food', label: 'Food' }],
          entities: [{ of: 'food', id: 'apple', name: 'Apple', traits: { ...inventory.usable('Eat it {{mood.wrod}}', []) } }],
        },
      ],
      { id: 'demo', title: 'Demo', plugins: [inventory()] },
    )
    expect(problems.map((problem) => problem.what).join()).toContain('{{mood.wrod}} names no phrase')
  })
})
