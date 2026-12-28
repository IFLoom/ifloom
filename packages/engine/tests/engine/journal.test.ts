import { describe, expect, it } from 'vitest'
import { amountOf, apply, holds, loadGame, loadState, view, type Condition, type Content, type EffectRef, type Game, type GameState } from '../../src/index.ts'
import { definePlugin, type Plugin } from '../../src/plugin.ts'
import { freshState, loadChecked, play } from '../../src/testing.ts'

/** A few streets, with the news in one tag and the player's own notes in another. */
const town = (effects: Record<string, EffectRef[]> = {}): Content => ({
  kinds: [
    { id: 'street', label: 'Street', unique: true },
    { id: 'cat', label: 'Cat', unique: true },
  ],
  entities: [
    { id: 'mill', of: 'street', name: 'Mill Lane' },
    { id: 'high', of: 'street', name: 'High Street' },
  ],
  stats: [{ id: 'coins', label: 'Coins', start: 12 }],
  actions: [{ id: 'wait', effects: [{ turn: true }] }, ...Object.entries(effects).map(([id, list]) => ({ id, effects: list }))],
  journalTags: [
    { id: 'news', name: 'News', keep: 3 },
    { id: 'diary', name: 'Diary' },
  ],
  journal: [
    { id: 'leaflets', title: 'Leaflets on $street', text: 'Someone put leaflets through every door on $street.', args: ['street'], tag: 'news', weight: 2 },
    { id: 'rain', text: 'It rained.', tag: 'news' },
    { id: 'takings', text: 'We took £$taken, and I have {{coins|no}} left.', args: ['taken'], tag: 'diary' },
    { id: 'stray', text: '$cat followed me home. It looked {{kv:mood of=$cat|worn out}}.', args: ['cat'] },
  ],
})

const load = (content: Content = town(), plugins: Plugin[] = []): Game => loadChecked([content], { id: 'town', title: 'Town', plugins })
const run = (state: GameState, game: Game, id: string) => play(state, game, { type: 'action', id })
const read = (state: GameState, game: Game) => view(state, game).journal
const texts = (state: GameState, game: Game) => read(state, game).entries.map((entry) => entry.text)
const problems = (content: Content) => loadGame([content], { id: 'town', title: 'Town' }).problems.map((problem) => problem.what)

describe('the journal', () => {
  it('writes entries down with their arguments, and shows them newest first', () => {
    const game = load(town({ post: [{ journal: 'leaflets', with: { street: 'street:mill' } }], rain: [{ journal: 'rain' }] }))
    const state = run(run(run(freshState(game), game, 'post'), game, 'wait'), game, 'rain')
    expect(read(state, game).entries.map(({ title, text, tag, weight, turn }) => ({ title, text, tag, weight, turn }))).toEqual([
      { title: null, text: 'It rained.', tag: 'news', weight: 1, turn: 1 },
      {
        title: 'Leaflets on Mill Lane',
        text: 'Someone put leaflets through every door on Mill Lane.',
        tag: 'news',
        weight: 2,
        turn: 0,
      },
    ])
    expect(read(state, game).tags).toEqual([
      { id: 'news', name: 'News' },
      { id: 'diary', name: 'Diary' },
    ])
  })
})

describe('what the save keeps', () => {
  it('is no words, so a corrected line reaches an entry already written', () => {
    const content = town({ post: [{ journal: 'leaflets', with: { street: 'street:mill' } }] })
    const game = load(content)
    const state = run(freshState(game), game, 'post')
    expect(state.journal).toEqual({ written: [{ n: 1, entry: 'leaflets', turn: 0, with: { street: 'street:mill' } }], dropped: {} })
    const later = JSON.parse(JSON.stringify(content)) as Content
    later.journal![0]!.text = 'Paper all over $street.'
    const fixed = load(later)
    const loaded = loadState(JSON.parse(JSON.stringify(state)), fixed)
    expect(loaded.ok && texts(loaded.value, fixed)).toEqual(['Paper all over Mill Lane.'])
  })

  it('keeps a number as it was then', () => {
    const game = load(
      town({
        count: [
          { journal: 'takings', with: { taken: { stat: 'coins' } } },
          { stat: 'coins', by: 30 },
        ],
      }),
    )
    const state = run(run(freshState(game), game, 'count'), game, 'count')
    expect(texts(state, game)).toEqual(['We took £42, and I have no left.', 'We took £12, and I have no left.'])
  })

  it('keeps the name of an entity made in play once it is gone, and reads a declared one from content', () => {
    const game = load(
      town({
        find: [
          {
            create: 'cat',
            with: { name: 'Biscuit' },
            effects: [
              { journal: 'stray', with: { cat: '$' } },
              { kv: 'mood', of: '$', to: 'pleased' },
            ],
          },
        ],
        leave: [{ each: 'cat', effects: [{ remove: '$' }] }],
        post: [{ journal: 'leaflets', with: { street: 'street:mill' } }],
        demolish: [{ remove: 'street:mill' }],
      }),
    )
    const here = run(freshState(game), game, 'find')
    expect(texts(here, game)).toEqual(['Biscuit followed me home. It looked pleased.'])
    const gone = run(run(run(here, game, 'leave'), game, 'post'), game, 'demolish')
    expect(texts(gone, game)).toEqual(['Someone put leaflets through every door on Mill Lane.', 'Biscuit followed me home. It looked worn out.'])
  })

  it('drops the oldest of a tag past its keep, and still counts them', () => {
    const game = load(town({ rain: [{ journal: 'rain' }], count: [{ journal: 'takings', with: { taken: 1 } }] }))
    let state = run(freshState(game), game, 'count')
    for (let day = 0; day < 5; day += 1) state = run(run(state, game, 'rain'), game, 'wait')
    const { entries } = read(state, game)
    expect(entries.map((entry) => entry.id)).toEqual(['rain', 'rain', 'rain', 'takings'])
    expect(new Set(entries.map((entry) => entry.key)).size).toBe(4)
    expect(amountOf(state, game, { journal: { tag: 'news' } })).toBe(5)
    expect(amountOf(state, game, { journal: 'rain' })).toBe(5)
    expect(holds(state, game, { journal: 'rain', gte: 5 })).toBe(true)
  })

  it('leaves out an entry the game no longer has', () => {
    const game = load()
    const state = freshState(game)
    const old: GameState = { ...state, journal: { written: [{ n: 1, entry: 'gone', turn: 0 }], dropped: {} } }
    expect(read(old, game).entries).toEqual([])
  })
})

