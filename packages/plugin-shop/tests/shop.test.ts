import { describe, expect, it } from 'vitest'
import {
  SCHEMA,
  commandOf,
  createRunner,
  holds,
  loadGame,
  loadState,
  replay,
  startingState,
  view,
  ownedCount,
  whyNot,
  type Game,
  type GameState,
  type Content,
} from '@ifloom/engine'
import { definePlugin, type Plugin } from '@ifloom/engine/plugin'
import { freshState, loadChecked, play } from '@ifloom/engine/testing'
import { calendar } from '@ifloom/plugin-calendar'
import { places } from '@ifloom/plugin-places'
import { shop, vendorOf, vendorsOf, type ShopView } from '../src/index.ts'

/**
 * A bag for these tests, a plugin that keeps things: it takes whatever no receiver before it claims, or only what
 * `claims` says, and counts each thing the player has.
 */
function bag(id = 'bag', claims?: (ref: string) => boolean): Plugin<Record<string, number>> {
  return definePlugin<Record<string, number>>({
    id,
    version: 1,
    start: () => ({}),
    receiver: {
      ...(claims ? { claims: (_state, ref) => claims(ref) } : {}),
      receive: (_state, ref, count, _to, { slice, set }) => set({ ...slice, [ref]: (slice[ref] ?? 0) + count }),
      owned: (_state, ref, _of, { slice }) => slice[ref] ?? 0,
      release: (_state, ref, count, _from, { slice, set }) => set({ ...slice, [ref]: (slice[ref] ?? 0) - count }),
    },
  })
}

/** How many of a thing the player owns, across the game's receivers. */
const owned = (state: GameState, g: Game, ref: string) => ownedCount(state, g, ref as `${string}:${string}`)

/** The café counter, in the café only: coffee for coins, three biscuits a day, and half back on a sandwich. */
const counter = shop.vendor({
  id: 'counter',
  name: 'The counter',
  blocked: [places.onlyAt(['cafe'], { string: 'shop/notHere' }, { hide: true }), shop.hours(['morning', 'afternoon'], 'The shutter is down.')],
  buysBack: 0.5,
  goods: [
    { entity: 'food:coffee', price: { coins: 3 } },
    { entity: 'food:biscuit', price: { coins: 2 }, stock: 3, restock: 'day' },
    { entity: 'food:sandwich', price: { coins: 5, energy: 1 } },
    { entity: 'food:cake', price: { coins: 6 }, when: { kv: 'birthday' } },
  ],
})
/** A market stall marking one thing a day down by half. */
const stall = shop.vendor({
  id: 'stall',
  name: 'Fruit stall',
  discounts: { off: 0.5 },
  goods: ['apple', 'pear', 'plum', 'fig'].map((id) => ({ entity: `fruit:${id}` })),
})

/** Food the counter prices itself; fruit priced by its \`shop/sellable\` trait, on the kind. */
const things: Content = {
  kinds: [
    { id: 'food', label: 'Food', listed: false },
    { id: 'fruit', label: 'Fruit', listed: false, traits: { ...shop.sellable({ coins: 4 }) } },
  ],
  entities: [
    ...['coffee', 'biscuit', 'sandwich', 'cake'].map((id) => ({ id, of: 'food', name: id })),
    ...['apple', 'pear', 'plum', 'fig'].map((id) => ({ id, of: 'fruit', name: id })),
  ],
}

const place = (id: string, exits: string[]) => places.location({ id, name: id, exits, body: [] })

function game(...partners: Plugin[]): Game {
  const town: Content = {
    name: 'town',
    stats: [
      { id: 'coins', label: 'Coins', start: 20, max: 999, spendable: true, format: '{n} coins', lacking: 'You need {n} coins.' },
      { id: 'energy', label: 'Energy', start: 50, spendable: true },
    ],
    ...things,
    entities: [
      ...things.entities!,
      counter,
      stall,
      ...(partners.some((plugin) => plugin.id === 'places') ? [place('street', ['cafe']), place('cafe', ['street'])] : []),
    ],
    actions: [
      { id: 'wait', effects: [calendar.pass(1)] },
      { id: 'sleep', effects: [{ turn: true }] },
    ],
  }
  return loadChecked([town], { id: 'g', title: 'g', plugins: [...partners, bag(), shop()] })
}

