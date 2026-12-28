import { describe, expect, it } from 'vitest'
import { apply } from '../../src/reduce.ts'
import { whyNot } from '../../src/availability.ts'
import { view } from '../../src/view.ts'
import { checkGame, uiInContent } from '../../src/check.ts'
import { loadState, startingState } from '../../src/intake.ts'
import { proseStore } from '../../src/prose.ts'
import { createRunner, replay } from '../../src/runner.ts'
import { saves } from '../../src/save.ts'
import { translatableFields } from '../../src/words.ts'
import { memoryDriver } from '../../src/drivers.ts'
import type { Game, MinigameDef } from '../../src/index.ts'
import type { Command, GameState } from '../../src/types.ts'
import { begin, fixture } from '../fixtures/town.ts'
import { unwrap } from '../fixtures/result.ts'

/**
 * Three rounds: each draws an arrow (1 up, 2 down) and gives 1.5 seconds to
 * press it. Two right wins coins and a scene; fewer ends the turn.
 */
const arrows: MinigameDef = {
  id: 'arrows',
  title: 'Quick feet',
  start: 'round',
  kv: { arrow: 0, round: 0, score: 0 },
  keys: { up: ['ArrowUp', 'w'], down: ['ArrowDown', 's'] },
  states: {
    round: {
      always: [
        { when: { kv: 'round', of: 'minigame', gte: 3 }, go: 'tally' },
        {
          go: 'show',
          effects: [
            { kv: 'round', of: 'minigame', by: 1 },
            { kv: 'arrow', of: 'minigame', random: [1, 2] },
          ],
        },
      ],
    },
    show: {
      label: 'Quick!',
      after: { ms: 1500, go: 'round' },
      on: [
        { input: 'up', when: { kv: 'arrow', of: 'minigame', lte: 1 }, go: 'round', effects: [{ kv: 'score', of: 'minigame', by: 1 }] },
        { input: 'down', when: { kv: 'arrow', of: 'minigame', gte: 2 }, go: 'round', effects: [{ kv: 'score', of: 'minigame', by: 1 }] },
        { input: 'up', go: 'round' },
        { input: 'down', go: 'round' },
      ],
    },
    tally: { always: [{ when: { kv: 'score', of: 'minigame', gte: 2 }, go: 'won' }, { go: 'lost' }] },
    won: {
      final: {
        copy: { score: 'bestScore' },
        effects: [{ stat: 'coins', by: 5 }, { scene: 'rosa.hello' }],
      },
    },
    lost: { final: { effects: [{ turn: true }] } },
  },
}

/** A coin in the air: lands after a tenth of a second, tails three times as often. */
const toss: MinigameDef = {
  id: 'toss',
  start: 'air',
  states: {
    air: { after: { ms: 100, to: ['heads', { state: 'tails', weight: 3 }] } },
    heads: { final: { effects: [{ kv: 'side', to: 'heads' }] } },
    tails: { final: { effects: [{ kv: 'side', to: 'tails' }] } },
  },
}

function withMinigames(extra: Partial<Game> = {}): Game {
  const base = fixture()
  const game: Game = {
    ...base,
    minigames: [arrows, toss],
    actions: [...(base.actions ?? []), { id: 'play', effects: [{ minigame: 'arrows' }] }, { id: 'flip', effects: [{ minigame: 'toss' }] }],
    scenes: [...base.scenes, { id: 'yard', body: [{ prose: 'yard' }], minigame: 'toss', choices: [{ id: 'go', label: 'Go', effects: [{ scene: null }] }] }],
    ...extra,
  }
  game.prose = proseStore(game, { yard: 'A coin on the step.' })
  return game
}

function run(state: GameState, game: Game, ...commands: Command[]): GameState {
  for (const command of commands) {
    const out = apply(state, game, command)
    expect(out.reason, JSON.stringify(command)).toBeUndefined()
    state = out.state
  }
  return state
}

/** The input that matches the arrow on screen, or the one that doesn't. */
const right = (state: GameState): Command => ({ type: 'minigame', input: state.minigame!.kv.arrow === 1 ? 'up' : 'down' })
const wrong = (state: GameState): Command => ({ type: 'minigame', input: state.minigame!.kv.arrow === 1 ? 'down' : 'up' })

