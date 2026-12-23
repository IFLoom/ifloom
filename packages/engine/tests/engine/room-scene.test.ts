import { describe, expect, it } from 'vitest'
import { definePlugin } from '../../src/plugin.ts'
import { apply } from '../../src/reduce.ts'
import type { VariantOrder } from '../../src/scene.ts'
import type { GameState } from '../../src/types.ts'
import { loadGame, type Content } from '../../src/loader.ts'
import { startingState } from '../../src/intake.ts'
import { view } from '../../src/view.ts'

/**
 * A market stall: it fills the screen when no scene is open, offers a button
 * of its own, checks the goods content names, and checks its own content.
 */
const stall = definePlugin<{ open: boolean }>({
  id: 'stall',
  version: 1,
  start: () => ({ open: true }),
  conditions: { sells: (_state, args) => ['bread', 'eggs'].includes(String(args.item)) },
  commands: { haggle: { run: (state) => state } },
  scene: (_state, { slice }) =>
    slice.open ? { id: 'market', title: 'The market stall', body: [{ prose: 'stall.open' }, { variants: 'stall.cries' }] } : undefined,
  actions: () => [{ id: 'haggle', label: 'Haggle', command: { type: 'custom', name: 'stall/haggle' } }],
  references: {
    calls: (kind, name, args) =>
      kind === 'conditions' && name === 'sells' && !['bread', 'eggs', 'cheese'].includes(String(args.item))
        ? [{ problem: `nobody sells "${String(args.item)}"` }]
        : [],
  },
  check: (game, { problems }) =>
    problems([{ blocks: [{ prose: 'stall.sign' }] }, { command: { type: 'scene', id: 'stall.closing' } }]).map((what) => ({
      list: 'stall',
      id: game.id,
      what,
    })),
})

const market: Content = {
  name: 'market',
  prose: { 'stall.open': 'Crates of eggs and a heap of loaves.', 'stall.cries/1': '“Fresh bread!”', 'stall.cries/2': '“Eggs, a dozen!”' },
  variants: { 'stall.cries': ['stall.cries/1', 'stall.cries/2'] },
  actions: [
    { id: 'buy', label: 'Buy bread', blocked: [{ when: { not: { 'stall/sells': { item: 'bread' } } }, reason: 'Sold out.' }] },
    { id: 'ask', blocked: [{ when: { not: { 'stall/sells': { item: 'fish' } } }, reason: 'No.' }] },
  ],
}

function game(locks: Content['locks'] = []) {
  return loadGame([{ name: 'base', locks }, market], {
    id: 'market',
    title: 'Market Day',
    plugins: [stall],
  })
}

describe('a plugin’s room scene', () => {
  it('fills the screen while no scene is open, its blocks drawn under its own id', () => {
    const { game: g } = game()
    const shown = view(startingState(g), g)
    expect(shown.scene).toMatchObject({ id: null, title: 'The market stall', key: 'room:market' })
    expect(shown.scene.body).toMatch(/^Crates of eggs and a heap of loaves\.\n\n“(Fresh bread|Eggs, a dozen)!”$/)
  })

  it('leaves the game’s title and an empty page when no plugin answers', () => {
    const { game: g } = game()
    const closed = stall.write(startingState(g), { open: false })
    expect(view(closed, g).scene).toMatchObject({ title: 'Market Day', body: '' })
  })
})

