import { describe, expect, it } from 'vitest'
import {
  SCHEMA,
  applyEffects,
  createRunner,
  entitiesOf,
  entityKv,
  entityName,
  loadGame,
  replay,
  statValue,
  translatableFields,
  type Content,
  type EffectRef,
  type Game,
  type GameState,
  type Pack,
} from '../../src/index.ts'
import { buildEffects } from '../../src/custom.ts'
import { freshState, loadChecked } from '../../src/testing.ts'

/** Two passers-by, each with a drawn name, mood and company. */
const PASSERS_BY: EffectRef = {
  create: 'visitor',
  by: 3,
  with: {
    name: { join: [{ pool: 'first' }, { pool: 'last' }] },
    stats: { mood: { random: [1, 5] }, patience: 3 },
    kv: { company: { pool: 'company' }, local: true },
  },
}

const town: Content = {
  name: 'town',
  kinds: [{ id: 'visitor', label: 'Visitor' }],
  stats: [
    { id: 'wealth', label: 'Wealth', start: 4 },
    { id: 'mood', label: 'Mood', of: 'visitor', max: 5 },
    { id: 'patience', label: 'Patience', of: 'visitor' },
  ],
  entities: [{ id: 'pattern', of: 'visitor', name: 'A regular', stats: { mood: 1, patience: 4 } }],
  pools: {
    first: ['Ana', 'Ben', 'Cleo', 'Dev', 'Esme', 'Finn'],
    last: ['Hart', 'Moss', 'Reed'],
    company: [
      { value: 'none', weight: 60 },
      { value: 'dog', weight: 39 },
      { value: 'parrot', weight: 1 },
    ],
    moods: [2, 4],
  },
  media: {
    pools: {
      faces: [
        { src: 'face/sun.png', tags: ['outdoors'] },
        { src: 'face/lamp.png', tags: ['indoors'] },
      ],
    },
  },
  actions: [
    { id: 'crowd', effects: [PASSERS_BY] },
    { id: 'one', effects: [{ ...PASSERS_BY, by: 1 } as EffectRef] },
    { id: 'sleep', effects: [{ turn: true }] },
  ],
}

const load = (): Game => loadChecked([town], { id: 'g', title: 'g' })
const fresh = (g: Game, seed = 7) => freshState(g, { seed })
const run = (state: GameState, g: Game, ...effects: EffectRef[]) => applyEffects(state, g, buildEffects(g, effects))
const made = (state: GameState, g: Game) =>
  entitiesOf(state, g, 'visitor')
    .filter((ref) => ref !== 'visitor:pattern')
    .map((ref) => ({
      name: entityName(state, g, ref),
      mood: statValue(state, g, 'mood', ref),
      patience: statValue(state, g, 'patience', ref),
      kv: entityKv(state, g, ref),
    }))