describe('minigames', () => {
  it('start from an effect, and show over the room with its own inputs, timer and keys', () => {
    const game = withMinigames()
    const state = run(begin(game), game, { type: 'action', id: 'play' })
    expect(state.minigame).toMatchObject({ id: 'arrows', state: 'show', elapsed: 0, kv: { round: 1, score: 0 } })
    expect(state.kv['minigame:arrows']).toBe(1)
    const shown = view(state, game)
    expect(shown.minigame).toEqual({
      id: 'arrows',
      title: 'Quick feet',
      state: 'show',
      label: 'Quick!',
      timeLeft: 1500,
      timeTotal: 1500,
      // Both arrows are live: one scores, the other doesn't.
      inputs: (state.minigame!.kv.arrow === 1 ? ['up', 'down'] : ['down', 'up']).map((input) => ({
        id: input,
        label: input === 'up' ? 'Up' : 'Down',
        command: { type: 'minigame', input },
      })),
      kv: state.minigame!.kv,
      keys: { up: ['ArrowUp', 'w'], down: ['ArrowDown', 's'] },
    })
    expect(shown.scene).toMatchObject({ title: 'Quick feet', body: 'Quick!', choices: [] })
    expect(shown.actions).toEqual([])
    expect(view(begin(game), game).minigame).toBeNull()
  })

  it('word each input from the game’s minigame.<input> strings, else its name with a capital', () => {
    const game = { ...withMinigames(), strings: { 'minigame.up': 'Jump' } }
    const state = run(begin(game), game, { type: 'action', id: 'play' })
    const labels = Object.fromEntries(view(state, game).minigame!.inputs.map((input) => [input.id, input.label]))
    expect(labels).toEqual({ up: 'Jump', down: 'Down' })
  })

  it('word an input from its on entry’s label in this state, tokens filled, over the strings', () => {
    const quiz: MinigameDef = {
      id: 'quiz',
      start: 'q1',
      states: {
        q1: {
          label: 'Which street is the café on?',
          on: [
            { input: 'a', when: { kv: 'never' }, label: 'Not shown', go: 'done' },
            { input: 'a', label: 'High Street, {{who}}', go: 'done' },
            { input: 'b', label: 'Mill Lane', go: 'done' },
            { input: 'c', go: 'done' },
          ],
        },
        done: { final: {} },
      },
    }
    const base = fixture()
    const game: Game = {
      ...base,
      minigames: [quiz],
      actions: [...(base.actions ?? []), { id: 'quiz', effects: [{ minigame: 'quiz' }] }],
      strings: { 'minigame.a': 'A', 'minigame.c': 'Something else' },
    }
    const words = translatableFields(game).filter((field) => field.key.startsWith('minigame.quiz.'))
    expect(words.map((field) => field.text)).toContain('Mill Lane')
    expect(checkGame(game).problems).toEqual([])
    const state = run({ ...begin(game), kv: { ...begin(game).kv, who: 'Sam' } }, game, { type: 'action', id: 'quiz' })
    expect(view(state, game).minigame!.inputs.map((input) => input.label)).toEqual(['High Street, Sam', 'Mill Lane', 'Something else'])
  })

  it('refuse everything else while one runs, but not a notice dismissed', () => {
    const game = withMinigames()
    const state = run(begin(game), game, { type: 'action', id: 'play' })
    expect(whyNot(state, game, { type: 'action', id: 'wait' })).toBe('Finish this first.')
    expect(whyNot(state, game, { type: 'scene', id: 'rosa.hello' })).toBe('Finish this first.')
    expect(whyNot(state, game, { type: 'dismiss' })).toBeUndefined()
    // In a scene too: its choices are refused, and hidden.
    const inScene = run(begin(game), game, { type: 'scene', id: 'yard' })
    expect(inScene.minigame?.id).toBe('toss')
    expect(view(inScene, game).scene.choices).toEqual([])
    expect(whyNot(inScene, game, { type: 'choose', id: 'go' })).toBe('Finish this first.')
  })

  it('take the first live input, and refuse one that does nothing now', () => {
    const game = withMinigames()
    let state = run(begin(game), game, { type: 'action', id: 'play' })
    expect(whyNot(state, game, { type: 'minigame', input: 'left' })).toBe('That does nothing now.')
    expect(whyNot(begin(game), game, { type: 'minigame', input: 'up' })).toBe('Nothing is being played.')
    state = run(state, game, right(state))
    expect(state.minigame).toMatchObject({ state: 'show', kv: { round: 2, score: 1 } })
    state = run(state, game, wrong(state))
    expect(state.minigame).toMatchObject({ state: 'show', kv: { round: 3, score: 1 } })
  })

  it('run timers down with ticks, carrying what is left into the next state', () => {
    const game = withMinigames()
    let state = run(begin(game), game, { type: 'action', id: 'play' })
    state = run(state, game, { type: 'tick', ms: 1000 })
    expect(state.minigame).toMatchObject({ state: 'show', elapsed: 1000, kv: { round: 1 } })
    expect(view(state, game).minigame?.timeLeft).toBe(500)
    state = run(state, game, { type: 'tick', ms: 600 })
    expect(state.minigame).toMatchObject({ state: 'show', elapsed: 100, kv: { round: 2 } })
    // One long tick runs every timer left in turn: rounds 2 and 3 time out, and the game is lost.
    const turn = state.turn
    state = run(state, game, { type: 'tick', ms: 60_000 })
    expect(state.minigame).toBeNull()
    expect(state.turn).toBe(turn + 1)
    expect(view(state, game).minigame).toBeNull()
  })

  it('refuse a tick with nothing counting down', () => {
    const game = withMinigames()
    expect(whyNot(begin(game), game, { type: 'tick', ms: 100 })).toBe('Nothing is counting down.')
    const playing = run(begin(game), game, { type: 'action', id: 'play' })
    expect(whyNot(playing, game, { type: 'tick', ms: 0 })).toBe('A tick is a number of milliseconds above 0.')
    const untimed: Game = withMinigames({
      minigames: [{ id: 'arrows', start: 'a', states: { a: { on: [{ input: 'go', go: 'b' }] }, b: { final: {} } } }],
    })
    const waiting = run(begin(untimed), untimed, { type: 'action', id: 'play' })
    expect(waiting.minigame?.state).toBe('a')
    expect(whyNot(waiting, untimed, { type: 'tick', ms: 100 })).toBe('Nothing is counting down.')
  })

  it('end in a final state: variables copied out, then its effects, a scene among them', () => {
    const game = withMinigames()
    let state = run(begin(game), game, { type: 'action', id: 'play' })
    for (let round = 0; round < 3; round += 1) state = run(state, game, right(state))
    expect(state.minigame).toBeNull()
    expect(state.stats.coins).toBe(8)
    expect(state.kv.bestScore).toBe(3)
    expect(state.sceneId).toBe('rosa.hello')
    expect(state.seen['rosa.hello']?.n).toBe(1)
  })

  it('end with a turn effect among the final effects', () => {
    const game = withMinigames()
    let state = run(begin(game), game, { type: 'action', id: 'play' })
    for (let round = 0; round < 3; round += 1) state = run(state, game, wrong(state))
    expect(state.minigame).toBeNull()
    expect(state.turn).toBe(3)
    expect(state.kv.bestScore).toBeUndefined()
  })

  it('draw random variables and states from the seed, the same every time', () => {
    const game = withMinigames()
    const arrowsOf = (seed: number) => {
      let state = run(startingState(game, { seed }), game, { type: 'leave' }, { type: 'action', id: 'play' })
      const seen: number[] = []
      while (state.minigame) {
        seen.push(state.minigame.kv.arrow)
        state = run(state, game, right(state))
      }
      return seen.join('')
    }
    expect(arrowsOf(7)).toBe(arrowsOf(7))
    const drawn = new Set(Array.from({ length: 12 }, (_, seed) => arrowsOf(seed)))
    expect(drawn.size).toBeGreaterThan(1)
    // A second play in the same save draws afresh.
    const sides = Array.from(
      { length: 200 },
      (_, seed) => run(startingState(game, { seed }), game, { type: 'leave' }, { type: 'action', id: 'flip' }, { type: 'tick', ms: 100 }).kv.side,
    )
    expect(new Set(sides)).toEqual(new Set(['heads', 'tails']))
    expect(sides.filter((side) => side === 'tails').length).toBeGreaterThan(sides.filter((side) => side === 'heads').length)
  })

  it('start when a scene with one is entered, or when a new game opens on one', () => {
    const game = withMinigames()
    const state = run(begin(game), game, { type: 'scene', id: 'yard' })
    expect(state.minigame).toMatchObject({ id: 'toss', state: 'air' })
    const landed = run(state, game, { type: 'tick', ms: 250 })
    expect(landed.minigame).toBeNull()
    expect(landed.sceneId).toBe('yard')
    expect(view(landed, game).scene.choices.map((choice) => choice.id)).toEqual(['go'])
    const opening = withMinigames({ introScene: 'yard' })
    expect(startingState(opening).minigame?.id).toBe('toss')
  })

  it('load an old save with no minigame field as none running', () => {
    const game = withMinigames()
    const { minigame: _minigame, ...old } = begin(game)
    const loaded = loadState(JSON.parse(JSON.stringify(old)), game)
    expect(loaded.ok && loaded.value.minigame).toBeNull()
  })
})

