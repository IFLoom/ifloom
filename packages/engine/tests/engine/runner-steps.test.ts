import { describe, expect, it } from 'vitest'
import { memoryDriver } from '../../src/drivers.ts'
import type { Game } from '../../src/game.ts'
import { definePlugin } from '../../src/plugin.ts'
import { createRunner, type RunnerOptions } from '../../src/runner.ts'
import { saves } from '../../src/save.ts'
import type { GameState } from '../../src/types.ts'
import { begin, fixture } from '../fixtures/town.ts'

const step = { type: 'action', id: 'step' } as const

/** Content whose plugin has a view, and a condition, that throw while they're told to. */
function faulty() {
  const broken = { view: (_state: GameState) => false, condition: (_state: GameState) => false }
  const garden = definePlugin({
    id: 'garden',
    version: 1,
    view: (state) => {
      if (broken.view(state)) throw new Error('a bug in the garden view')
      return {}
    },
    conditions: {
      grown: (state) => {
        if (broken.condition(state)) throw new Error('a bug in a condition')
        return false
      },
    },
  })
  const game: Game = { ...fixture(), plugins: [garden], actions: [{ id: 'step', effects: [{ kv: 'steps', by: 1 }] }] }
  return { game, broken }
}

/** A runner two steps in with one undone, and a check that nothing about it has moved. */
function settledRunner(game: Game, options: RunnerOptions = {}) {
  const runner = createRunner(game, begin(game), { history: true, backlog: true, ...options })
  runner.apply(step)
  runner.apply(step)
  runner.undo()
  const [snapshot, log] = [runner.snapshot(), runner.log()]
  let heard = 0
  runner.subscribe(() => (heard += 1))
  return {
    runner,
    expectUnmoved() {
      expect(runner.snapshot()).toBe(snapshot)
      expect(runner.log()).toBe(log)
      expect(heard).toBe(0)
    },
  }
}

describe('a step of the runner that throws', () => {
  it('changes nothing when a view does, for a command, an undo, a redo, a restore or a new game', async () => {
    const { game, broken } = faulty()
    const { runner, expectUnmoved } = settledRunner(game)
    const meta = { slot: 'x', name: 'x', savedAt: 0, turn: 0, played: 9 }
    broken.view = () => true
    for (const attempt of [
      () => runner.apply(step),
      () => runner.undo(),
      () => runner.redo(),
      () => runner.restore({ state: begin(game), meta } as unknown as Parameters<typeof runner.restore>[0]),
    ]) {
      expect(attempt).toThrow('a bug in the garden view')
      expectUnmoved()
    }
    await expect(runner.newGame()).rejects.toThrow('a bug in the garden view')
    expectUnmoved()
    // Nothing was lost: play goes on from there.
    broken.view = () => false
    expect(runner.redo()).toBe(true)
    expect(runner.state.kv.steps).toBe(2)
  })

  it('changes nothing when a condition asked after the command does: finished, a checkpoint or stopWhen', () => {
    const grown = { 'garden/grown': true } as const
    for (const [more, options] of [
      [{ finished: grown }, { profile: { get: async () => undefined, set: async () => {}, update: async () => undefined, subscribe: () => () => {} } }],
      [{ checkpoints: [{ id: 'grown', when: grown }] }, { saves: undefined }],
      [{}, { history: { stopWhen: grown } }],
    ] as [Partial<Game>, RunnerOptions][]) {
      const { game, broken } = faulty()
      const made = { ...game, ...more }
      const { runner, expectUnmoved } = settledRunner(made, 'saves' in options ? { saves: saves(made, memoryDriver()) } : options)
      broken.condition = () => true
      expect(() => runner.apply(step)).toThrow('a bug in a condition')
      expectUnmoved()
    }
  })

  it('answers a load of a save it can’t show with the reason, and plays on', async () => {
    const { game, broken } = faulty()
    const errors: unknown[] = []
    const { runner } = settledRunner(game, { saves: saves(game, memoryDriver()), onSaveError: (error) => errors.push(error) })
    await runner.save('1')
    runner.apply(step)
    broken.view = (state) => state.kv.steps === 1
    const loaded = await runner.load('1')
    expect(loaded).toMatchObject({ ok: false, reason: 'The game could not be loaded.' })
    expect(errors).toEqual([loaded.cause])
    expect(runner.state.kv.steps).toBe(2)
  })
})

/** Run `play` and return the errors nobody caught while it ran, which would otherwise fail the test run. */
async function uncaughtIn(play: () => void): Promise<string[]> {
  type Listener = (error: unknown) => void
  const { process, setTimeout } = globalThis as unknown as {
    setTimeout: (run: () => void, ms: number) => void
    process: Record<'on' | 'off', (event: string, listener: Listener) => void> & { listeners: (event: string) => Listener[] }
  }
  const errors: string[] = []
  const hear: Listener = (error) => errors.push((error as Error).message)
  const others = process.listeners('unhandledRejection')
  for (const other of others) process.off('unhandledRejection', other)
  process.on('unhandledRejection', hear)
  try {
    play()
    await new Promise((done) => setTimeout(() => done(undefined), 5))
  } finally {
    process.off('unhandledRejection', hear)
    for (const other of others) process.on('unhandledRejection', other)
  }
  return errors
}

describe('the runner’s listeners', () => {
  it('each get every snapshot in order, when one of them sends a command', () => {
    const { game } = faulty()
    const runner = createRunner(game, begin(game))
    const heard: Record<string, unknown[]> = { first: [], last: [] }
    runner.subscribe(({ state }) => {
      heard.first.push(state.kv.steps)
      if (state.kv.steps === 1) expect(runner.apply(step).ok).toBe(true)
    })
    runner.subscribe(({ state }) => heard.last.push(state.kv.steps))
    runner.apply(step)
    expect(heard).toEqual({ first: [1, 2], last: [1, 2] })
  })

  it('don’t stop each other, or the command, when one throws: the error is an uncaught one', async () => {
    const { game } = faulty()
    const runner = createRunner(game, begin(game))
    let heard = 0
    runner.subscribe(() => {
      throw new Error('a bug in one listener')
    })
    runner.subscribe(() => (heard += 1))
    const errors = await uncaughtIn(() => {
      expect(runner.apply(step).ok).toBe(true)
      runner.apply(step)
    })
    expect(heard).toBe(2)
    expect(errors).toEqual(['a bug in one listener', 'a bug in one listener'])
  })

  it('can’t hang the page by answering every snapshot with a command', async () => {
    const { game } = faulty()
    const runner = createRunner(game, begin(game))
    const stop = runner.subscribe(() => runner.apply(step))
    const errors = await uncaughtIn(() => runner.apply(step))
    expect(errors).toEqual([expect.stringContaining('1000 times in a row')])
    stop()
    // The runner still tells its listeners after it.
    let heard: unknown
    runner.subscribe(({ state }) => (heard = state.kv.steps))
    runner.apply(step)
    expect(heard).toBe(runner.state.kv.steps)
  })
})