describe('a create effect that draws its fields', () => {
  it('makes several from pools, ranges, joins and fixed values', () => {
    const g = load()
    const state = run(fresh(g), g, PASSERS_BY)
    expect(entitiesOf(state, g, 'visitor')).toEqual(['visitor:pattern', 'visitor:#1', 'visitor:#2', 'visitor:#3'])
    for (const one of made(state, g)) {
      expect(one.name).toMatch(/^(Ana|Ben|Cleo|Dev|Esme|Finn) (Hart|Moss|Reed)$/)
      expect(one.mood).toBeGreaterThanOrEqual(1)
      expect(one.mood).toBeLessThanOrEqual(5)
      expect(one.patience).toBe(3)
      expect(['none', 'dog', 'parrot']).toContain(one.kv.company)
      expect(one.kv.local).toBe(true)
    }
    // The save holds plain values: nothing in it says they were drawn.
    expect(JSON.stringify(state.entities)).not.toMatch(/pool|random|join/)
  })

  it('draws each one differently, and the same again from the same save', () => {
    const g = load()
    const once = made(run(fresh(g), g, PASSERS_BY), g)
    expect(made(run(fresh(g), g, PASSERS_BY), g)).toEqual(once)
    // One at a time makes the same three as three at once.
    const single = { ...PASSERS_BY, by: 1 } as EffectRef
    expect(made(run(fresh(g), g, single, single, single), g)).toEqual(once)
    const names = new Set(Array.from({ length: 20 }, (_, seed) => made(run(fresh(g, seed), g, single), g)[0].name))
    expect(names.size).toBeGreaterThan(5)
  })

  it('picks from a pool by weight', () => {
    const g = load()
    const company = made(run(fresh(g), g, { ...PASSERS_BY, by: 400 } as EffectRef), g).map((one) => one.kv.company)
    const count = (value: string) => company.filter((entry) => entry === value).length
    expect(count('none')).toBeGreaterThan(count('dog'))
    expect(count('dog')).toBeGreaterThan(100)
  })

  it('replays exactly', () => {
    const g = load()
    const runner = createRunner(g, fresh(g))
    for (const id of ['crowd', 'sleep', 'one', 'crowd']) runner.apply({ type: 'action', id })
    expect(made(runner.state, g)).toHaveLength(7)
    expect(replay(g, runner.log())).toEqual({ ok: true, value: runner.state })
  })

  it('takes amounts for `by` and the ends of a range', () => {
    const g = load()
    const state = run(fresh(g), g, {
      create: 'visitor',
      by: 'wealth',
      with: { name: 'Someone', stats: { patience: { random: ['wealth', { sum: ['wealth', 0] }] } } },
    })
    expect(made(state, g).map((one) => one.patience)).toEqual([4, 4, 4, 4])
    expect(run(fresh(g), g, { create: 'visitor', by: { stat: 'wealth', of: 'visitor:nobody' }, with: { name: 'No one' } }).entities).toEqual({})
  })

  it('draws a picture from a pool of files by its tags, and a stat from a pool of numbers', () => {
    const g = load()
    const state = run(fresh(g), g, {
      create: 'visitor',
      by: 5,
      with: { name: 'A', image: { pool: 'faces', tags: ['outdoors'] }, stats: { mood: { pool: 'moods' } } },
    })
    const records = Object.values(state.entities.visitor)
    expect(records.map((record) => record.image)).toEqual(Array(5).fill('face/sun.png'))
    for (const record of records) expect([2, 4]).toContain(record.stats?.mood)
  })

  it('keeps a drawn stat equal to its `like` now, so a later change to the `like` leaves it alone', () => {
    const g = load()
    let state = run(fresh(g), g, { create: 'visitor', like: 'visitor:pattern', with: { stats: { mood: { random: [1, 1] } } } })
    state = run(state, g, { stat: 'mood', of: 'visitor:pattern', to: 5 }, { stat: 'patience', of: 'visitor:pattern', to: 9 })
    expect(statValue(state, g, 'mood', 'visitor:#1')).toBe(1)
    // What it wasn't given still follows the one it's like.
    expect(statValue(state, g, 'patience', 'visitor:#1')).toBe(9)
  })

  it('deals an entity made again under a fixed id afresh on another turn', () => {
    const g = load()
    const guest: EffectRef = { create: 'visitor', with: { id: 'guest', kv: { number: { random: [1, 1_000_000] } } } }
    const first = run(fresh(g), g, guest)
    const again = run(first, g, { remove: 'visitor:guest' }, { turn: true }, guest)
    expect(entityKv(again, g, 'visitor:guest').number).not.toBe(entityKv(first, g, 'visitor:guest').number)
  })

  it('runs its effects for each one made, with `$` as it', () => {
    const g = load()
    const state = run(fresh(g), g, { create: 'visitor', by: 2, with: { name: 'A' }, effects: [{ kv: 'seated', of: '$', to: true }] })
    expect(made(state, g).map((one) => one.kv)).toEqual([{ seated: true }, { seated: true }])
  })
})