describe('the runner, with a minigame', () => {
  it('logs ticks and plays them back exactly', () => {
    const game = withMinigames()
    const runner = createRunner(game, begin(game))
    runner.apply({ type: 'action', id: 'play' })
    runner.apply({ type: 'tick', ms: 700 })
    runner.apply(right(runner.state))
    runner.apply({ type: 'tick', ms: 1600 })
    runner.apply(wrong(runner.state))
    expect(runner.log().commands.filter((command) => command.type === 'tick')).toHaveLength(2)
    expect(unwrap(replay(game, runner.log()))).toEqual(runner.state)
  })

  it('undoes past ticks to before the last command that was not one', () => {
    const game = withMinigames()
    const runner = createRunner(game, begin(game), { history: true })
    const before = runner.state
    runner.apply({ type: 'action', id: 'play' })
    runner.apply({ type: 'tick', ms: 300 })
    runner.apply(right(runner.state))
    runner.apply({ type: 'tick', ms: 200 })
    runner.apply({ type: 'tick', ms: 200 })
    expect(runner.undo()).toBe(true)
    // Back to before the input: the tick before it stays.
    expect(runner.state.minigame).toMatchObject({ elapsed: 300, kv: { round: 1 } })
    expect(runner.log().commands.map((command) => command.type)).toEqual(['action', 'tick'])
    expect(runner.undo()).toBe(true)
    expect(runner.snapshot().canUndo).toBe(false)
    expect(runner.state).toBe(before)
    // Redo goes forward to where the first undo started from: the tick before the input with it.
    expect(runner.redo()).toBe(true)
    expect(runner.state.minigame).toMatchObject({ elapsed: 300, kv: { round: 1 } })
  })

  it('adds nothing to the backlog for a tick, or for the minigame over a scene', () => {
    const game = withMinigames()
    const runner = createRunner(game, begin(game), { backlog: true })
    runner.apply({ type: 'scene', id: 'yard' })
    runner.apply({ type: 'tick', ms: 50 })
    runner.apply({ type: 'tick', ms: 50 })
    expect(runner.state.minigame).toBeNull()
    runner.apply({ type: 'choose', id: 'go' })
    expect(runner.snapshot().backlog.map((entry) => [entry.sceneId, entry.chose])).toEqual([['yard', 'Go']])
  })

  it('autosaves on a tick only when it changes what the policy watches', async () => {
    const game = withMinigames()
    const store = saves(game, memoryDriver())
    const writes: string[] = []
    const watched = {
      ...store,
      write: (...args: Parameters<typeof store.write>) => {
        writes.push(args[0])
        return store.write(...args)
      },
    }
    const runner = createRunner(game, begin(game), { saves: watched, autosave: { every: 'command' } })
    runner.apply({ type: 'action', id: 'play' })
    runner.apply({ type: 'tick', ms: 100 })
    runner.apply({ type: 'tick', ms: 100 })
    await runner.settled()
    expect(writes).toHaveLength(1)
    const turns = createRunner(game, begin(game), { saves: watched, autosave: { every: 'turn' } })
    turns.apply({ type: 'action', id: 'play' })
    // Three rounds time out, and the lost game ends the turn: that tick saves.
    turns.apply({ type: 'tick', ms: 10_000 })
    await turns.settled()
    expect(writes).toHaveLength(2)
  })
})