const fresh = (g: Game, seed = 1) => freshState(g, { seed })
const shown = (state: GameState, g: Game) => view(state, g).plugins.shop as ShopView
const goods = (state: GameState, g: Game, vendor = 'counter') => shown(state, g).vendors.find((entry) => entry.id === vendor)!.goods

describe('the shop, on its own', () => {
  it('shows the counter the open shop panel names as its view’s panel, and none while it is shut', () => {
    const g = game()
    expect(shown(fresh(g), g).panel).toBeNull()
    const open = { ...fresh(g), panel: { panel: 'shop', with: { vendor: 'counter' } } }
    expect(shown(open, g).panel?.id).toBe('counter')
    expect(shown({ ...open, panel: { panel: 'shop', with: { vendor: 'vendor:counter' } } }, g).panel?.id).toBe('counter')
  })

  it('sells for prices in any spendable stat', () => {
    const g = game()
    const state = play(fresh(g), g, shop.buy('counter', 'food:sandwich'), shop.buy('counter', 'food:coffee', 2))
    expect(state.stats).toMatchObject({ coins: 20 - 5 - 6, energy: 49 })
    expect([owned(state, g, 'food:sandwich'), owned(state, g, 'food:coffee')]).toEqual([1, 2])
  })

  it('refuses what the player can’t afford, in the stat’s own words, and greys the button with it', () => {
    const g = game()
    const poor = { ...fresh(g), stats: { coins: 2, energy: 50 } }
    expect(whyNot(poor, g, shop.buy('counter', 'food:coffee'))).toBe('You need 3 coins.')
    const coffee = goods(poor, g).find((good) => good.entity === 'food:coffee')!
    expect(coffee.buy).toMatchObject({
      label: 'coffee',
      disabled: 'You need 3 coins.',
      price: { stats: [{ id: 'coins', amount: 3, text: '3 coins' }] },
      command: commandOf(shop.buy('counter', 'food:coffee')),
    })
  })

  it('sells a good that is on offer only while the player has the coins for it', () => {
    const tart = shop.vendor({ id: 'bakery', name: 'Bakery', goods: [{ entity: 'food:cake', price: { coins: 8 }, when: { stat: 'coins', gte: 8 } }] })
    const g = loadChecked([{ stats: game().stats, ...things, entities: [...things.entities!, tart] }], { id: 'g', title: 'g', plugins: [bag(), shop()] })
    const state = play({ ...fresh(g), stats: { coins: 8, energy: 50 } }, g, shop.buy('bakery', 'food:cake'))
    expect(state.stats.coins).toBe(0)
    expect(owned(state, g, 'food:cake')).toBe(1)
  })

  it('runs out of limited stock, and gets it back each day', () => {
    const g = game()
    let state = play(fresh(g), g, shop.buy('counter', 'food:biscuit', 2), shop.buy('counter', 'food:biscuit'))
    expect(whyNot(state, g, shop.buy('counter', 'food:biscuit'))).toBe('Sold out.')
    expect(holds(state, g, shop.inStock('counter', 'food:biscuit'))).toBe(false)
    expect(goods(state, g).find((good) => good.entity === 'food:biscuit')).toMatchObject({ stock: 0, buy: { disabled: 'Sold out.' } })
    // Without the calendar, a day is a turn.
    state = play(state, g, { type: 'action', id: 'sleep' })
    expect(goods(state, g).find((good) => good.entity === 'food:biscuit')!.stock).toBe(3)
    expect(goods(state, g).find((good) => good.entity === 'food:coffee')!.stock).toBeNull()
  })

  it('buys back at the vendor’s fraction, rounded down, and only what the player has', () => {
    const g = game()
    let state = play(fresh(g), g, shop.buy('counter', 'food:sandwich'))
    expect(goods(state, g).find((good) => good.entity === 'food:sandwich')!.sellFor).toEqual({
      stats: [{ id: 'coins', amount: 2, text: '2 coins' }],
      text: '2 coins',
    })
    state = play(state, g, shop.sell('counter', 'food:sandwich'))
    expect(state.stats.coins).toBe(20 - 5 + 2)
    expect(owned(state, g, 'food:sandwich')).toBe(0)
    expect(whyNot(state, g, shop.sell('counter', 'food:sandwich'))).toBe('You don’t have that.')
    expect(whyNot(play(state, g, shop.buy('stall', 'fruit:apple')), g, shop.sell('stall', 'fruit:apple'))).toBe('They don’t buy things back.')
  })

  it('selling back a limited good puts it back in stock', () => {
    const g = game()
    const state = play(fresh(g), g, shop.buy('counter', 'food:biscuit', 3), shop.sell('counter', 'food:biscuit'))
    expect(goods(state, g).find((good) => good.entity === 'food:biscuit')!.stock).toBe(1)
  })

  it('offers a good only while its condition holds', () => {
    const g = game()
    expect(goods(fresh(g), g).map((good) => good.entity)).toEqual(['food:coffee', 'food:biscuit', 'food:sandwich'])
    expect(whyNot(fresh(g), g, shop.buy('counter', 'food:cake'))).toBe('That isn’t for sale here.')
    const birthday = { ...fresh(g), kv: { birthday: true } }
    expect(goods(birthday, g).map((good) => good.entity)).toContain('food:cake')
  })

  it('marks goods down each day, drawn from the seed, the same on every replay', () => {
    const g = game()
    const marked = (state: GameState) => goods(state, g, 'stall').filter((good) => good.off > 0)
    const today = marked(fresh(g))
    expect(today).toHaveLength(1)
    expect(today[0]).toMatchObject({
      off: 0.5,
      fullPrice: { stats: [{ id: 'coins', amount: 4, text: '4 coins' }] },
      buy: { price: { stats: [{ id: 'coins', amount: 2, text: '2 coins' }] } },
    })
    expect(marked(fresh(g)).map((good) => good.entity)).toEqual(today.map((good) => good.entity))
    const bought = play(fresh(g), g, shop.buy('stall', today[0].entity))
    expect(bought.stats.coins).toBe(18)
    // Different days, and different seeds, mark different goods down.
    const days = new Set(Array.from({ length: 12 }, (_, turn) => marked({ ...fresh(g), turn })[0].entity))
    expect(days.size).toBeGreaterThan(1)
    const seeds = new Set(Array.from({ length: 12 }, (_, seed) => marked(fresh(g, seed))[0].entity))
    expect(seeds.size).toBeGreaterThan(1)
  })

  it('is open everywhere and always without the calendar and places', () => {
    const g = game()
    expect(holds(fresh(g), g, shop.vendorOpen('counter'))).toBe(true)
    expect(shown(fresh(g), g).vendors[0]).toMatchObject({ here: true, closed: null })
  })

  it('replays exactly, and an old save with no state for the plugin loads', () => {
    const g = game()
    const runner = createRunner(g, fresh(g))
    for (const command of [
      shop.buy('counter', 'food:biscuit', 2),
      shop.buy('stall', 'fruit:fig'),
      shop.sell('counter', 'food:biscuit'),
      { type: 'action' as const, id: 'sleep' },
      shop.buy('counter', 'food:biscuit', 3),
    ])
      runner.apply(command)
    expect(replay(g, runner.log())).toEqual({ ok: true, value: runner.state })
    const { plugins: _none, ...old } = fresh(g)
    const loadedRead = loadState(JSON.parse(JSON.stringify({ ...old, plugins: {} })), g)
    if (!loadedRead.ok) throw new Error(loadedRead.reason)
    const loaded = loadedRead.value
    expect(goods(loaded, g).find((good) => good.entity === 'food:biscuit')!.stock).toBe(3)
  })

  it('reports vendors that name what the game does not have, and its own mistakes', () => {
    const loaded = loadGame(
      [
        { name: 'base', actions: [{ id: 'y', label: 'Y', command: shop.buy('kiosk', 'fruit:apple') }] },
        {
          name: 'mod',
          stats: [{ id: 'charm', label: 'Charm' }],
          kinds: [{ id: 'gem', label: 'Gem', unique: true }],
          entities: [
            shop.vendor({
              id: 'bad',
              name: 'Bad',
              buysBack: 2,
              goods: [
                { entity: 'stone:moon', price: { charm: 1 } },
                { entity: 'stone:moon', price: { gold: 1 }, restock: 'day' },
                { entity: 'gem:ruby', stock: 2 },
              ],
            }),
          ],
        },
      ],
      { id: 'g', title: 'g', plugins: [bag(), shop()] },
    )
    expect(loaded.problems.map((problem) => `${problem.where}: ${problem.what}`)).toEqual([
      'action y: unknown entity "vendor:kiosk"',
      'action y: unknown kind "fruit"',
      'trait shop/vendor on vendor:bad: buysBack must be between 0 and 1',
      'trait shop/vendor on vendor:bad: good stone:moon: price in stat "charm", which is not spendable',
      'trait shop/vendor on vendor:bad: sells "stone:moon" twice',
      'trait shop/vendor on vendor:bad: good stone:moon: restock needs a number stock',
      'trait shop/vendor on vendor:bad: good gem:ruby: a unique thing has a stock of 1 at most',
      'trait shop/vendor on vendor:bad: good gem:ruby: no price: give the good a price, or the thing a shop/sellable trait',
      'trait shop/vendor on vendor:bad: good stone:moon: unknown kind "stone"',
      'trait shop/vendor on vendor:bad: good stone:moon: unknown kind "stone"',
      'trait shop/vendor on vendor:bad: good stone:moon: unknown stat "gold"',
      'trait shop/vendor on vendor:bad: good gem:ruby: unknown entity "gem:ruby"',
    ])
  })
})

