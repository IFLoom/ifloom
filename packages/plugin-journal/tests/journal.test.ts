import { describe, expect, it } from 'vitest'
import { amountOf, apply, holds, loadGame, loadState, view, type Content, type EffectRef, type Game, type GameState } from '@ifloom/engine'
import { definePlugin, type Plugin } from '@ifloom/engine/plugin'
import { freshState, loadChecked, partnerCases, play } from '@ifloom/engine/testing'
import { calendar } from '@ifloom/plugin-calendar'
import { journal } from '../src/index.ts'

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
  data: {
    journal: {
      tags: [
        { id: 'news', name: 'News', keep: 3 },
        { id: 'diary', name: 'Diary' },
      ],
      entries: [
        { id: 'leaflets', title: 'Leaflets on $street', text: 'Someone put leaflets through every door on $street.', args: ['street'], tag: 'news', weight: 2 },
        { id: 'rain', text: 'It rained.', tag: 'news' },
        { id: 'takings', text: 'We took £$taken, and I have {{coins|no}} left.', args: ['taken'], tag: 'diary' },
        { id: 'stray', text: '$cat followed me home. It looked {{kv:mood of=$cat|worn out}}.', args: ['cat'] },
      ],
    },
  },
})

const load = (content: Content = town(), plugins: Plugin[] = [journal()]): Game => loadChecked([content], { id: 'town', title: 'Town', plugins })
const run = (state: GameState, game: Game, id: string) => play(state, game, { type: 'action', id })
const read = (state: GameState, game: Game) => view(state, game).plugins.journal!
const texts = (state: GameState, game: Game) => read(state, game).entries.map((entry) => entry.text)
const problems = (content: Content) => loadGame([content], { id: 'town', title: 'Town', plugins: [journal()] }).problems.map((problem) => problem.what)

