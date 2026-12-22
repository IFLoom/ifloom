import { describe, expect, it } from 'vitest'
import { checkGame } from '../../src/check.ts'
import { memoryDriver, type SaveDriver } from '../../src/drivers.ts'
import { startingState } from '../../src/intake.ts'
import { loadGame, type Content } from '../../src/loader.ts'
import { apply } from '../../src/reduce.ts'
import { createRunner, replay, type RunnerOptions } from '../../src/runner.ts'
import { saves } from '../../src/save.ts'
import { unwrap } from '../fixtures/result.ts'

const content: Content = {
  name: 'climb',
  introScene: 'camp',
  stats: [{ id: 'rope', label: 'Rope', start: 5 }],
  kv: { chapter: 1 },
  checkpoints: [
    { id: 'camp', when: { scene: ['camp'] } },
    { id: 'chapter', name: 'Chapter {{chapter}}', when: { scene: ['ledge'] } },
  ],
  saveable: [{ when: { kv: 'storm' }, reason: 'Not in this wind.' }],
  scenes: [
    {
      id: 'camp',
      body: [{ text: 'Camp.' }],
      choices: [
        { id: 'climb', label: 'Climb', effects: [{ kv: 'chapter', by: 1 }, { scene: 'ledge' }] },
        { id: 'storm', label: 'Climb in the storm', effects: [{ kv: 'storm', to: true }, { scene: 'ledge' }] },
        { id: 'again', label: 'Try again', command: { type: 'load', id: 'chapter' }, effects: [] },
      ],
    },
    {
      id: 'ledge',
      body: [{ text: 'A ledge.' }],
      choices: [
        { id: 'haul', label: 'Haul', effects: [{ stat: 'rope', by: -1 }] },
        { id: 'fall', label: 'Fall', effects: [{ scene: 'fallen' }] },
      ],
    },
    {
      id: 'fallen',
      body: [{ text: 'You fell.' }],
      choices: [{ id: 'retry', label: 'Try again', command: { type: 'load', id: 'chapter' }, effects: [{ stat: 'rope', by: -99 }] }],
    },
  ],
}
const { game, problems } = loadGame([content], { id: 'climb', title: 'Climb' })

function runner(options: RunnerOptions = {}, driver: SaveDriver = memoryDriver()) {
  return createRunner(game, startingState(game, { seed: 1 }), { saves: saves(game, driver), ...options })
}
const choose = (id: string) => ({ type: 'choose', id }) as const

describe('checkpoints', () => {
  it('save as their moment starts to hold, once, under their name', async () => {
    expect(problems).toEqual([])
    const play = runner()
    play.apply(choose('climb'))
    play.apply(choose('haul'))
    await play.settled()
    expect(play.snapshot().saves).toMatchObject([{ slot: 'chapter', name: 'Chapter 2' }])
    // Hauling left the moment holding, so the save is still the one from its start.
    const saved = unwrap(await play.saves!.read('chapter'))
    expect(saved?.state.stats.rope).toBe(5)
  })

  it('go back from content with the load command, whose choice does nothing else', async () => {
    const play = runner({ history: true })
    for (const id of ['climb', 'haul', 'haul', 'fall']) play.apply(choose(id))
    expect(play.apply(choose('retry')).ok).toBe(true)
    await play.settled()
    expect(play.state).toMatchObject({ sceneId: 'ledge', stats: { rope: 5 }, kv: { chapter: 2 } })
    expect(play.snapshot().canUndo).toBe(false)
  })

  it('work straight after the command that reached them', async () => {
    const play = runner()
    play.apply(choose('climb'))
    expect(play.apply({ type: 'load', id: 'chapter' }).ok).toBe(true)
  })

  it('refuse a load with nothing saved, and do nothing in a runner with no saves', async () => {
    const play = runner()
    await play.settled()
    expect(play.apply(choose('again'))).toEqual({ ok: false, reason: 'Nothing is saved there.' })
    expect(play.state.chosen).toEqual({})
    const bare = createRunner(game, startingState(game))
    bare.apply(choose('climb'))
    expect(bare.apply({ type: 'load', id: 'chapter' })).toEqual({ ok: false, reason: 'This game keeps no saves.' })
  })

  it('are skipped while saving is refused, and leave the state and a replay as they were', async () => {
    const play = runner()
    play.apply(choose('storm'))
    await play.settled()
    expect(play.snapshot().saves).toEqual([])
    const kept = runner()
    const bare = createRunner(game, startingState(game, { seed: 1 }))
    for (const one of [kept, bare]) for (const id of ['climb', 'haul']) one.apply(choose(id))
    expect(kept.state).toEqual(bare.state)
    expect(unwrap(replay(game, kept.log()))).toEqual(kept.state)
  })

  it('count a new game as reaching what holds from its first scene', async () => {
    const play = runner()
    await play.newGame()
    await play.settled()
    expect(play.snapshot().saves).toMatchObject([{ slot: 'camp' }])
  })

  it('are reported by apply on its own, with the state unchanged', () => {
    const state = startingState(game)
    expect(apply(state, game, choose('again'))).toEqual({ ok: true, state, load: 'chapter' })
  })

  it('are checked', () => {
    const bad = {
      ...game,
      checkpoints: [{ id: 'auto', when: { scene: ['nowhere'] } }, { id: 'twice', when: { kv: 'chapter' } }, { id: 'twice' } as never],
      actions: [{ id: 'back', label: 'Back', command: { type: 'load' as const, id: 'gone' } }],
    }
    expect(checkGame(bad).problems.map((problem) => problem.what)).toEqual(
      expect.arrayContaining([
        "'auto' is the autosave's slot, which would write over this one; give the checkpoint another id",
        'a checkpoint needs a when, the moment to save at',
        'unknown checkpoint "gone"',
        'choice retry: unknown checkpoint "chapter"',
      ]),
    )
  })
})

describe('the command log in a save', () => {
  it('goes on after a load with keepLog, and starts again without it', async () => {
    const driver = memoryDriver()
    const first = runner({ keepLog: true }, driver)
    first.apply(choose('climb'))
    await first.save('1')
    const second = runner({ keepLog: true, history: true }, driver)
    await second.load('1')
    expect(second.log().commands).toEqual([choose('climb')])
    second.apply(choose('haul'))
    expect(second.log().commands).toHaveLength(2)
    expect(unwrap(replay(game, second.log()))).toEqual(second.state)
    second.undo()
    expect(second.log().commands).toHaveLength(1)
    const third = runner({}, driver)
    await third.load('1')
    expect(third.log().commands).toEqual([])
    // A runner that keeps no log writes none.
    await third.save('2')
    expect(unwrap(await third.saves!.read('2'))?.log).toBeUndefined()
  })

  it('starts again when the log was written for a newer engine', async () => {
    const play = runner({ keepLog: true })
    const loaded = unwrap(saves(game, memoryDriver()).importText(play.exportPlay()))
    play.apply(choose('climb'))
    play.restore({ ...loaded, log: { ...loaded.log!, schema: 9999, commands: [choose('climb')] } })
    expect(play.log().commands).toEqual([])
  })

  it('is exported with the play, as a save the game can read back', () => {
    const play = createRunner(game, startingState(game, { seed: 1 }), { now: () => 1000 })
    play.apply(choose('climb'))
    const loaded = unwrap(saves(game, memoryDriver()).importText(play.exportPlay()))
    expect(loaded.state).toEqual(play.state)
    expect(loaded.log?.commands).toEqual([choose('climb')])
  })
})
