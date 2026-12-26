import { describe, expect, it } from 'vitest'
import { actionOf } from '../../src/action.ts'
import { whyNot } from '../../src/availability.ts'
import { startingState } from '../../src/intake.ts'
import { loadGame, type Content } from '../../src/loader.ts'
import { actionsOn } from '../../src/plugin-api.ts'
import { apply } from '../../src/reduce.ts'
import type { ActionDef, Command, Game, GameState } from '../../src/index.ts'
import { definePlugin } from '../../src/plugin.ts'
import { view } from '../../src/view.ts'

const praise: ActionDef = {
  id: 'praise',
  each: { of: 'staff', where: { stat: 'morale', of: '$', lt: 90 }, as: 'cook' },
  label: 'Praise $cook',
  when: { not: { kv: 'off', of: '$' } },
  blocked: [{ when: { stat: 'morale', of: '$', lt: 10 }, reason: '$cook has had enough.' }],
  cost: { stats: { coins: 1 } },
  once: { per: 'turn', reason: '$cook has heard it today.' },
  effects: [
    { stat: 'morale', of: '$', by: 5 },
    { each: 'dish', effects: [{ stat: 'quality', of: '$', by: { scale: { stat: 'morale', of: '$cook' }, by: 0.1 } }] },
  ],
}
const cafe = (actions: ActionDef[], ...more: Content[]) =>
  loadGame(
    [
      {
        name: 'cafe',
        kinds: [
          { id: 'staff', label: 'Staff', unique: true },
          { id: 'dish', label: 'Dish' },
          { id: 'secret', label: 'Secret', listed: false },
        ],
        stats: [
          { id: 'coins', label: 'Coins', start: 5 },
          { id: 'morale', label: 'Morale', of: 'staff' },
          { id: 'quality', label: 'Quality', of: 'dish' },
        ],
        entities: [
          { id: 'ana', of: 'staff', name: 'Ana', stats: { morale: 40 } },
          { id: 'ben', of: 'staff', name: 'Ben', stats: { morale: 5 } },
          { id: 'cat', of: 'staff', name: 'Cat', stats: { morale: 95 } },
          { id: 'dee', of: 'staff', name: 'Dee', stats: { morale: 50 }, kv: { off: true } },
          { id: 'soup', of: 'dish', name: 'Soup' },
        ],
        actions,
        scenes: [{ id: 'talk', title: 'Talk', body: [{ text: 'Hello.' }], choices: [] }],
      },
      ...more,
    ],
    { id: 'cafe', title: 'Café' },
  )
const on = (of: string, id = 'praise'): Command => ({ type: 'action', id, of })
const staffIn = (state: GameState, game: Game) => view(state, game).entities.find((kind) => kind.id === 'staff')!.entries