describe('the minigame checks', () => {
  const broken = (def: Partial<MinigameDef>, extra: Partial<Game> = {}) => {
    const game = withMinigames({ minigames: [arrows, toss, { id: 'bad', start: 'a', states: { a: { final: {} } }, ...def }], ...extra })
    return checkGame(game)
      .problems.filter((problem) => problem.where.includes('bad') || problem.what.includes('minigame'))
      .map((problem) => `${problem.where} · ${problem.what}`)
  }

  it('are quiet on a good minigame', () => {
    expect(checkGame(withMinigames()).problems).toEqual([])
  })

  it('report unknown states, and a minigame that can never end', () => {
    expect(broken({ start: 'nowhere' })).toContain('minigame bad · starts in unknown state "nowhere"')
    expect(
      broken({
        states: {
          a: { on: [{ input: 'go', go: 'b' }], after: { ms: 0, to: ['c'] } },
          b: { always: [{ go: 'a' }] },
        },
      }),
    ).toEqual([
      'minigame bad state a · a timer needs ms above 0',
      'minigame bad state a · after: goes to unknown state "c"',
      'minigame bad · no final state can be reached from its start, so it never ends',
    ])
  })

  it('report keys for an input no state uses, and transitions in a final state', () => {
    expect(broken({ keys: { jump: [' '] }, states: { a: { final: {}, on: [{ input: 'go' }] } } })).toEqual([
      'minigame bad state a · a final state ends the minigame, so its after, on and always never run',
      'minigame bad · keys maps input "jump", which no state\'s on uses',
    ])
  })

  it('report variables used but not declared, and unknown minigames in effects and scenes', () => {
    expect(
      broken({
        states: {
          a: { on: [{ input: 'go', when: { kv: 'score', of: 'minigame' }, go: 'b', effects: [{ kv: 'lives', of: 'minigame', by: -1 }] }] },
          b: { final: { copy: { streak: 'best' } } },
        },
      }),
    ).toEqual([
      'minigame bad state a on go · minigame key "lives" is not in any minigame\'s kv',
      'minigame bad · uses key "score", which is not in its kv',
      'minigame bad · copies key "streak", which is not in its kv',
    ])
    const good = withMinigames()
    const game: Game = {
      ...good,
      actions: [...(good.actions ?? []), { id: 'chess', effects: [{ minigame: 'chess' }] }],
      scenes: [...good.scenes, { id: 'board', body: [], minigame: 'draughts', choices: [] }],
    }
    expect(checkGame(game).problems.map((problem) => `${problem.where} · ${problem.what}`)).toEqual([
      'scene board · unknown minigame "draughts"',
      'action chess · unknown minigame "chess"',
    ])
  })
})

