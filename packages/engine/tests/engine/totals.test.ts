import { describe, expect, it } from 'vitest'
import { amountOf } from '../../src/amount.ts'
import { holds } from '../../src/condition.ts'
import { bindCurrent, bindEntity } from '../../src/entities.ts'
import { startingState } from '../../src/intake.ts'
import { loadGame, type Content } from '../../src/loader.ts'
import { applyEffects } from '../../src/reduce.ts'
import { statValue, type StatDef } from '../../src/stats.ts'
import type { Effect, GameState } from '../../src/types.ts'
import { view } from '../../src/view.ts'

/** Two streets of shops, with prices, sizes and moods. */
const town = (...more: Content[]) =>
  loadGame(
    [
      {
        name: 'town',
        kinds: [
          { id: 'street', label: 'Street', unique: true },
          { id: 'shop', label: 'Shop', unique: true },
        ],
        stats: [
          { id: 'coins', label: 'Coins', start: 10, max: 9999 },
          { id: 'mood', label: 'Mood', of: 'street' },
          { id: 'people', label: 'People', of: 'street', max: 1000 },
          { id: 'price', label: 'Price', of: 'shop', start: 2 },
        ],
        entities: [
          { id: 'high', of: 'street', name: 'High Street', stats: { mood: 20, people: 300 } },
          { id: 'mill', of: 'street', name: 'Mill Lane', stats: { mood: 60, people: 100 } },
          { id: 'bakery', of: 'shop', name: 'The bakery', stats: { price: 3 } },
          { id: 'florist', of: 'shop', name: 'The florist', stats: { price: 8 } },
        ],
      },
      ...more,
    ],
    { id: 'town', title: 'Town' },
  )
const mood = { stat: 'mood', of: '$' }
const people = { stat: 'people', of: '$' }
/** Content as it comes without types. */
const untyped = <T>(value: unknown): T => value as T

describe('totals over a selection', () => {
  it('work out the total, the average, the highest and the lowest', () => {
    const { game, problems } = town()
    const state = startingState(game)
    expect(problems).toEqual([])
    expect(amountOf(state, game, { total: mood, over: 'street' })).toBe(80)
    expect(amountOf(state, game, { average: mood, over: 'street' })).toBe(40)
    expect(amountOf(state, game, { average: mood, weight: people, over: 'street' })).toBe(30)
    expect(amountOf(state, game, { highest: mood, over: 'street' })).toBe(60)
    expect(amountOf(state, game, { lowest: mood, over: { of: 'street', where: { stat: 'mood', of: '$', gte: 50 } } })).toBe(60)
  })

  it('are 0 over nothing, and with no weight to share out', () => {
    const { game } = town()
    const state = startingState(game)
    const none = { of: 'street', where: { stat: 'mood', of: '$', gt: 99 } }
    for (const total of [{ total: mood }, { average: mood }, { highest: mood }, { lowest: mood }])
      expect(amountOf(state, game, { ...total, over: none } as never)).toBe(0)
    expect(amountOf(state, game, { average: mood, weight: 0, over: 'street' })).toBe(0)
    expect(amountOf(state, game, { average: mood, weight: { sum: [{ stat: 'people', of: '$' }, -200] }, over: 'street' })).toBe(20)
  })

  it('go wherever an amount does, and nest', () => {
    const { game } = town()
    const state = startingState(game)
    expect(holds(state, game, { stat: 'coins', gte: { total: { stat: 'price', of: '$' }, over: 'shop' } })).toBe(false)
    expect(applyEffects(state, game, [{ stat: 'coins', by: { scale: { total: { stat: 'price', of: '$' }, over: 'shop' }, by: -0.5 } }]).stats.coins).toBe(4.5)
    // Two streets, each adding both shops' prices: the inner total has a '$' of its own.
    expect(amountOf(state, game, { total: { total: { stat: 'price', of: '$' }, over: 'shop' }, over: 'street' })).toBe(22)
    expect(
      applyEffects(state, game, [{ each: 'street', effects: [{ stat: 'mood', of: '$', to: { total: { stat: 'price', of: '$' }, over: 'shop' } }] }]).entities
        .street?.high?.stats?.mood,
    ).toBe(11)
  })

  it('report what they leave out, give twice or name that isn’t there', () => {
    const problems = (by: unknown) =>
      town({ name: 'odd', actions: [{ id: 'odd', effects: [untyped<Effect>({ stat: 'coins', by })] }] }).problems.map((problem) => problem.what)
    expect(problems({ total: mood })).toEqual(['an amount { total } needs over, a kind or a selection'])
    expect(problems({ over: 'street' })).toEqual(['an amount with over says what to work out: total, average, highest or lowest'])
    expect(problems({ total: mood, lowest: mood, over: 'street' })).toEqual(['an amount works out one thing over a selection, not total and lowest'])
    expect(problems({ total: mood, weight: people, over: 'street' })).toEqual(['only an average takes a weight, not { total }'])
    expect(problems({ total: mood, over: 'road' })).toContain('unknown kind "road"')
    expect(problems({ total: { stat: 'price', of: '$' }, over: 'street' })).toEqual(['stat "price" belongs to shop, not street'])
  })
})