describe('pools of values', () => {
  it('are replaced whole by a later pack', () => {
    const mod: Pack = { id: 'mod', schema: SCHEMA, pools: { first: ['Zed'] } }
    const { game, problems } = loadGame([town], { id: 'g', title: 'g' }, { packs: [mod] })
    expect(problems).toEqual([])
    expect(made(run(fresh(game), game, PASSERS_BY), game).every((one) => one.name.startsWith('Zed '))).toBe(true)
    expect(game.pools?.last).toEqual(['Hart', 'Moss', 'Reed'])
  })

  it('give no words to translate, and a drawn name gives only its fixed parts', () => {
    const { game } = loadGame(
      [
        {
          ...town,
          actions: [{ id: 'dock', effects: [{ create: 'visitor', with: { name: { join: ['Captain', { pool: 'last' }] }, description: { pool: 'first' } } }] }],
        },
      ],
      { id: 'g', title: 'g' },
    )
    const words = translatableFields(game).filter((field) => field.key.startsWith('action.dock.'))
    expect(words.map((field) => field.text)).toEqual(['Captain'])
    const key = words[0].key
    const french = loadGame(
      [{ ...town, actions: game.actions }],
      { id: 'g', title: 'g' },
      { packs: [{ id: 'fr', schema: SCHEMA, words: { [key]: 'Capitaine' } }] },
    )
    expect(french.problems).toEqual([])
    const { game: g } = french
    expect(made(run(fresh(g), g, ...g.actions![0].effects!), g)[0].name).toMatch(/^Capitaine (Hart|Moss|Reed)$/)
  })

  it('are checked, with every draw from them', () => {
    const bad = (effect: unknown): EffectRef => effect as EffectRef
    const { problems } = loadGame(
      [
        {
          ...town,
          pools: { ...town.pools, empty: [{ value: 'a', weight: 0 }], faces: ['Ruth'] },
          actions: [
            { id: 'pool', effects: [{ create: 'visitor', with: { name: { pool: 'nope' } } }] },
            { id: 'text', effects: [{ create: 'visitor', with: { stats: { mood: { pool: 'first' } } } }] },
            { id: 'range', effects: [{ create: 'visitor', with: { kv: { laps: { random: [5, 1] } } } }] },
            { id: 'amount', effects: [{ create: 'visitor', with: { kv: { laps: { random: [1, 'fame'] } } } }] },
            { id: 'tag', effects: [{ create: 'visitor', with: { image: { pool: 'faces', tags: ['night'] } } }] },
            { id: 'form', effects: [bad({ create: 'visitor', with: { name: { between: [1, 2] } } })] },
            { id: 'both', effects: [{ create: 'visitor', by: 2, with: { id: 'ana' } }] },
            { id: 'none', effects: [{ create: 'visitor', by: 0 }] },
          ],
        },
      ],
      { id: 'g', title: 'g' },
    )
    expect(problems.map((problem) => `${problem.where}: ${problem.what}`).sort()).toEqual(
      [
        'action pool: name: unknown pool "nope"',
        'action text: stat mood: pool "first" holds "Ana", and a stat draws only numbers',
        'action range: kv laps: random [5, 1] runs backwards',
        'action amount: kv laps: unknown stat "fame"',
        'action tag: image: no file in pool "faces" is tagged "night"',
        'action form: name: takes a fixed value or { pool } or { join }, not {"between":[1,2]}',
        'action both: by makes several, but the id "ana" names one: leave one of them out',
        'action none: by must be a whole number, 1 or more',
        'pool empty: has nothing to pick: no values, or every weight is 0',
        'pool faces: shares its id with a pool of files in media.pools: rename one',
      ].sort(),
    )
  })

  it('say so when a name draws from a pool of files', () => {
    const { problems } = loadGame([{ ...town, actions: [{ id: 'a', effects: [{ create: 'visitor', with: { name: { pool: 'faces' } } }] }] }], {
      id: 'g',
      title: 'g',
    })
    expect(problems.map((problem) => problem.what)).toEqual(['name: "faces" is a pool of files in media.pools, which only an image draws from'])
  })
})