describe('the shop’s stock, kept by the shop', () => {
  it('makes each vendor an entity of the vendor kind, unlisted, that holds nothing', () => {
    const g = game()
    expect(g.entities?.filter((entity) => entity.of === 'vendor').map((entity) => [entity.id, entity.name])).toEqual([
      ['counter', 'The counter'],
      ['stall', 'Fruit stall'],
    ])
    expect(view(fresh(g), g).entities.find((kind) => kind.id === 'vendor')).toBeUndefined()
    expect(shown(fresh(g), g).vendors[0]).toMatchObject({ id: 'counter', ref: 'vendor:counter', name: 'The counter' })
    // What's left is the shop's to keep, and buying hands the good over with a receive.
    const state = play(fresh(g), g, shop.buy('counter', 'food:biscuit'))
    expect(state.plugins.shop.state).toEqual({ stock: { counter: { 'food:biscuit': { left: 2, at: 0 } } } })
    expect(owned(state, g, 'food:biscuit')).toBe(1)
    expect(goods(state, g).find((good) => good.entity === 'food:coffee')).toMatchObject({ stock: null, owned: 0 })
  })

  it('sells a good with stock once only one, and a number until it runs out', () => {
    const loaded = loadGame(
      [
        {
          name: 'town',
          stats: [{ id: 'coins', label: 'Coins', start: 20, spendable: true }],
          kinds: [{ id: 'jar', label: 'Jar', listed: false }],
          entities: [
            { id: 'honey', of: 'jar', name: 'honey' },
            { id: 'jam', of: 'jar', name: 'jam' },
            shop.vendor({
              id: 'market',
              name: 'Market',
              goods: [
                { entity: 'jar:honey', price: { coins: 1 }, stock: 2 },
                { entity: 'jar:jam', price: { coins: 1 }, stock: 'once' },
              ],
            }),
          ],
        },
      ],
      { id: 'g', title: 'g', plugins: [bag(), shop()] },
    )
    expect(loaded.problems).toEqual([])
    const market = loaded.game
    let state: GameState = fresh(market)
    expect(goods(state, market, 'market').map((good) => good.stock)).toEqual([2, 1])
    state = play(state, market, shop.buy('market', 'jar:honey', 2), shop.buy('market', 'jar:jam'))
    expect(whyNot(state, market, shop.buy('market', 'jar:honey'))).toBe('Sold out.')
    expect(whyNot(state, market, shop.buy('market', 'jar:jam'))).toBe('Sold out.')
    expect([owned(state, market, 'jar:honey'), owned(state, market, 'jar:jam')]).toEqual([2, 1])
  })

  it('takes a thing back with a release', () => {
    const g = game()
    const state = play(fresh(g), g, shop.buy('counter', 'food:sandwich'), shop.sell('counter', 'food:sandwich'))
    expect(state.plugins.bag.state).toEqual({ 'food:sandwich': 0 })
  })

  it('sells a unique thing once, keeps it off the shelf while you have it, and has it back when you sell it back', () => {
    const loaded = loadGame(
      [
        {
          name: 'town',
          stats: [{ id: 'coins', label: 'Coins', start: 20, spendable: true }],
          kinds: [{ id: 'hat', label: 'Hat', unique: true, listed: false }],
          entities: [
            { id: 'bowler', of: 'hat', name: 'bowler', traits: { ...shop.sellable({ coins: 6 }) } },
            shop.vendor({ id: 'milliner', name: 'Milliner', buysBack: 0.5, goods: [{ entity: 'hat:bowler', stock: 1, restock: 'day' }] }),
          ],
          actions: [{ id: 'sleep', effects: [{ turn: true }] }],
        },
      ],
      { id: 'g', title: 'g', plugins: [bag(), shop()] },
    )
    expect(loaded.problems).toEqual([])
    const g = loaded.game
    let state = play(fresh(g), g, shop.buy('milliner', 'hat:bowler'))
    expect(state.stats.coins).toBe(14)
    expect(owned(state, g, 'hat:bowler')).toBe(1)
    expect(whyNot(state, g, shop.buy('milliner', 'hat:bowler'))).toBe('Sold out.')
    // A new day restocks, but never while you have the one there is.
    state = play(state, g, { type: 'action', id: 'sleep' })
    expect(whyNot(state, g, shop.buy('milliner', 'hat:bowler'))).toBe('Sold out.')
    state = play(state, g, shop.sell('milliner', 'hat:bowler'))
    expect(state.stats.coins).toBe(17)
    expect(owned(state, g, 'hat:bowler')).toBe(0)
    expect(whyNot(state, g, shop.buy('milliner', 'hat:bowler'))).toBeUndefined()
  })
})