describe('a room’s variants', () => {
  /** Two rooms, a hall whose body deals lines and a yard that shares none, and what can happen in them. */
  const house = (order?: VariantOrder) => {
    const rooms = definePlugin<{ at: string }>({
      id: 'rooms',
      version: 1,
      start: () => ({ at: 'hall' }),
      effects: { go: (_state, { to }, { set }) => set({ at: String(to) }) },
      scene: (_state, { slice }) => ({
        id: slice.at,
        title: slice.at,
        body: slice.at === 'hall' ? [{ variants: 'hall', ...(order ? { order } : {}) }] : [{ text: 'Rain.' }],
      }),
    })
    const { game: g } = loadGame(
      [
        {
          name: 'house',
          prose: { a: 'A', b: 'B', c: 'C' },
          variants: { hall: ['a', 'b', 'c'] },
          scenes: [{ id: 'chat', body: [{ text: 'Hello.' }], choices: [{ id: 'bye', label: 'Bye', effects: [{ scene: null }] }] }],
          minigames: [{ id: 'catch', start: 'wait', states: { wait: { on: [{ input: 'grab', go: 'done' }] }, done: { final: {} } } }],
          actions: [
            { id: 'yard', effects: [{ 'rooms/go': { to: 'yard' } }] },
            { id: 'hall', effects: [{ 'rooms/go': { to: 'hall' } }] },
            { id: 'look', effects: [{ kv: 'looked', by: 1 }] },
            { id: 'chat', effects: [{ scene: 'chat' }] },
            { id: 'play', effects: [{ minigame: 'catch' }] },
            { id: 'wait', effects: [{ turn: true }] },
            { id: 'afresh', effects: [{ kv: 'variants:hall', to: 0 }, { 'rooms/go': { to: 'yard' } }] },
          ],
        },
      ],
      { id: 'house', title: 'House', plugins: [rooms] },
    )
    let state: GameState = { ...startingState(g), sceneId: null }
    const body = () => view(state, g).scene.body
    const act = (...ids: string[]) => {
      for (const id of ids) {
        const done = apply(state, g, id === 'bye' ? { type: 'choose', id } : id === 'grab' ? { type: 'minigame', input: id } : { type: 'action', id })
        if (!done.ok) throw new Error(done.reason)
        state = done.state
      }
      return body()
    }
    return { body, act }
  }

  it('hold still while the player is in the room, and move on when they come back', () => {
    const { body, act } = house('cycle')
    expect([body(), act('look'), act('look')]).toEqual(['A', 'A', 'A'])
    expect([act('yard', 'hall'), act('chat', 'bye'), act('yard', 'look', 'hall'), act('play', 'grab')]).toEqual(['B', 'C', 'A', 'B'])
  })

  it('move on as a turn ends in the room', () => {
    const { act } = house('cycle')
    expect([act('wait'), act('wait'), act('wait')]).toEqual(['B', 'C', 'A'])
  })

  it('go round a rotation without a repeat in one turn, and run out with order once', () => {
    const rotating = house()
    expect([rotating.body(), rotating.act('yard', 'hall'), rotating.act('yard', 'hall')].sort()).toEqual(['A', 'B', 'C'])
    const once = house('once')
    expect([once.body(), once.act('yard', 'hall'), once.act('yard', 'hall'), once.act('yard', 'hall')]).toEqual(['A', 'B', 'C', ''])
  })

  it('leave a count the command set itself', () => {
    const { act } = house('cycle')
    act('yard', 'hall')
    expect(act('afresh', 'hall')).toBe('A')
  })
})

describe('a plugin’s buttons', () => {
  it('come before the game’s own, drawn the same way', () => {
    const { game: g } = game()
    expect(view(startingState(g), g).actions.map((action) => action.id)).toEqual(['haggle', 'buy'])
  })

  it('are left off the screen, like any button, by a lock that hides', () => {
    const { game: g } = game([{ when: { kv: 'rain' }, deny: ['stall/*'], hide: true, reason: 'Packed up.' }])
    const raining = { ...startingState(g), kv: { rain: true } }
    expect(view(raining, g).actions.map((action) => action.id)).toEqual(['buy'])
  })
})

describe('checking content that calls a plugin', () => {
  it('asks the plugin about what each call passes, and lends its check the loader’s words', () => {
    const { problems } = game()
    expect(problems.map((problem) => `${problem.where}: ${problem.what}`)).toEqual([
      'action ask: nobody sells "fish"',
      'stall market: no prose for "stall.sign"',
      'stall market: opens unknown scene "stall.closing"',
    ])
  })
})
