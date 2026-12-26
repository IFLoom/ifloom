import { describe, expect, it } from 'vitest'
import { holds, linkedTo, loadGame, statValue, view, type Content, type EntityDef, type Game, type GameState } from '@ifloom/engine'
import { freshState, loadChecked, play } from '@ifloom/engine/testing'
import { rivalMovesOf, rivals, rivalsOf, type Rival, type RivalMoveDef } from '../src/index.ts'

const turn = { type: 'action', id: 'wait' } as const

const posters: RivalMoveDef = {
  id: 'posters',
  each: { of: 'street', as: 'street', where: { stat: 'custom', of: '$rival', toward: '$', lt: 20 } },
  score: { stat: 'people', of: '$street' },
  effects: [{ stat: 'custom', of: '$rival', toward: '$street', by: 5 }],
  text: '$rival puts up posters on $street.',
}
const rest: RivalMoveDef = { id: 'rest', score: { stat: 'debt', of: '$rival' }, effects: [{ stat: 'debt', of: '$rival', by: -10 }] }

const cafe = (id: string, name: string, data: Rival, stats: Record<string, number> = {}): EntityDef => ({
  id,
  of: 'cafe',
  name,
  stats,
  traits: rivals.rival(data),
  links: { serves: ['mill', 'high'] },
})

const town = (cafes: EntityDef[], moves: RivalMoveDef[] = [posters, rest]): Content => ({
  kinds: [
    { id: 'cafe', label: 'Café', unique: true },
    { id: 'street', label: 'Street', unique: true },
  ],
  links: [{ id: 'serves', from: 'cafe', to: 'street', label: 'Serves' }],
  stats: [
    { id: 'custom', label: 'Custom', of: 'serves' },
    { id: 'debt', label: 'Debt', of: 'cafe' },
    { id: 'people', label: 'People', of: 'street' },
  ],
  entities: [
    ...cafes,
    { id: 'mill', of: 'street', name: 'Mill Lane', stats: { people: 10 } },
    { id: 'high', of: 'street', name: 'High Street', stats: { people: 30 } },
  ],
  actions: [{ id: 'wait', effects: [{ turn: true }] }],
  data: { rivals: { moves } },
})

const load = (...args: Parameters<typeof town>): Game => loadChecked([town(...args)], { id: 'town', title: 'Town', plugins: [rivals()] })
const heard = (state: GameState, game: Game) => view(state, game).plugins.rivals!.last.map((one) => one.text)
const custom = (state: GameState, game: Game, ref: string, street: string) => statValue(state, game, 'custom', ref, street)

describe('a rival’s turn', () => {
  it('makes the move it wants most, on the entity it wants most, until there is nothing left to want', () => {
    const game = load([cafe('kettle', 'The Kettle', { moves: ['posters', 'rest'], choose: 'best' }, { debt: 5 })])
    let state = play(freshState(game), game, turn)
    expect(heard(state, game)).toEqual(['The Kettle puts up posters on High Street.'])
    expect(custom(state, game, 'cafe:kettle', 'street:high')).toBe(5)
    expect(view(state, game).plugins.rivals!.last[0]).toMatchObject({ move: 'posters', rival: { name: 'The Kettle' }, on: { name: 'High Street' } })
    // Four turns fill the High Street, four Mill Lane, then it rests, and then it has no debt and nothing to do.
    state = play(state, game, turn, turn, turn, turn)
    expect(heard(state, game)).toEqual(['The Kettle puts up posters on Mill Lane.'])
    state = play(state, game, turn, turn, turn, turn)
    expect(statValue(state, game, 'debt', 'cafe:kettle')).toBe(0)
    // A move with no text is made and never shown.
    expect(heard(state, game)).toEqual([])
    expect(holds(state, game, rivals.made({ move: 'rest', rival: 'cafe:kettle' }))).toBe(true)
    expect(holds(play(state, game, turn), game, rivals.made())).toBe(false)
  })

  it('draws by score unless told to take the best, the same way for the same save', () => {
    const game = load([cafe('kettle', 'The Kettle', { moves: ['posters'] })])
    const first = (seed: number) => heard(play({ ...freshState(game), seed }, game, turn), game)[0]!
    const lines = Array.from({ length: 200 }, (_, seed) => first(seed))
    const high = lines.filter((line) => line.includes('High Street')).length
    // High Street has three times Mill Lane's people.
    expect(high).toBeGreaterThan(125)
    expect(high).toBeLessThan(175)
    expect(Array.from({ length: 20 }, (_, seed) => first(seed))).toEqual(lines.slice(0, 20))
  })

  it('goes one after another in an order drawn each turn, each seeing what the last did', () => {
    // Only one of them can have the one spare table.
    const grab: RivalMoveDef = { id: 'grab', when: { not: { kv: 'taken' } }, score: 1, effects: [{ kv: 'taken', to: true }], text: '$rival takes it.' }
    const game = load([cafe('a', 'A', { moves: ['grab'] }), cafe('b', 'B', { moves: ['grab'] })], [grab])
    const winners = Array.from({ length: 40 }, (_, seed) => heard(play({ ...freshState(game), seed }, game, turn), game))
    expect(winners.every((lines) => lines.length === 1)).toBe(true)
    expect(new Set(winners.flat())).toEqual(new Set(['A takes it.', 'B takes it.']))
  })

  it('acts as often as its trait says, and not while its when fails', () => {
    const busy = cafe('kettle', 'The Kettle', { moves: ['posters'], acts: 3, when: { stat: 'debt', of: '$', lt: 10 } })
    const game = load([busy])
    const state = play(freshState(game), game, turn)
    expect(heard(state, game)).toHaveLength(3)
    expect(holds(state, game, rivals.made({ move: 'posters', gte: 3 }))).toBe(true)
    const idle = load([{ ...busy, stats: { debt: 10 } }])
    expect(heard(play(freshState(idle), idle, turn), idle)).toEqual([])
  })

  it('tells the player only of what they could see', () => {
    const quiet = load([cafe('kettle', 'The Kettle', { moves: ['posters'], choose: 'best' })], [{ ...posters, visible: { entity: '$street' } }])
    expect(heard(play(freshState(quiet), quiet, turn), quiet)).toHaveLength(1)
    const secret = load(
      [cafe('kettle', 'The Kettle', { moves: ['posters'], choose: 'best' })],
      [{ ...posters, visible: { stat: 'people', of: '$street', gt: 50 } }],
    )
    const state = play(freshState(secret), secret, turn)
    expect(heard(state, secret)).toEqual([])
    expect(holds(state, secret, rivals.made({ on: 'street:high' }))).toBe(true)
  })

  it('stops for one that takes itself out of the game', () => {
    const close: RivalMoveDef = { id: 'close', score: 1, effects: [{ remove: '$rival' }], text: '$rival closes.' }
    const game = load([cafe('kettle', 'The Kettle', { moves: ['close'], acts: 3 })], [close])
    const state = play(freshState(game), game, turn)
    expect(rivalsOf(state, game)).toEqual([])
    expect(linkedTo(state, game, 'serves', 'cafe:kettle')).toEqual([])
    expect(heard(state, game)).toEqual(['The Kettle closes.'])
    expect(heard(play(state, game, turn), game)).toEqual([])
  })
})