for (const { name, plugins } of partnerCases(journal(), [calendar()])) {
  describe(`journal, ${name}`, () => {
    it('writes entries down with their arguments, and shows them newest first', () => {
      const game = load(town({ post: [journal.write('leaflets', { street: 'street:mill' })], rain: [journal.write('rain')] }), plugins)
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
}

describe('what the save keeps', () => {
  it('is no words, so a corrected line reaches an entry already written', () => {
    const content = town({ post: [journal.write('leaflets', { street: 'street:mill' })] })
    const game = load(content)
    const state = run(freshState(game), game, 'post')
    expect(state.plugins.journal!.state).toEqual({ written: [{ n: 1, entry: 'leaflets', turn: 0, with: { street: 'street:mill' } }], dropped: {} })
    const later = structuredClone(content)
    ;(later.data!.journal!.entries as unknown as { text: string }[])[0]!.text = 'Paper all over $street.'
    const fixed = load(later)
    const loaded = loadState(JSON.parse(JSON.stringify(state)), fixed)
    expect(loaded.ok && texts(loaded.value, fixed)).toEqual(['Paper all over Mill Lane.'])
  })

  it('keeps a number as it was then', () => {
    const game = load(town({ count: [journal.write('takings', { taken: { stat: 'coins' } }), { stat: 'coins', by: 30 }] }))
    const state = run(run(freshState(game), game, 'count'), game, 'count')
    expect(texts(state, game)).toEqual(['We took £42, and I have no left.', 'We took £12, and I have no left.'])
  })

  it('keeps the name of an entity made in play once it is gone, and reads a declared one from content', () => {
    const game = load(
      town({
        find: [{ create: 'cat', with: { name: 'Biscuit' }, effects: [journal.write('stray', { cat: '$' }), { kv: 'mood', of: '$', to: 'pleased' }] }],
        leave: [{ each: 'cat', effects: [{ remove: '$' }] }],
        post: [journal.write('leaflets', { street: 'street:mill' })],
        demolish: [{ remove: 'street:mill' }],
      }),
    )
    const here = run(freshState(game), game, 'find')
    expect(texts(here, game)).toEqual(['Biscuit followed me home. It looked pleased.'])
    const gone = run(run(run(here, game, 'leave'), game, 'post'), game, 'demolish')
    expect(texts(gone, game)).toEqual(['Someone put leaflets through every door on Mill Lane.', 'Biscuit followed me home. It looked worn out.'])
  })

  it('drops the oldest of a tag past its keep, and still counts them', () => {
    const game = load(town({ rain: [journal.write('rain')], count: [journal.write('takings', { taken: 1 })] }))
    let state = run(freshState(game), game, 'count')
    for (let day = 0; day < 5; day += 1) state = run(run(state, game, 'rain'), game, 'wait')
    const { entries } = read(state, game)
    expect(entries.map((entry) => entry.id)).toEqual(['rain', 'rain', 'rain', 'takings'])
    expect(new Set(entries.map((entry) => entry.key)).size).toBe(4)
    expect(amountOf(state, game, journal.written({ tag: 'news' }))).toBe(5)
    expect(amountOf(state, game, journal.written({ entry: 'rain' }))).toBe(5)
    expect(holds(state, game, journal.wrote({ entry: 'rain', gte: 5 }))).toBe(true)
  })

  it('leaves out an entry the game no longer has', () => {
    const game = load()
    const state = freshState(game)
    const old: GameState = { ...state, plugins: { ...state.plugins, journal: { version: 1, state: { written: [{ entry: 'gone', turn: 0 }], dropped: {} } } } }
    expect(read(old, game).entries).toEqual([])
  })
})

describe('journal/wrote', () => {
  const game = load(town({ mill: [journal.write('leaflets', { street: 'street:mill' })], rain: [journal.write('rain')] }))
  const state = run(run(run(run(freshState(game), game, 'mill'), game, 'wait'), game, 'rain'), game, 'rain')

  it('asks of an entry, a tag, its arguments and the last few turns', () => {
    const asks = (asked: Parameters<typeof journal.wrote>[0]) => holds(state, game, journal.wrote(asked))
    expect([asks({ entry: 'leaflets' }), asks({ entry: 'takings' }), asks({ tag: 'news' }), asks({ tag: 'diary' })]).toEqual([true, false, true, false])
    expect([asks({ tag: 'news', gte: 3 }), asks({ tag: 'news', gte: 4 })]).toEqual([true, false])
    expect([asks({ entry: 'leaflets', with: { street: 'street:mill' } }), asks({ entry: 'leaflets', with: { street: 'street:high' } })]).toEqual([true, false])
    expect([asks({ entry: 'leaflets', within: 1 }), asks({ entry: 'leaflets', within: 2 }), asks({ entry: 'rain', within: 1, gte: 2 })]).toEqual([
      false,
      true,
      true,
    ])
  })

  it('counts for each entity a selection asks about', () => {
    const untold = { count: { of: 'street', where: { not: journal.wrote({ entry: 'leaflets', with: { street: '$' } }) } } }
    expect(amountOf(state, game, untold)).toBe(1)
  })

  it('writes one for each entity, by the name the selection gives it', () => {
    const all = load(town({ all: [{ each: { of: 'street', as: 'one' }, effects: [journal.write('leaflets', { street: '$one' })] }] }))
    expect(read(run(freshState(all), all, 'all'), all).entries.map((entry) => entry.title)).toEqual(['Leaflets on High Street', 'Leaflets on Mill Lane'])
  })
})

describe('with the calendar', () => {
  it('dates each entry by the day it was written on, whatever the day is now', () => {
    const game = load(town({ rain: [journal.write('rain')] }), [calendar({ start: { date: '1986-09-01' } }), journal()])
    const state = run(run(run(freshState(game), game, 'rain'), game, 'wait'), game, 'rain')
    expect(read(state, game).entries.map((entry) => entry.when)).toEqual(['Tuesday morning · 2 September 1986', 'Monday morning · 1 September 1986'])
  })

  it('gives one written as a turn ends the new day, in whichever order the plugins are listed', () => {
    const paper = () => definePlugin({ id: 'paper', version: 1, start: () => ({}), onTurn: (state, { apply: run }) => run([journal.write('rain')], state) })
    for (const plugins of [
      [calendar(), paper(), journal()],
      [paper(), journal(), calendar()],
    ]) {
      const game = load(town(), plugins)
      const state = run(run(freshState(game), game, 'wait'), game, 'wait')
      expect(read(state, game).entries.map(({ turn, when }) => [turn, when])).toEqual([
        [2, 'Day 3 · Wednesday morning'],
        [1, 'Day 2 · Tuesday morning'],
      ])
    }
  })

  it('counts turns without one', () => {
    const game = load(town({ rain: [journal.write('rain')] }))
    expect(read(run(run(freshState(game), game, 'wait'), game, 'rain'), game).entries[0]!.when).toBe('Turn 2')
  })
})

describe('the content checker', () => {
  const writing = (effect: EffectRef) => problems(town({ go: [effect] }))

  it('reports an entry, a tag, an entity and arguments that are wrong', () => {
    expect(writing(journal.write('snow'))).toEqual(['unknown journal entry "snow"'])
    expect(writing(journal.write('leaflets'))).toEqual(['the journal entry "leaflets" takes street'])
    expect(writing(journal.write('rain', { street: 'street:mill' }))).toEqual(['the journal entry "rain" takes no arguments, not street'])
    expect(writing(journal.write('leaflets', { street: 'street:moon' }))).toHaveLength(1)
    expect(writing(journal.write('takings', { taken: { stat: 'pounds' } }))).toHaveLength(1)
    const asking = town()
    asking.actions = [{ id: 'go', when: journal.wrote({}), effects: [] }]
    expect(problems(asking)).toEqual(['"journal/wrote" needs an "entry" or a "tag"'])
  })

  it('reports words with an argument the entry does not take, and a tag that keeps nothing', () => {
    const content = town()
    content.data = {
      journal: {
        tags: [{ id: 'news', name: 'News', keep: 0 }],
        entries: [{ id: 'fair', text: 'The fair came to $street, for $5.', tag: 'nwes' }],
      },
    }
    expect(problems(content).sort()).toEqual([
      '$street is in its words but not in its args',
      'keep must be a whole number, 1 or more',
      'unknown journal tag "nwes"',
    ])
  })

  it('does nothing for an entry the game lacks', () => {
    const { game } = loadGame([town({ go: [journal.write('snow')] })], { id: 'town', title: 'Town', plugins: [journal()] })
    expect(apply(freshState(game), game, { type: 'action', id: 'go' }).state.plugins.journal!.state).toEqual({ written: [], dropped: {} })
  })
})

describe('an entry, once written', () => {
  it('stays about whoever was played then', () => {
    const game = load(town({ be: [{ you: 'street:mill' }], write: [journal.write('leaflets', { street: 'you' })], swap: [{ you: 'street:high' }] }))
    const written = run(run(freshState(game), game, 'be'), game, 'write')
    expect(read(run(written, game, 'swap'), game).entries[0]!.title).toBe('Leaflets on Mill Lane')
  })

  it('keeps its key as others are dropped, and gives no room to those content no longer has', () => {
    const game = load(town({ rain: [journal.write('rain')], stray: [journal.write('stray', { cat: 'street:mill' })] }))
    let state = run(freshState(game), game, 'stray')
    const key = read(state, game).entries[0]!.key
    for (let n = 0; n < 5; n += 1) state = run(state, game, 'rain')
    const keys = read(state, game).entries.map((entry) => entry.key)
    expect(keys.at(-1)).toBe(key)
    expect(new Set(keys).size).toBe(4)
    const slice = state.plugins!.journal as unknown as { state: { written: object[] } }
    const retired = Array.from({ length: 500 }, (_, n) => ({ n: 100 + n, entry: 'retired', turn: 0 }))
    const old = {
      ...state,
      plugins: { ...state.plugins, journal: { ...slice, state: { ...slice.state, written: [...slice.state.written, ...retired] } } },
    } as unknown as GameState
    expect(texts(run(old, game, 'stray'), game).filter((text) => text.includes('followed me home'))).toHaveLength(2)
  })
})