describe('buying and selling, and what it hands over', () => {
  /** A kitchen game with no plugin that keeps things: the coffee machine is a kv flag, Twine-style. */
  const kitchen: Content = {
    name: 'kitchen',
    stats: [{ id: 'coins', label: 'Coins', start: 100, spendable: true }],
    kinds: [{ id: 'gadget', label: 'Gadget', listed: false }],
    entities: [
      { id: 'coffeeMachine', of: 'gadget', name: 'coffee machine' },
      shop.vendor({
        id: 'store',
        name: 'Store',
        goods: [{ entity: 'gadget:coffeeMachine', price: { coins: 80 }, stock: 'once', deliver: false, onBuy: [{ kv: 'kitchen.coffeeMachine', to: true }] }],
      }),
    ],
  }

  it('buys a coffee machine that only sets a flag, in a game with no plugin that keeps things', () => {
    const { game: g, problems } = loadGame([kitchen], { id: 'g', title: 'g', plugins: [shop()] })
    expect(problems).toEqual([])
    let state = fresh(g)
    expect(holds(state, g, { kv: 'kitchen.coffeeMachine' })).toBe(false)
    state = play(state, g, shop.buy('store', 'gadget:coffeeMachine'))
    expect(state.stats.coins).toBe(20)
    expect(holds(state, g, { kv: 'kitchen.coffeeMachine' })).toBe(true)
    expect(owned(state, g, 'gadget:coffeeMachine')).toBe(0)
    expect(whyNot(state, g, shop.buy('store', 'gadget:coffeeMachine'))).toBe('Sold out.')
  })

  it('reports a good it would give in a game with no plugin that keeps things, and a deliver to one that keeps none', () => {
    const shelf = shop.vendor({
      id: 'shelf',
      name: 'Shelf',
      goods: [
        { entity: 'gadget:coffeeMachine', price: { coins: 1 } },
        { entity: 'gadget:kettle', price: { coins: 1 }, deliver: 'calendar' },
      ],
    })
    const content: Content = {
      ...kitchen,
      entities: [{ id: 'coffeeMachine', of: 'gadget', name: 'coffee machine' }, { id: 'kettle', of: 'gadget', name: 'kettle' }, shelf],
    }
    const problems = loadGame([content], { id: 'g', title: 'g', plugins: [calendar(), shop()] }).problems.map((problem) => problem.what)
    expect(problems).toEqual([
      'good gadget:coffeeMachine: no plugin of the game keeps things, so this does nothing: add one, such as the inventory, or use kv keys',
      'good gadget:kettle: via names "calendar", which keeps no things',
    ])
  })

  it('gives a good to the receiver deliver names, whatever the others claim', () => {
    const box = bag('box', () => false)
    const { game: g, problems } = loadGame(
      [
        {
          ...kitchen,
          entities: [
            { id: 'coffeeMachine', of: 'gadget', name: 'coffee machine' },
            { id: 'kettle', of: 'gadget', name: 'kettle' },
            shop.vendor({
              id: 'store',
              name: 'Store',
              goods: [
                { entity: 'gadget:coffeeMachine', price: { coins: 1 }, deliver: 'box' },
                { entity: 'gadget:kettle', price: { coins: 1 } },
              ],
            }),
          ],
        },
      ],
      { id: 'g', title: 'g', plugins: [box, bag(), shop()] },
    )
    expect(problems).toEqual([])
    const state = play(fresh(g), g, shop.buy('store', 'gadget:coffeeMachine'), shop.buy('store', 'gadget:kettle'))
    expect(state.plugins.box.state).toEqual({ 'gadget:coffeeMachine': 1 })
    expect(state.plugins.bag.state).toEqual({ 'gadget:kettle': 1 })
  })

  it('runs onBuy on the good, then the vendor, then the game, once for each one bought, with $ as the thing', () => {
    const store = shop.vendor({
      id: 'store',
      name: 'Store',
      onBuy: [{ kv: 'step', by: 10 }],
      onSell: [{ kv: 'sold', by: 1 }],
      buysBack: 0.5,
      goods: [{ entity: 'gadget:kettle', price: { coins: 1 }, onBuy: [{ kv: 'step', to: 1 }], onSell: [{ kv: 'sold', to: 0 }] }],
    })
    const { game: g, problems } = loadGame([{ ...kitchen, entities: [{ id: 'kettle', of: 'gadget', name: 'kettle' }, store] }], {
      id: 'g',
      title: 'g',
      plugins: [
        bag(),
        shop({
          onBuy: [
            { kv: 'step', by: 100 },
            { kv: 'bought', of: '$', by: 1 },
          ],
          onSell: [{ kv: 'sold', by: 5 }],
        }),
      ],
    })
    expect(problems).toEqual([])
    let state = play(fresh(g), g, shop.buy('store', 'gadget:kettle', 2))
    expect(state.kv.step).toBe(111)
    expect(holds(state, g, { kv: 'bought', of: 'gadget:kettle', is: 2 })).toBe(true)
    expect(owned(state, g, 'gadget:kettle')).toBe(2)
    state = play(state, g, shop.sell('store', 'gadget:kettle'))
    expect(state.kv.sold).toBe(6)
    expect(owned(state, g, 'gadget:kettle')).toBe(1)
  })
})