describe('a draw of states with a `when`', () => {
  /** A bag of tiles: red until it's drawn, blue until it's drawn, then nothing left. */
  const bag: MinigameDef = {
    id: 'bag',
    start: 'hold',
    kv: { red: 0, blue: 0 },
    states: {
      hold: {
        on: [
          {
            input: 'draw',
            to: [
              { state: 'red', when: { kv: 'red', of: 'minigame', is: 0 } },
              { state: 'blue', when: { kv: 'blue', of: 'minigame', is: 0 } },
            ],
            otherwise: 'empty',
          },
        ],
      },
      red: { always: [{ go: 'hold', effects: [{ kv: 'red', of: 'minigame', by: 1 }] }] },
      blue: { always: [{ go: 'hold', effects: [{ kv: 'blue', of: 'minigame', by: 1 }] }] },
      empty: { final: { effects: [{ kv: 'emptied', to: true }] } },
    },
  }
  const draw: Command = { type: 'minigame', input: 'draw' }

  it('draws only from those that hold, and goes to `otherwise` when none does', () => {
    const game = withMinigames({ minigames: [bag], actions: [{ id: 'play', effects: [{ minigame: 'bag' }] }], scenes: fixture().scenes })
    for (const seed of [1, 2, 3, 4]) {
      const twice = run({ ...begin(game), seed }, game, { type: 'action', id: 'play' }, draw, draw)
      expect(twice.minigame).toMatchObject({ state: 'hold', kv: { red: 1, blue: 1 } })
      const done = run(twice, game, draw)
      expect(done.minigame).toBeNull()
      expect(done.kv.emptied).toBe(true)
    }
    expect(checkGame(game).problems).toEqual([])
  })

  it('stays put with no `otherwise`, which the checker reports when every state has a `when`', () => {
    const hold = bag.states.hold.on![0]
    const stuck: MinigameDef = { ...bag, states: { ...bag.states, hold: { on: [{ ...hold, otherwise: undefined }] } } }
    const game = withMinigames({ minigames: [stuck], actions: [{ id: 'play', effects: [{ minigame: 'bag' }] }], scenes: fixture().scenes })
    expect(run(begin(game), game, { type: 'action', id: 'play' }, draw, draw, draw).minigame?.state).toBe('hold')
    expect(checkGame(game).problems.map((problem) => problem.what)).toContain(
      'on draw: every state in to has a when, so give it an otherwise for when none holds',
    )
  })

  it('reports an `otherwise` that is no state, or has no draw, and what a `when` names', () => {
    const bad: MinigameDef = {
      id: 'bad',
      start: 'a',
      states: {
        a: {
          on: [
            { input: 'x', to: ['b', { state: 'b', when: { stat: 'fame' } }], otherwise: 'nowhere' },
            { input: 'y', go: 'b', otherwise: 'b' },
          ],
        },
        b: { final: {} },
      },
    }
    const game = withMinigames({ minigames: [bad, ...withMinigames().minigames!] })
    expect(checkGame(game).problems.map((problem) => problem.what)).toEqual([
      'on x: goes to unknown state "nowhere"',
      'unknown stat "fame"',
      'on y: otherwise is only for a draw, and there is no to',
    ])
  })
})

