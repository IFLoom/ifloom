/** What a stat's own fields can say about whose stat it is, and what's forgotten when that one goes. */
import { describe, expect, it } from 'vitest'
import {
  amountOf,
  checkGame,
  loadGame,
  startingState,
  statHistory,
  statValue,
  stringOf,
  view,
  type Content,
  type Effect,
  type GameState,
} from '../../src/index.ts'
import { apply, applyEffects } from '../../src/reduce.ts'
import { statMax } from '../../src/stats.ts'

const load = (...content: Content[]) => loadGame(content, { id: 'town', title: 'Town' })
const town: Content = {
  kinds: [
    { id: 'shop', label: 'Shop', unique: true },
    { id: 'street', label: 'Street', unique: true },
  ],
  links: [
    { id: 'trade', from: 'street', to: 'shop', label: 'Trade' },
    { id: 'near', from: 'shop', to: 'shop', label: 'Near', both: true },
  ],
  stats: [
    { id: 'custom', label: 'Custom', of: 'trade', max: 100, history: 3 },
    { id: 'skill', label: 'Skill', of: 'shop', history: 3 },
    { id: 'room', label: 'Room', of: 'shop', start: 20 },
    { id: 'stock', label: 'Stock', of: 'shop', start: 10, max: { stat: 'room', of: '$' } },
    { id: 'busy', label: 'Busy streets', of: 'shop', derive: { count: 'street', where: { stat: 'custom', of: '$', toward: '$of', gte: 50 } } },
    { id: 'pull', label: 'Pull', of: 'near', history: 3, derive: { stat: 'skill', of: '$' } },
  ],
  entities: [
    { id: 'bun', of: 'shop', name: 'Bun', stats: { skill: 40 }, links: { near: 'tea' } },
    { id: 'tea', of: 'shop', name: 'Tea', stats: { skill: 5 } },
    { id: 'high', of: 'street', name: 'High Street', links: { trade: { bun: { custom: 60 }, tea: { custom: 40 } } } },
    { id: 'mill', of: 'street', name: 'Mill Lane', links: { trade: { bun: { custom: 70 }, tea: { custom: 55 } } } },
  ],
  actions: [{ id: 'praise', each: { of: 'shop', as: 'one' }, label: 'Praise $one', once: { per: 'game' }, effects: [{ stat: 'skill', by: 1, of: '$' }] }],
}
const game = load(town).game
const start = startingState(game)
const run = (state: GameState, ...effects: Effect[]) => applyEffects(state, game, effects)

describe("a stat's owner", () => {
  it('is $of inside a selection, where $ is someone else', () => {
    expect(checkGame(game).problems).toEqual([])
    expect(statValue(start, game, 'busy', 'shop:bun')).toBe(2)
    expect(statValue(start, game, 'busy', 'shop:tea')).toBe(1)
  })

  it("sets its own range: a max can be another of the owner's stats", () => {
    expect(statMax(start, game, 'stock', 'shop:bun')).toBe(20)
    const more = run(start, { stat: 'room', to: 30, of: 'shop:tea' }, { stat: 'stock', by: 50, of: 'shop:tea' }, { stat: 'stock', by: 50, of: 'shop:bun' })
    expect([statValue(more, game, 'stock', 'shop:tea'), statValue(more, game, 'stock', 'shop:bun')]).toEqual([30, 20])
  })

  it('reads the same from either end of a two-way link, now and in the past', () => {
    const read = (of: string, toward: string) => [
      amountOf(start, game, { stat: 'pull', of, toward }),
      amountOf(start, game, { stat: 'pull', of, toward, ago: 1 }),
    ]
    expect(read('shop:tea', 'shop:bun')).toEqual(read('shop:bun', 'shop:tea'))
  })
})

describe('an entity removed and made again', () => {
  it('has no past, and nothing done on it', () => {
    const done = apply(start, game, { type: 'action', id: 'praise', of: 'shop:bun' })
    if (!done.ok) throw new Error(done.reason)
    expect(statHistory(done.state, game, 'skill', 'shop:bun')).toHaveLength(1)
    const back = run(done.state, { remove: 'shop:bun' }, { create: 'shop', with: { id: 'bun', name: 'Bun' } })
    expect(statHistory(back, game, 'skill', 'shop:bun')).toEqual([])
    expect(JSON.stringify([back.history, back.chosen])).not.toContain('shop:bun')
    expect(apply(back, game, { type: 'action', id: 'praise', of: 'shop:bun' }).ok).toBe(true)
  })

  it("starts a link's past again when it's parted, and leaves the others'", () => {
    const parted = run(
      start,
      { link: 'trade', of: 'street:high', toward: 'shop:bun', to: false },
      { link: 'trade', of: 'street:high', toward: 'shop:bun', to: true },
    )
    expect(statHistory(parted, game, 'custom', 'street:high', 'shop:bun')).toEqual([])
    expect(statHistory(parted, game, 'custom', 'street:high', 'shop:tea')).toEqual([40])
  })
})