describe('a vendor is an entity with the vendor trait', () => {
  it('is written with shop.vendor(): the entity has the name, and the trait the rest', () => {
    expect(stall).toEqual({
      id: 'stall',
      of: 'vendor',
      name: 'Fruit stall',
      traits: { 'shop/vendor': { discounts: { off: 0.5 }, goods: ['apple', 'pear', 'plum', 'fig'].map((id) => ({ entity: `fruit:${id}` })) } },
    })
    const g = game()
    const state = startingState(g)
    expect(vendorsOf(state, g)).toEqual(['vendor:counter', 'vendor:stall'])
    expect(vendorOf(state, g, 'counter')?.goods.map((good) => good.entity)).toContain('food:biscuit')
    expect(vendorOf(state, g, 'kiosk')).toBeUndefined()
  })

  it('can be of any kind that carries the trait: a person who sells', () => {
    const loaded = loadGame(
      [
        {
          name: 'town',
          ...things,
          stats: [{ id: 'coins', label: 'Coins', start: 20, spendable: true }],
          kinds: [...things.kinds!, { id: 'character', label: 'Person', unique: true }],
          entities: [...things.entities!, shop.vendor({ id: 'ava', of: 'character', name: 'Ava', goods: [{ entity: 'food:coffee', price: { coins: 2 } }] })],
        },
      ],
      { id: 'g', title: 'g', plugins: [bag(), shop()] },
    )
    expect(loaded.problems).toEqual([])
    const g = loaded.game
    expect(shown(fresh(g), g).vendors).toMatchObject([{ id: 'character:ava', ref: 'character:ava', name: 'Ava' }])
    expect(play(fresh(g), g, shop.buy('character:ava', 'food:coffee')).stats.coins).toBe(18)
  })

  it('has its goods changed by a mod with a traits row', () => {
    const mod = {
      id: 'mod:cheap',
      schema: SCHEMA,
      traits: { 'shop/vendor': { 'vendor:counter': { goods: [{ entity: 'food:coffee' as const, price: { coins: 1 } }] } } },
    }
    const loaded = loadGame(
      [{ name: 'town', stats: [{ id: 'coins', label: 'Coins', start: 20, spendable: true }], ...things, entities: [...things.entities!, counter] }],
      { id: 'g', title: 'g', plugins: [bag(), shop()] },
      { packs: [mod] },
    )
    expect(loaded.problems).toEqual([])
    const g = loaded.game
    expect(goods(fresh(g), g).map((good) => good.entity)).toEqual(['food:coffee'])
    expect(play(fresh(g), g, shop.buy('counter', 'food:coffee')).stats.coins).toBe(19)
    // The rest of the vendor is the entity's, still: its name.
    expect(shown(fresh(g), g).vendors[0].name).toBe('The counter')
  })

  it('has where it stands checked by places, when the game has places', () => {
    const loaded = loadGame(
      [
        {
          name: 'town',
          ...things,
          stats: [{ id: 'coins', label: 'Coins', spendable: true }],
          entities: [
            ...things.entities!,
            shop.vendor({ id: 'van', name: 'Van', blocked: [places.onlyAt(['moon'], undefined, { hide: true })], goods: [] }),
            place('street', []),
          ],
        },
      ],
      { id: 'g', title: 'g', plugins: [places({ start: 'street' }), shop()] },
    )
    // places checks the place its `places/away` names; without places, nothing is asked.
    expect(loaded.problems.map((problem) => `${problem.where}: ${problem.what}`)).toEqual([
      'trait shop/vendor on vendor:van: blocked: unknown entity "location:moon"',
    ])
  })
})