describe('an input that is `blocked`', () => {
  const lock: MinigameDef = {
    id: 'lock',
    start: 'try',
    kv: { picks: 0 },
    states: {
      try: {
        ui: { tone: 'tense' },
        on: [
          { input: 'pick', label: 'Use a pick', blocked: [{ when: { kv: 'picks', of: 'minigame', lte: 0 }, reason: 'You have no picks left.' }], go: 'open' },
          { input: 'kick', blocked: [{ when: { not: { kv: 'boots' } }, reason: 'Not in these shoes.', hide: true }], go: 'open' },
          { input: 'find', effects: [{ kv: 'picks', of: 'minigame', by: 1 }] },
          { input: 'leave', go: 'open' },
        ],
      },
      open: { final: {} },
    },
  }
  const locked = () => withMinigames({ minigames: [lock], actions: [{ id: 'play', effects: [{ minigame: 'lock' }] }], scenes: fixture().scenes })

  it('shows with its reason and is refused with it, and `hide` leaves it off', () => {
    const game = locked()
    const state = run(begin(game), game, { type: 'action', id: 'play' })
    expect(view(state, game).minigame?.inputs).toEqual([
      { id: 'pick', label: 'Use a pick', disabled: 'You have no picks left.', command: { type: 'minigame', input: 'pick' } },
      { id: 'find', label: 'Find', command: { type: 'minigame', input: 'find' } },
      { id: 'leave', label: 'Leave', command: { type: 'minigame', input: 'leave' } },
    ])
    expect(apply(state, game, { type: 'minigame', input: 'pick' }).reason).toBe('You have no picks left.')
    expect(apply(state, game, { type: 'minigame', input: 'kick' }).reason).toBe('Not in these shoes.')
    const found = run(state, game, { type: 'minigame', input: 'find' })
    expect(view(found, game).minigame?.inputs[0].disabled).toBeUndefined()
    expect(run(found, game, { type: 'minigame', input: 'pick' }).minigame).toBeNull()
  })

  it('has its reason checked and in the words table', () => {
    const game = locked()
    expect(checkGame(game).problems).toEqual([])
    expect(translatableFields(game).map((field) => field.text)).toContain('You have no picks left.')
    const bad = withMinigames({
      minigames: [
        { ...lock, states: { ...lock.states, try: { on: [{ input: 'x', go: 'open', blocked: [{ when: { stat: 'fame' }, reason: { string: 'nope' } }] }] } } },
      ],
      actions: [],
      scenes: fixture().scenes,
    })
    expect(checkGame(bad).problems.map((problem) => problem.what)).toEqual(expect.arrayContaining(['unknown stat "fame"', 'no string named "nope"']))
  })

  it('carries the state’s ui hints to the view, and finds them for a UI to check', () => {
    const game = locked()
    const state = run(begin(game), game, { type: 'action', id: 'play' })
    expect(view(state, game).minigame?.ui).toEqual({ tone: 'tense' })
    expect(uiInContent(game).fields).toContainEqual({ on: 'minigame', id: 'lock', where: 'minigame lock state try', ui: { tone: 'tense' } })
  })
})