describe('a derived stat that reads any amount', () => {
  const withStats = (...stats: StatDef[]) => town({ name: 'more', stats })

  it('reads a total, someone else’s stat and a count, as any stat', () => {
    const { game, problems } = withStats(
      { id: 'spirit', label: 'Spirit', derive: { average: mood, weight: people, over: 'street' }, levels: { at: [25, 50] } },
      { id: 'mix', label: 'Mix', derive: { sum: ['coins', { stat: 'mood', of: 'street:mill' }, { count: 'shop' }] } },
    )
    const state = startingState(game)
    expect(problems).toEqual([])
    expect(view(state, game).statsById.spirit).toMatchObject({ value: 30, level: { level: 1 } })
    expect(statValue(state, game, 'mix')).toBe(72)
  })

  it('reads its own entity as ‘$’ outside a selection', () => {
    const { game, problems } = withStats({
      id: 'share',
      label: 'Share',
      of: 'street',
      derive: { sum: ['mood', { stat: 'people', of: '$' }, { total: { stat: 'price', of: '$' }, over: 'shop' }] },
      max: 9999,
    })
    expect(problems).toEqual([])
    expect(statValue(startingState(game), game, 'share', 'street:mill')).toBe(171)
  })

  it('reports a cycle through a total, and stops at once instead of going round every entity', () => {
    const streets = Array.from({ length: 30 }, (_, i) => ({ id: `s${i}`, of: 'street', name: `Street ${i}`, stats: { people: 1 } }))
    const { game, problems } = town({
      name: 'more',
      entities: streets,
      stats: [
        {
          id: 'echo',
          label: 'Echo',
          of: 'street',
          derive: { sum: [1, { total: { stat: 'echo', of: '$' }, over: { of: 'street', where: { stat: 'people', of: '$', gt: 0 } } }] },
        },
      ],
    })
    expect(problems.map((problem) => problem.what)).toContain('derive goes round in a cycle: echo → echo')
    expect(statValue(startingState(game), game, 'echo', 'street:s1')).toBe(1)
  })
})

describe('naming an entity with as', () => {
  const each = (effects: unknown[], as = 'home') => untyped<Effect>({ each: { of: 'street', as }, effects })
  const keys = (state: GameState) => state.entities.shop?.bakery?.stats?.price

  it('reaches it from inside another selection', () => {
    const { game, problems } = town({
      name: 'more',
      actions: [
        {
          id: 'x',
          effects: [
            each([
              { each: { of: 'shop', where: { stat: 'mood', of: '$home', gte: 50 } }, effects: [{ stat: 'price', of: '$', by: { stat: 'mood', of: '$home' } }] },
            ]),
          ],
        },
      ],
    })
    expect(problems).toEqual([])
    // Only Mill Lane is above 50, so its mood is added, once.
    expect(keys(applyEffects(startingState(game), game, game.actions![0]!.effects as Effect[]))).toBe(63)
    expect(
      amountOf(startingState(game), game, { total: { count: 'shop', where: { stat: 'mood', of: '$home', gte: 50 } }, over: { of: 'street', as: 'home' } }),
    ).toBe(2)
  })

  it('is the entity’s name in words, and its reference in a token', () => {
    const words = (text: string, name = 'Mill Lane') => bindEntity({ notify: text }, 'street:mill', { as: 'home', words: name }).notify
    expect(words('Rain on $home.')).toBe('Rain on Mill Lane.')
    expect(words('$home')).toBe('Mill Lane')
    expect(words('{{kv:mood of=$home}} on $home, $5 a head, $homes')).toBe('{{kv:mood of=street:mill}} on Mill Lane, $5 a head, $homes')
    // What a player typed as a name is never read as a token.
    expect(words('Hello $home', '{{coins}}')).toBe('Hello { {coins}}')
    const { game } = town()
    expect(applyEffects(startingState(game), game, [each([{ notify: 'Rain on $home.' }])]).notices.map((notice) => notice.title)).toEqual([
      'Rain on High Street.',
      'Rain on Mill Lane.',
    ])
  })

  it('is the nearest selection’s when two take the same name', () => {
    const inner = { each: { of: 'shop', as: 'home' }, effects: [{ stat: 'price', of: '$home', by: 1 }] }
    expect(bindEntity(inner, 'street:mill', { as: 'home', words: 'Mill Lane' })).toEqual(inner)
  })

  it('is reported when nothing gives it, or when it isn’t a name', () => {
    const problems = (effect: Effect) => town({ name: 'odd', actions: [{ id: 'odd', effects: [effect] }] }).problems.map((problem) => problem.what)
    expect(problems({ stat: 'mood', of: '$home', by: 1 })).toEqual(['"$home" names no one here: a selection around it gives the name, with as: "home"'])
    expect(problems(each([{ stat: 'mood', of: '$hone', by: 1 }])).join()).toContain('"$hone" names no one here')
    expect(problems(each([], 'my home')).join()).toContain('as: "my home" is not a name')
    expect(problems(each([{ stat: 'price', of: '$home', by: 1 }])).join()).toContain('stat "price" belongs to shop, not street')
  })
})

describe('bindCurrent', () => {
  it('leaves a nested selection’s where its own', () => {
    const inner = untyped<Effect>({ each: { of: 'shop', where: { stat: 'price', of: '$', gte: 5 } }, effects: [{ stat: 'price', of: '$', by: 1 }] })
    expect(bindCurrent(inner, 'street:mill')).toEqual(inner)
    const { game } = town()
    const after = applyEffects(startingState(game), game, [{ each: 'street', effects: [inner] }])
    expect([after.entities.shop?.bakery?.stats?.price, after.entities.shop?.florist?.stats?.price]).toEqual([undefined, 10])
  })
})