describe('the shop with content written for items', () => {
  it('reports a good that names an item, and leaves it out rather than failing', () => {
    const loaded = loadGame(
      [
        {
          name: 'old',
          stats: [{ id: 'coins', label: 'Coins', spendable: true }],
          entities: [shop.vendor({ id: 'kiosk', name: 'Kiosk', goods: [{ item: 'paper', price: { coins: 1 } } as never] })],
        },
      ],
      { id: 'g', title: 'g', plugins: [shop()] },
    )
    expect(loaded.problems.map((problem) => `${problem.where}: ${problem.what}`)).toEqual([
      'trait shop/vendor on vendor:kiosk: a good names no thing: write { entity: "kind:id" }, where an item was',
    ])
    expect((view(fresh(loaded.game), loaded.game).plugins.shop as ShopView).vendors[0].goods).toEqual([])
  })
})

describe('the shop with the calendar', () => {
  it('keeps the vendor’s hours, and restocks on the calendar’s day', () => {
    const clock = calendar({ turn: 'period' })
    const g = game(clock)
    let state = play(fresh(g), g, shop.buy('counter', 'food:biscuit', 3))
    expect(holds(state, g, shop.vendorOpen('counter'))).toBe(true)
    // An afternoon is a new turn but the same day: no new biscuits.
    state = play(state, g, { type: 'action', id: 'wait' })
    expect(goods(state, g).find((good) => good.entity === 'food:biscuit')!.stock).toBe(0)
    // The evening: closed, in the vendor's words.
    state = play(state, g, { type: 'action', id: 'wait' })
    expect(whyNot(state, g, shop.buy('counter', 'food:coffee'))).toBe('The shutter is down.')
    expect(shown(state, g).vendors[0]).toMatchObject({ closed: 'The shutter is down.' })
    // The next morning: open, and stocked again.
    state = clock.write(state, { day: 2, period: 'morning' })
    expect(goods(state, g).find((good) => good.entity === 'food:biscuit')).toMatchObject({ stock: 3, buy: { disabled: undefined } })
  })
})