describe('checks', () => {
  const problems = (move: Partial<RivalMoveDef>, data: Partial<Rival> = {}) =>
    loadGame([town([cafe('kettle', 'The Kettle', { moves: ['x'], ...data })], [{ id: 'x', score: 1, ...move }])], {
      id: 'town',
      title: 'Town',
      plugins: [rivals()],
    })
      .problems.map((problem) => problem.what)
      .join('\n')

  it('passes moves that name the rival and what they are made on', () => {
    expect(problems(posters && { ...posters, id: 'x' })).toBe('')
    expect(problems({}, { when: { stat: 'debt', of: '$', lt: 5 }, acts: { stat: 'debt', of: '$' } })).toBe('')
  })

  it('reports what a move or a rival gets wrong', () => {
    expect(problems({}, { moves: ['y'] })).toContain('unknown rival move "y"')
    expect(problems({}, { moves: [] })).toContain('a rival needs its moves')
    expect(problems({}, { choose: 'first' as never })).toContain('choose')
    expect(problems({ score: { stat: 'nope', of: '$rival' } })).toContain('nope')
    expect(problems({ each: { of: 'street', as: 'rival' } })).toContain('$rival is whoever makes the move')
    expect(problems({ text: 'Posters on $street.' })).toContain('$street is in its text, which can use $rival')
    expect(problems({ effects: [{ stat: 'people', of: '$street', by: 1 }] })).toContain('$street')
  })

  it('checks what a move asks of the rival against the kinds that have it', () => {
    expect(problems({ score: { stat: 'people', of: '$rival' } })).toContain('people')
    // No rival has this one, so what it asks of the rival can't be told, and the rest still is.
    const spare: RivalMoveDef = { ...posters, id: 'spare', visible: { stat: 'nope', of: '$street', gt: 1 } }
    const { problems: found } = loadGame([town([], [spare])], { id: 'town', title: 'Town', plugins: [rivals()] })
    expect(found.map((problem) => problem.what).join()).toContain('nope')
    expect(found).toHaveLength(1)
  })

  it('lists the game’s moves', () => {
    expect(rivalMovesOf(load([])).map((move) => move.id)).toEqual(['posters', 'rest'])
  })
})

it('tells the player of a move that took away what it was made on, by its name', () => {
  const close: RivalMoveDef = { id: 'close', each: { of: 'street', as: 'street' }, score: 1, effects: [{ remove: '$street' }], text: '$rival closes $street.' }
  const game = load([cafe('kettle', 'The Kettle', { moves: ['close'], choose: 'best' })], [close])
  const made = play(freshState(game), game, turn)
  expect(heard(made, game)).toEqual(['The Kettle closes Mill Lane.'])
  // One made in play has its name nowhere else once it's gone.
  const { game: lanes } = loadGame(
    [
      town([cafe('kettle', 'The Kettle', { moves: ['close'], choose: 'best' })], [close]),
      { actions: [{ id: 'build', effects: [{ remove: 'street:mill' }, { remove: 'street:high' }, { create: 'street', with: { name: 'New Row' } }] }] },
    ],
    { id: 'town', title: 'Town', plugins: [rivals()] },
  )
  const gone = play(freshState(lanes), lanes, { type: 'action', id: 'build' }, turn)
  expect(heard(gone, lanes)).toEqual(['The Kettle closes New Row.'])
  expect(view(gone, lanes).plugins.rivals!.last[0]!.on?.name).toBe('New Row')
})