it('runs an each for those both its wheres hold for', () => {
  const both = run(start, {
    each: { of: 'shop', where: { stat: 'skill', of: '$', gte: 40 } },
    where: { stat: 'room', of: '$', gte: 1 },
    effects: [{ stat: 'room', to: 1, of: '$' }],
  })
  expect([statValue(both, game, 'room', 'shop:bun'), statValue(both, game, 'room', 'shop:tea')]).toEqual([1, 20])
})

it('says in the view which links go both ways', () => {
  const links = view(start, game).entities.flatMap((kind) => kind.entries.flatMap((entry) => entry.links.map((link) => [link.id, link.both])))
  expect(Object.fromEntries(links)).toEqual({ trade: undefined, near: true })
})

it('writes a number in words without the noise', () => {
  expect(stringOf({ ...game, strings: { left: '{n} left' } }, 'left', { n: 63.199999999999996 })).toBe('63.2 left')
})

describe('the checker', () => {
  const problems = (more: Content) => checkGame(load(town, more).game).problems.map((one) => one.what)
  it.each<[string, Content, string]>([
    ['a name nothing gives, in the words', { actions: [{ id: 'wave', each: 'shop', label: 'Wave to $one', effects: [] }] }, '"$one" in its words names no one'],
    [
      'an action sent for the wrong kind',
      { actions: [{ id: 'go', label: 'Go', command: { type: 'action', id: 'praise', of: 'street:high' } }] },
      'is on each shop, not on street:high',
    ],
    [
      'a derived stat that counts by itself',
      { stats: [{ id: 'loop', label: 'Loop', of: 'shop', derive: { count: 'shop', where: { stat: 'loop', of: '$', gte: 1 } } }] },
      'goes round in a cycle',
    ],
    [
      'a two-way link whose ends disagree',
      {
        stats: [{ id: 'trust', label: 'Trust', of: 'near' }],
        entities: [
          { id: 'a', of: 'shop', name: 'A', links: { near: { b: { trust: 70 } } } },
          { id: 'b', of: 'shop', name: 'B', links: { near: { a: { trust: 20 } } } },
        ],
      },
      'starts "trust" at 20, and 70 from the other end',
    ],
  ])('reports %s', (_, more, what) => expect(problems(more).join('\n')).toContain(what))

  it('lets an action with no label be on a kind nothing lists', () => {
    expect(
      problems({ kinds: [{ id: 'note', label: 'Note', listed: false }], actions: [{ id: 'read', each: 'note', effects: [{ notify: 'Read.' }] }] }),
    ).toEqual([])
  })
})

it('sets an unrounded share to exactly what it says', () => {
  const shares = load({
    kinds: [
      { id: 'shop', label: 'Shop', unique: true },
      { id: 'food', label: 'Food', unique: true },
    ],
    links: [{ id: 'sells', from: 'shop', to: 'food', label: 'Sells' }],
    stats: [{ id: 'part', label: 'Part', of: 'sells', share: 100 }],
    entities: [
      { id: 'bun', of: 'shop', name: 'Bun', links: { sells: ['cake', 'soup', 'tea'] } },
      ...['cake', 'soup', 'tea'].map((id) => ({ id, of: 'food', name: id })),
    ],
  }).game
  const set = (state: GameState, food: string, to: number) => applyEffects(state, shares, [{ stat: 'part', of: 'shop:bun', toward: `food:${food}`, to }])
  const read = (state: GameState, food: string) => statValue(state, shares, 'part', 'shop:bun', `food:${food}`)
  const first = startingState(shares)
  for (let cake = 0; cake <= 99; cake += 1)
    for (const soup of [1, 7, 33, 99]) {
      const now = set(set(first, 'cake', cake), 'soup', soup)
      expect(read(now, 'soup')).toBe(soup)
      expect(read(now, 'cake') + read(now, 'soup') + read(now, 'tea')).toBeCloseTo(100, 8)
    }
})

it('works out who an action on the first few is on once for a view, not once a button', () => {
  let asked = 0
  const many = loadGame(
    [
      {
        kinds: [{ id: 'shop', label: 'Shop', unique: true }],
        entities: Array.from({ length: 30 }, (_, n) => ({ id: `s${n}`, of: 'shop', name: `Shop ${n}` })),
        actions: Array.from({ length: 5 }, (_, n) => ({
          id: `a${n}`,
          each: { of: 'shop', highest: { value: 'game/size', with: { of: '$' } }, take: 20 },
          label: 'Visit',
          effects: [{ notify: 'Hello.' }],
        })),
      },
    ],
    { id: 'town', title: 'Town', rules: { values: { size: () => (asked += 1) && 1 } } },
  ).game
  const state = startingState(many)
  asked = 0
  expect(view(state, many).entities[0]!.entries.filter((entry) => entry.actions.length)).toHaveLength(20)
  // Twice over for each action at most: the list of buttons, then what each of them asks.
  expect(asked).toBeLessThanOrEqual(5 * 30 * 2)
})

it('reports a scene with no choices, where it stopped the game as it loaded', () => {
  const { problems } = loadGame([{ scenes: [{ id: 'a', body: [{ text: 'Hello.' }] } as never] }], { id: 'g', title: 'G' })
  expect(problems.map((one) => one.what)).toEqual(['has no choices: write choices: [] for a scene with none of its own'])
})