describe('the shop’s opening hours', () => {
  it('close a vendor in the plugin’s words when it gives none, which the game can reword', () => {
    const clock = calendar({ turn: 'period' })
    const kiosk = shop.vendor({ id: 'kiosk', name: 'Kiosk', blocked: [shop.hours(['morning'])], goods: [{ entity: 'food:coffee', price: { coins: 2 } }] })
    const { game: g, problems } = loadGame(
      [
        {
          name: 'town',
          ...things,
          stats: [{ id: 'coins', label: 'Coins', start: 9, spendable: true }],
          entities: [...things.entities!, kiosk],
          strings: { 'shop/closed': 'Shut.' },
        },
      ],
      {
        id: 'g',
        title: 'g',
        plugins: [clock, bag(), shop()],
      },
    )
    expect(problems).toEqual([])
    const evening = clock.write(fresh(g), { day: 1, period: 'evening' })
    expect(whyNot(evening, g, shop.buy('kiosk', 'food:coffee'))).toBe('Shut.')
    expect(holds(evening, g, shop.vendorOpen('kiosk'))).toBe(false)
  })
})

describe('the shop with places', () => {
  it('sells only where the vendor stands, and shows it here only there', () => {
    const g = game(places({ start: 'street' }))
    const street = fresh(g)
    expect(whyNot(street, g, shop.buy('counter', 'food:coffee'))).toBe('You aren’t at that shop.')
    expect(shown(street, g).vendors.map((vendor) => [vendor.id, vendor.here])).toEqual([
      ['counter', false],
      ['stall', true],
    ])
    const cafe = play(street, g, places.go('cafe'), shop.buy('counter', 'food:coffee'))
    expect(owned(cafe, g, 'food:coffee')).toBe(1)
  })

  it('works with both: a counter in the café, open in the day', () => {
    const clock = calendar()
    const g = game(clock, places({ start: 'cafe' }))
    expect(whyNot(fresh(g), g, shop.buy('counter', 'food:coffee'))).toBeUndefined()
    expect(whyNot(clock.write(fresh(g), { day: 1, period: 'night' }), g, shop.buy('counter', 'food:coffee'))).toBe('The shutter is down.')
  })
})

