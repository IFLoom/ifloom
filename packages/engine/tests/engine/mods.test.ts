import { describe, expect, it } from 'vitest'
import { memoryDriver } from '../../src/drivers.ts'
import { SCHEMA, loadGame } from '../../src/loader.ts'
import { mods, readMod } from '../../src/mods.ts'
import type { Pack } from '../../src/loader.ts'
import type { Plugin } from '../../src/plugin.ts'
import { saves } from '../../src/save.ts'
import { startingState } from '../../src/intake.ts'
import { withCafe } from '../fixtures/cafe.ts'
import { unwrap } from '../fixtures/result.ts'

const mod = (extra: object = {}) =>
  JSON.stringify({
    ifloomMod: 1,
    id: 'night-market',
    name: 'Night market',
    game: 'fixture',
    pack: { id: 'anything', schema: SCHEMA, prose: { 'cafe.counter': 'Lanterns over the counter tonight.' } },
    ...extra,
  })

describe('mods', () => {
  it('read a mod file for this game, naming its pack after the mod', () => {
    const read = readMod(mod(), 'fixture')
    expect(read.ok && read.value.pack.id).toBe('mod:night-market')
    expect(readMod('not json', 'fixture')).toEqual({ ok: false, reason: 'That is not a mod file.' })
    expect(readMod(mod({ game: undefined }), 'fixture')).toEqual({ ok: false, reason: 'That is not a mod file.' })
    expect(readMod(mod({ pack: { id: 'x' } }), 'fixture')).toEqual({ ok: false, reason: 'That is not a mod file.' })
    expect(readMod(mod({ game: 'other' }), 'fixture')).toEqual({ ok: false, reason: 'That mod is for another game (other).' })
    expect(readMod(mod({ pack: { id: 'x', schema: 99 } }), 'fixture')).toEqual({
      ok: false,
      reason: 'That mod was written for a version this game cannot read (schema 99).',
    })
  })

  it('are kept by a driver, on or off, and give the packs of the ones that are on', async () => {
    const store = mods('fixture', memoryDriver())
    expect(unwrap(await store.add(mod()))).toMatchObject({ id: 'night-market', enabled: true })
    expect(unwrap(await store.packs()).map((pack) => pack.id)).toEqual(['mod:night-market'])
    await store.setEnabled('night-market', false)
    expect(unwrap(await store.packs())).toEqual([])
    await store.remove('night-market')
    expect(unwrap(await store.list())).toEqual([])
  })

  it('answer a driver that fails with a reason and its error, never a rejection', async () => {
    const gone = (): Promise<never> => Promise.reject(new Error('no storage here'))
    const store = mods('fixture', { ...memoryDriver(), get: gone, set: gone, remove: gone, keys: gone })
    const failed = (reason: string) => ({ ok: false, reason, cause: new Error('no storage here') })
    expect(await store.list()).toEqual(failed('The mods could not be read.'))
    expect(await store.packs()).toEqual(failed('The mods could not be read.'))
    expect(await store.add(mod())).toEqual(failed('The mod could not be added.'))
    expect(await store.remove('night-market')).toEqual(failed('The mod could not be removed.'))
    expect(await store.setEnabled('night-market', false)).toEqual(failed('The mod could not be changed.'))
  })

  it('leave out a mod stored unreadably', async () => {
    const driver = memoryDriver()
    const store = mods('fixture', driver)
    await store.add(mod())
    await driver.set('fixture.mod.torn', '{ half a mod')
    expect(unwrap(await store.list()).map((entry) => entry.id)).toEqual(['night-market'])
  })

  it('leave out one stored as something else, so the rest can still be turned off', async () => {
    const driver = memoryDriver()
    const store = mods('fixture', driver)
    await store.add(mod())
    for (const [id, text] of Object.entries({ none: 'null', number: '5', bare: '{}' })) await driver.set(`fixture.mod.${id}`, text)
    expect(unwrap(await store.list()).map((entry) => entry.id)).toEqual(['night-market'])
  })

  const garden = (extra: object) => mod({ id: 'garden', name: 'Garden', pack: { id: 'garden', schema: SCHEMA, ...extra } })
  const bench: Plugin = {
    id: 'bench',
    version: 1,
    shapes: {
      data: { seats: { type: 'Seat' } },
      traits: { 'bench/wood': { has: { oiled: 'boolean', rings: 'number' } } },
      types: { Seat: { has: { id: 'string', when: { type: 'Condition' } } } },
    },
  }

  it('with a mistake are refused as they’re added, saying where', async () => {
    const store = mods('fixture', memoryDriver())
    const refused = async (extra: object, plugins?: Plugin[]) => {
      const added = await store.add(garden(extra), plugins)
      return added.ok ? 'added' : added.reason
    }
    const because = (where: string) => `That mod has a mistake in it, so it cannot be used: ${where}.`
    expect(await refused({ scenes: [{ id: 'garden', title: 'The garden', choices: [] }] })).toBe(because('scenes[garden].body needs a list'))
    expect(await refused({ triggers: [{ id: 'dew', when: { kv: 'dawn' } }] })).toBe(because('triggers[dew].effects needs a list'))
    expect(await refused({ triggers: [{ id: 'dew', when: { kv: 'dawn' }, effects: [{ stat: 'coins', by: null }] }] })).toBe(
      because('triggers[dew].effects[0].by needs a valid Amount'),
    )
    // A plugin's own parts, once it's told of the plugin. Its shapes can name the engine's.
    const seat = { data: { bench: { seats: [{ id: 'oak', when: { all: 5 } }] } } }
    expect(await refused(seat, [bench])).toBe(because('data.bench.seats[oak].when.all needs a list'))
    expect(await refused({ kinds: [{ id: 'log', label: 'Log', traits: { 'bench/wood': { oiled: 'yes' } } }] }, [bench])).toBe(
      because('kinds[log].traits.bench/wood.oiled needs a boolean'),
    )
    expect(unwrap(await store.list())).toEqual([])
    expect(await refused(seat)).toBe('added')
  })

  it('stored with a mistake are left out whole as the game loads, with a problem that says where', () => {
    const { game: base } = withCafe()
    const { scenes, storylines, actions, stats, packs: _p, ...rest } = base
    const broken = { id: 'mod:garden', schema: SCHEMA, prose: { hello: 'Hello.' }, scenes: [{ id: 'garden', title: 'The garden' }] } as unknown as Pack
    const good: Pack = { id: 'mod:sign', schema: SCHEMA, prose: { sign: 'Open.' } }
    const { game, problems } = loadGame([{ scenes, storylines, actions, stats }], rest, { packs: [broken, good] })
    expect(problems.filter((problem) => problem.pack === 'mod:garden')).toEqual([
      { pack: 'mod:garden', where: 'pack', what: 'left out, because scenes[garden].body needs a list' },
    ])
    expect(game.packs).toEqual(['mod:sign'])
    expect(game.prose?.line('hello')).toBeUndefined()
    expect(game.prose?.line('sign')).toBe('Open.')
  })

  it('can leave out what a trait’s kind gives, and not what nothing gives', () => {
    const wood = (traits: object): Pack => ({
      id: 'mod:wood',
      schema: SCHEMA,
      entities: [{ id: 'oak', of: 'log', name: 'Oak', traits: { 'bench/wood': traits } }],
    })
    const load = (pack: Pack) =>
      loadGame(
        [{ kinds: [{ id: 'log', label: 'Log', traits: { 'bench/wood': { oiled: false } } }] }],
        { id: 'fixture', title: 'Fixture', plugins: [bench] },
        { packs: [pack] },
      )
        .problems.filter((problem) => problem.where === 'pack')
        .map((problem) => problem.what)
    expect(load(wood({ rings: 40 }))).toEqual([])
    expect(load(wood({}))).toEqual(['left out, because traits.bench/wood.log:oak.rings needs a number'])
  })

  it("load over the game's content as packs, and saves record them, not the content", async () => {
    const store = mods('fixture', memoryDriver())
    await store.add(mod())
    const { game: base } = withCafe()
    const { scenes, storylines, actions, stats, packs: _p, ...rest } = base
    const own = { scenes, storylines, actions, stats, prose: { 'cafe.counter': 'Rosa wipes the counter.' } }
    const { game, problems } = loadGame([own], rest, { packs: unwrap(await store.packs()) })
    expect(problems.filter((problem) => problem.pack === 'mod:night-market')).toEqual([])
    expect(game.prose?.line('cafe.counter')).toBe('Lanterns over the counter tonight.')
    const meta = unwrap(await saves(game, memoryDriver()).write('1', startingState(game)))
    expect(meta.packs).toEqual(['mod:night-market'])
  })
})