describe('a state whose label is blocks', () => {
  const asked = (n: number) => ({ kv: 'question', of: 'minigame' as const, is: n })
  /** Sorting cherries while someone asks things: what's rolling is the state, and what's said is a kv key. */
  const sorting: MinigameDef = {
    id: 'cherries',
    title: 'Cherries',
    start: 'good',
    kv: { question: 0 },
    states: {
      good: {
        label: [
          {
            cases: [
              { text: 'Do you like it here?', id: 'here', when: asked(1) },
              { say: 'And *tomorrow*?', speaker: 'player', when: asked(2) },
            ],
          },
          { text: 'A good one rolls past, {{kv:question of=minigame}} asked.' },
          { text: 'It’s late.', when: { turn: { gte: 99 } } },
        ],
        after: { ms: 1000, go: 'leaf' },
        on: [
          { input: 'next', effects: [{ kv: 'question', of: 'minigame', by: 1 }] },
          { input: 'stop', go: 'done' },
        ],
      },
      leaf: { label: [{ text: 'Do you like it here?', id: 'here', when: asked(1) }], on: [{ input: 'stop', go: 'done' }] },
      done: { final: {} },
    },
  }
  const play = { id: 'play', label: 'Sort', effects: [{ minigame: 'cherries' }] }
  const made = (minigame = sorting) => withMinigames({ minigames: [minigame], actions: [play], scenes: fixture().scenes })

  it('shows the blocks whose `when` holds, and changes them without leaving the state or its timer', () => {
    const game = made()
    let state = run(begin(game), game, { type: 'action', id: 'play' })
    expect(view(state, game).minigame?.label).toBe('A good one rolls past, 0 asked.')
    state = run(state, game, { type: 'tick', ms: 400 })
    state = run(state, game, { type: 'minigame', input: 'next' })
    expect(view(state, game).minigame).toMatchObject({ state: 'good', timeLeft: 600, label: 'Do you like it here?\n\nA good one rolls past, 1 asked.' })
    state = run(state, game, { type: 'minigame', input: 'next' })
    expect(view(state, game).scene.beats[0]).toMatchObject({
      type: 'say',
      who: 'player',
      spans: expect.arrayContaining([{ type: 'italic', text: 'tomorrow' }]),
    })
    // The next state has its own words, and none of them hold.
    state = run(state, game, { type: 'tick', ms: 600 })
    expect(view(state, game).minigame).toMatchObject({ state: 'leaf', label: null })
    expect(view(state, game).scene.beats).toEqual([])
  })

  it('has its words in the words table once each, beside a string’s own key', () => {
    const game = made()
    expect(checkGame(game).problems).toEqual([])
    const keys = translatableFields(game).flatMap((field) => (field.key.startsWith('minigame.cherries') ? [field.key] : []))
    expect(keys).toContain('minigame.cherries.text.here')
    expect(keys.filter((key) => key.startsWith('minigame.cherries.text.')).length).toBe(4)
    const plain = made({ ...sorting, states: { ...sorting.states, leaf: { label: 'A leaf.', on: [{ input: 'stop', go: 'done' }] } } })
    expect(translatableFields(plain)).toContainEqual(expect.objectContaining({ key: 'minigame.cherries.states.leaf.label', text: 'A leaf.' }))
  })

  it('has its blocks checked: what they name, keys it doesn’t declare, and blocks only a scene can have', () => {
    const bad = made({
      ...sorting,
      kv: {},
      states: {
        ...sorting.states,
        leaf: {
          label: [
            { text: 'Hm.', when: { stat: 'fame', gte: 1 } },
            { prose: 'no.such.line' },
            { blocks: [{ decide: 'x', choices: [{ id: 'a', label: 'A' }] }] },
          ],
          on: [{ input: 'stop', go: 'done' }],
        },
      },
    })
    const problems = checkGame(bad).problems.map((problem) => problem.what)
    expect(problems).toEqual(
      expect.arrayContaining([
        'unknown stat "fame"',
        expect.stringContaining('no.such.line'),
        'its label has a "decide" block, which only works in a scene\'s body',
        expect.stringContaining('"question"'),
      ]),
    )
  })
})