describe('an action on each entity', () => {
  const { game, problems } = cafe([praise, { id: 'wait', label: 'Wait' }])
  const start = startingState(game)

  it('is a button on each one its selection covers, and none in the room', () => {
    expect(problems).toEqual([])
    const shown = view(start, game)
    expect(shown.actions.map((action) => action.id)).toEqual(['wait'])
    expect(staffIn(start, game).map((entry) => entry.actions.map((action) => action.label))).toEqual([['Praise Ana'], ['Praise Ben'], [], []])
    expect(staffIn(start, game)[0]!.actions[0]).toMatchObject({
      id: 'praise.staff:ana',
      command: on('staff:ana'),
      price: { stats: [{ id: 'coins', amount: 1 }] },
    })
    expect(staffIn(start, game)[1]!.actions[0]!.disabled).toBe('Ben has had enough.')
    expect(shown.entities.find((kind) => kind.id === 'dish')!.entries[0]!.actions).toEqual([])
  })

  it('runs on that one, reached from a nested selection by its name', () => {
    const { ok, state } = apply(start, game, on('staff:ana')) as { ok: boolean; state: GameState }
    expect(ok).toBe(true)
    expect(state.stats.coins).toBe(4)
    expect(state.entities.staff!.ana!.stats!.morale).toBe(45)
    expect(state.entities.dish!.soup!.stats!.quality).toBe(4.5)
  })

  it('counts once for each entity apart', () => {
    const { state } = apply(cafeState(game, { ben: 30 }), game, on('staff:ana')) as { state: GameState }
    expect(state.chosen).toMatchObject({ 'staff:ana#praise': { n: 1 } })
    expect(whyNot(state, game, on('staff:ana'))).toBe('Ana has heard it today.')
    expect(whyNot(state, game, on('staff:ben'))).toBeUndefined()
  })

  it('is refused on one it doesn’t cover, one that isn’t there, and with nobody named', () => {
    expect(whyNot(start, game, on('staff:cat'))).toBe('That is not on offer.')
    expect(whyNot(start, game, on('staff:dee'))).toBe('That is not on offer.')
    expect(whyNot(start, game, on('staff:nobody'))).toBe('That is not on offer.')
    expect(whyNot(start, game, on('nonsense'))).toBe('That is not on offer.')
    expect(whyNot(start, game, on('staff:ana', 'wait'))).toBe('That is not on offer.')
    expect(whyNot(start, game, { type: 'action', id: 'praise' })).toBe('There is no such thing to do.')
    expect(actionOf(start, game, 'praise', 'staff:cat')).toBeUndefined()
  })

  it('covers only those an ordered selection takes', () => {
    const { game } = cafe([
      { id: 'rest', label: 'Rest', each: { of: 'staff', lowest: { stat: 'morale', of: '$' }, take: 1 }, effects: [{ stat: 'morale', of: '$', by: 50 }] },
    ])
    const start = startingState(game)
    expect(staffIn(start, game).map((entry) => entry.actions.length)).toEqual([0, 1, 0, 0])
    expect(whyNot(start, game, on('staff:ana', 'rest'))).toBe('That is not on offer.')
    expect(whyNot(start, game, on('staff:ben', 'rest'))).toBeUndefined()
  })

  it('goes while a scene is open, and with a lock that stops everything', () => {
    const inScene = { ...start, sceneId: 'talk' }
    expect(actionsOn(inScene, game, 'staff:ana')).toEqual([])
    expect(staffIn(inScene, game)[0]!.actions).toEqual([])
    const locked = cafe([praise], { name: 'lock', locks: [{ when: { all: [] }, deny: ['*'], reason: 'Not now.' }] }).game
    expect(actionsOn(startingState(locked), locked, 'staff:ana')).toEqual([])
    const greyed = cafe([praise], { name: 'lock', locks: [{ when: { all: [] }, deny: ['action'], reason: 'Not now.' }] }).game
    expect(actionsOn(startingState(greyed), greyed, 'staff:ana')[0]!.disabled).toBe('Not now.')
  })

  it('works for the rules’ and a plugin’s actions, by their names', () => {
    const wave = definePlugin({
      id: 'greet',
      version: 1,
      actions: () => [{ id: 'wave', label: 'Wave', each: 'staff', effects: [{ stat: 'morale', of: '$', by: 1 }] }],
    })
    const { game } = loadGame(
      [
        {
          name: 'a',
          kinds: [{ id: 'staff', label: 'Staff', unique: true }],
          stats: [{ id: 'morale', label: 'Morale', of: 'staff' }],
          entities: [{ id: 'ana', of: 'staff', name: 'Ana' }],
        },
      ],
      {
        id: 'a',
        title: 'A',
        plugins: [wave],
      },
    )
    const [button] = actionsOn(startingState(game), game, 'staff:ana')
    expect(button!.command).toEqual(on('staff:ana', 'greet/wave'))
    expect((apply(startingState(game), game, button!.command) as { state: GameState }).state.entities.staff!.ana!.stats!.morale).toBe(1)
  })

  it('matches what the view gives, button for button', () => {
    for (const entry of staffIn(start, game)) expect(actionsOn(start, game, entry.ref as 'staff:ana')).toEqual(entry.actions)
  })
})

/** The café with some of the staff's morale changed. */
function cafeState(game: Game, morale: Record<string, number>): GameState {
  const state = startingState(game)
  return {
    ...state,
    entities: { ...state.entities, staff: Object.fromEntries(Object.entries(morale).map(([id, value]) => [id, { stats: { morale: value } }])) },
  }
}

describe('checking an action on each entity', () => {
  const problems = (...actions: ActionDef[]) => cafe(actions).problems.map((problem) => problem.what)
  const send = (command: Command): ActionDef => ({ id: 'send', label: 'Send', command })

  it('reports what the action names wrongly for its kind', () => {
    expect(problems({ id: 'odd', label: 'Odd', each: 'staff', effects: [{ stat: 'quality', of: '$', by: 1 }] })).toEqual([
      'stat "quality" belongs to dish, not staff',
    ])
    expect(problems({ id: 'odd', label: 'Odd', each: 'waiter' })).toContain('unknown kind "waiter"')
    expect(problems({ id: 'odd', label: 'Odd', each: 'staff', effects: [{ stat: 'morale', of: '$cook', by: 1 }] }).join()).toContain(
      '"$cook" names no one here',
    )
    expect(problems({ id: 'odd', label: 'Odd', each: { of: 'staff', draw: 1 } as never }).join()).toContain('only an each effect can draw')
  })

  it('reports a kind nothing shows', () => {
    expect(problems({ id: 'odd', label: 'Odd', each: 'secret' })).toEqual(['is on each secret, a kind with listed: false, so nothing shows its button'])
  })

  it('reports a command that names no entity, or one it shouldn’t', () => {
    expect(problems(praise, send({ type: 'action', id: 'praise' }))).toEqual(['action "praise" is on each entity of its each: say which one with of'])
    expect(problems({ id: 'wait', label: 'Wait' }, send(on('staff:ana', 'wait')))).toEqual(['action "wait" has no each, so it takes no of'])
    expect(problems(praise, send(on('staff:nobody'))).join()).toContain('nobody')
    expect(problems(praise, send(on('staff:ana')))).toEqual([])
  })
})