describe('the journal condition', () => {
  const game = load(town({ mill: [{ journal: 'leaflets', with: { street: 'street:mill' } }], rain: [{ journal: 'rain' }] }))
  const state = run(run(run(run(freshState(game), game, 'mill'), game, 'wait'), game, 'rain'), game, 'rain')

  it('asks of an entry, a tag, its arguments and the last few turns', () => {
    const asks = (asked: Condition) => holds(state, game, asked)
    expect([asks({ journal: 'leaflets' }), asks({ journal: 'takings' }), asks({ journal: { tag: 'news' } }), asks({ journal: { tag: 'diary' } })]).toEqual([
      true,
      false,
      true,
      false,
    ])
    expect([asks({ journal: { tag: 'news' }, gte: 3 }), asks({ journal: { tag: 'news' }, gte: 4 })]).toEqual([true, false])
    expect([asks({ journal: 'leaflets', with: { street: 'street:mill' } }), asks({ journal: 'leaflets', with: { street: 'street:high' } })]).toEqual([
      true,
      false,
    ])
    expect([asks({ journal: 'leaflets', within: 1 }), asks({ journal: 'leaflets', within: 2 }), asks({ journal: 'rain', within: 1, gte: 2 })]).toEqual([
      false,
      true,
      true,
    ])
  })

  it('counts for each entity a selection asks about', () => {
    const untold = { count: { of: 'street', where: { not: { journal: 'leaflets', with: { street: '$' } } } } }
    expect(amountOf(state, game, untold)).toBe(1)
  })

  it('writes one for each entity, by the name the selection gives it', () => {
    const all = load(town({ all: [{ each: { of: 'street', as: 'one' }, effects: [{ journal: 'leaflets', with: { street: '$one' } }] }] }))
    expect(read(run(freshState(all), all, 'all'), all).entries.map((entry) => entry.title)).toEqual(['Leaflets on High Street', 'Leaflets on Mill Lane'])
  })
})

describe('dates', () => {
  /** A plugin that keeps the time: a bell that rings once a turn. */
  const bells = (id = 'bells') =>
    definePlugin<{ rung: number }>({
      id,
      version: 1,
      start: () => ({ rung: 1 }),
      onTurn: (state, { slice, set }) => set({ rung: slice.rung + 1 }, state),
      moment: (_state, { slice }) => ({ bell: slice.rung }),
      momentLabel: (_state, { bell }) => (bell === undefined ? undefined : `${id} ${String(bell)}`),
    })
  const paper = () => definePlugin({ id: 'paper', version: 1, start: () => ({}), onTurn: (state, { apply: run }) => run([{ journal: 'rain' }], state) })
  const whens = (state: GameState, game: Game) => read(state, game).entries.map((entry) => entry.when)

  it('come from the plugin that keeps the time, as it was when the entry was written', () => {
    const game = load(town({ rain: [{ journal: 'rain' }] }), [bells()])
    const state = run(run(run(freshState(game), game, 'rain'), game, 'wait'), game, 'rain')
    expect(state.journal.written.map((one) => one.moment)).toEqual([{ bell: 1 }, { bell: 2 }])
    expect(whens(state, game)).toEqual(['bells 2', 'bells 1'])
  })

  it('are the new turn’s for one written as a turn ends, in whichever order the plugins are listed', () => {
    for (const plugins of [
      [bells(), paper()],
      [paper(), bells()],
    ]) {
      const game = load(town(), plugins)
      expect(whens(run(run(freshState(game), game, 'wait'), game, 'wait'), game)).toEqual(['bells 3', 'bells 2'])
    }
  })

  it('come from the first plugin that answers, and from the turn when none knows the moment', () => {
    const both = load(town({ rain: [{ journal: 'rain' }] }), [bells('church'), bells('school')])
    const state = run(freshState(both), both, 'rain')
    expect(whens(state, both)).toEqual(['church 1'])
    // A save from when the game had something else to keep the time.
    const other: GameState = { ...state, journal: { ...state.journal, written: state.journal.written.map((one) => ({ ...one, moment: { tide: 'high' } })) } }
    expect(whens(other, both)).toEqual(['Turn 1'])
  })

  it('are turns with no plugin to keep the time', () => {
    const game = load(town({ rain: [{ journal: 'rain' }] }))
    const state = run(run(freshState(game), game, 'wait'), game, 'rain')
    expect(state.journal.written[0]).not.toHaveProperty('moment')
    expect(whens(state, game)).toEqual(['Turn 2'])
  })
})