describe('the shop panel', () => {
  it("opens a vendor's counter from anything that runs effects, and stays open while the player buys", () => {
    const base = game()
    const g = { ...base, actions: [...(base.actions ?? []), { id: 'counter', effects: [shop.open('counter')] }] }
    expect(shop.open('counter')).toEqual({ panel: 'shop', with: { vendor: 'counter' } })
    const open = play(fresh(g), g, { type: 'action', id: 'counter' })
    expect(view(open, g).panel).toEqual({ panel: 'shop', with: { vendor: 'counter' } })
    const bought = play(open, g, shop.buy('counter', 'food:coffee'), shop.buy('counter', 'food:biscuit'))
    expect(bought.panel).toEqual(open.panel)
  })

  it('checks the vendor a panel is opened with', () => {
    const loaded = loadGame(
      [
        {
          name: 'town',
          ...things,
          entities: [...things.entities!, stall],
          stats: [{ id: 'coins', label: 'Coins', spendable: true }],
          actions: [
            { id: 'a', effects: [shop.open('stall')] },
            { id: 'b', effects: [shop.open('kiosk')] },
            { id: 'c', effects: [{ panel: 'shop' }] },
            { id: 'd', effects: [{ panel: 'map', with: { vendor: 'kiosk' } }] },
          ],
        },
      ],
      { id: 'g', title: 'g', plugins: [bag(), shop()] },
    )
    expect(loaded.problems.map((problem) => `${problem.where}: ${problem.what}`)).toEqual([
      'action b: unknown entity "vendor:kiosk"',
      'action c: the shop panel needs a vendor: { vendor: "<id>" }',
    ])
  })
})