describe('the content checker', () => {
  const writing = (effect: EffectRef) => problems(town({ go: [effect] }))

  it('reports an entry, a tag, an entity and arguments that are wrong', () => {
    expect(writing({ journal: 'snow' })).toEqual(['unknown journal entry "snow"'])
    expect(writing({ journal: 'leaflets' })).toEqual(['the journal entry "leaflets" takes street'])
    expect(writing({ journal: 'rain', with: { street: 'street:mill' } })).toEqual(['the journal entry "rain" takes no arguments, not street'])
    expect(writing({ journal: 'leaflets', with: { street: 'street:moon' } })).toHaveLength(1)
    expect(writing({ journal: 'takings', with: { taken: { stat: 'pounds' } } })).toHaveLength(1)
    const asking = (when: Condition) => problems({ ...town(), triggers: [{ id: 'go', when, effects: [] }] })
    expect(asking({ journal: 'snow' })).toEqual(['unknown journal entry "snow"'])
    expect(asking({ journal: { tag: 'nwes' } })).toEqual(['unknown journal tag "nwes"'])
    expect(asking({ journal: 'rain', with: { street: 'street:mill' } })).toEqual(['the journal entry "rain" takes no arguments, not street'])
    expect(asking({ value: 'x/y', gte: { journal: 'snow' } } as Condition)).toContain('unknown journal entry "snow"')
    expect(asking({ journal: 'leaflets', within: { stat: 'pounds' } })).toHaveLength(1)
  })

  it('reports words with an argument the entry does not take, and a tag that keeps nothing', () => {
    const content = town()
    content.journalTags = [{ id: 'news', name: 'News', keep: 0 }]
    content.journal = [{ id: 'fair', text: 'The fair came to $street, for $5.', tag: 'nwes' }]
    expect(problems(content).sort()).toEqual([
      '$street is in its words but not in its args',
      'keep must be a whole number, 1 or more',
      'unknown journal tag "nwes"',
    ])
  })

  it('does nothing for an entry the game lacks', () => {
    const { game } = loadGame([town({ go: [{ journal: 'snow' }] })], { id: 'town', title: 'Town' })
    expect(apply(freshState(game), game, { type: 'action', id: 'go' }).state.journal).toEqual({ written: [], dropped: {} })
  })
})

describe('an entry, once written', () => {
  it('stays about whoever was played then', () => {
    const game = load(town({ be: [{ you: 'street:mill' }], write: [{ journal: 'leaflets', with: { street: 'you' } }], swap: [{ you: 'street:high' }] }))
    const written = run(run(freshState(game), game, 'be'), game, 'write')
    expect(read(run(written, game, 'swap'), game).entries[0]!.title).toBe('Leaflets on Mill Lane')
  })

  it('keeps its key as others are dropped, and gives no room to those content no longer has', () => {
    const game = load(town({ rain: [{ journal: 'rain' }], stray: [{ journal: 'stray', with: { cat: 'street:mill' } }] }))
    let state = run(freshState(game), game, 'stray')
    const key = read(state, game).entries[0]!.key
    for (let n = 0; n < 5; n += 1) state = run(state, game, 'rain')
    const keys = read(state, game).entries.map((entry) => entry.key)
    expect(keys.at(-1)).toBe(key)
    expect(new Set(keys).size).toBe(4)
    const retired = Array.from({ length: 500 }, (_, n) => ({ n: 100 + n, entry: 'retired', turn: 0 }))
    const old: GameState = { ...state, journal: { ...state.journal, written: [...state.journal.written, ...retired] } }
    expect(texts(run(old, game, 'stray'), game).filter((text) => text.includes('followed me home'))).toHaveLength(2)
  })
})
