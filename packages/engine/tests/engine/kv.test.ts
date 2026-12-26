import { describe, expect, it } from 'vitest'
import { holds } from '../../src/condition.ts'
import { applyEffects } from '../../src/reduce.ts'
import { fillTokens } from '../../src/prose.ts'
import { draw } from '../../src/random.ts'
import { checkGame } from '../../src/check.ts'
import { loadGame } from '../../src/loader.ts'
import { startingState } from '../../src/intake.ts'
import type { Game } from '../../src/game.ts'
import type { Effect } from '../../src/types.ts'
import { begin, fixture } from '../fixtures/town.ts'

/** The town, with Ana on the staff and a minigame of counting. */
function town(): Game {
  const base = fixture()
  return {
    ...base,
    kinds: [{ id: 'staff', label: 'Staff' }],
    entities: [{ id: 'ana', of: 'staff', name: 'Ana', kv: { role: 'cook' } }],
    minigames: [{ id: 'count', start: 'go', kv: { score: 0 }, states: { go: { final: {} } } }],
  }
}

describe('one kv vocabulary, with whose store in `of`', () => {
  it('reads and writes the player’s, an entity’s, a storyline’s and the running minigame’s keys', () => {
    const game = town()
    const playing = { ...begin(game), minigame: { id: 'count', state: 'go', elapsed: 0, kv: { score: 0 }, steps: 0 } }
    const state = applyEffects(playing, game, [
      { kv: 'visits', by: 2 },
      { kv: 'role', of: 'staff:ana', to: 'waiter' },
      { kv: 'visits', of: 'storyline:rosa', by: 1 },
      { kv: 'score', of: 'minigame', by: 3 },
    ])
    expect(state.kv.visits).toBe(2)
    expect(state.storylines.rosa.kv.visits).toBe(1)
    expect(state.minigame?.kv.score).toBe(3)
    expect(holds(state, game, { kv: 'role', of: 'staff:ana', is: 'waiter' })).toBe(true)
    expect(holds(state, game, { kv: 'visits', of: 'storyline:rosa', gte: 1 })).toBe(true)
    expect(holds(state, game, { kv: 'score', of: 'minigame', gte: 3 })).toBe(true)
    // With no minigame running, its keys aren't there to read or write.
    expect(holds({ ...state, minigame: null }, game, { kv: 'score', of: 'minigame' })).toBe(false)
  })

  it('takes a list in `is`, for any one of them', () => {
    const game = town()
    const state = begin(game, { kv: { phase: 'open' } })
    expect(holds(state, game, { kv: 'phase', is: ['arrival', 'open'] })).toBe(true)
    expect(holds(state, game, { kv: 'phase', is: ['arrival'] })).toBe(false)
  })

  it('reads a key nobody has set as 0 in `is`, and as nothing else', () => {
    const game = town()
    const state = begin(game)
    expect(holds(state, game, { kv: 'swipe', is: 0 })).toBe(true)
    expect(holds(state, game, { kv: 'swipe', is: [0, 1] })).toBe(true)
    expect(holds(state, game, { kv: 'swipe', is: 1 })).toBe(false)
    expect(holds(state, game, { kv: 'swipe', is: false })).toBe(false)
    expect(holds(state, game, { kv: 'swipe', is: '' })).toBe(false)
    expect(holds(state, game, { kv: 'swipe' })).toBe(false)
    expect(holds(state, game, { kv: 'mood', of: 'staff:ana', is: 0 })).toBe(true)
    expect(holds(state, game, { kv: 'visits', of: 'storyline:rosa', is: 0 })).toBe(true)
    // A key set to text is that text, not 0.
    expect(holds(state, game, { kv: 'role', of: 'staff:ana', is: 0 })).toBe(false)
  })

  it('stops a change at `upTo` or `downTo`, and moves nothing already past it', () => {
    const game = town()
    const at = (heat: number, effect: Effect) => applyEffects(begin(game, { kv: { heat, cap: 6 } }), game, [effect]).kv.heat
    expect(at(1, { kv: 'heat', by: -3, downTo: 0 })).toBe(0)
    expect(at(-2, { kv: 'heat', by: -3, downTo: 0 })).toBe(-2)
    expect(at(5, { kv: 'heat', by: 3, upTo: { kv: 'cap' } })).toBe(6)
    expect(at(9, { kv: 'heat', by: 3, upTo: 6 })).toBe(9)
    // A bound the other way is ignored.
    expect(at(5, { kv: 'heat', by: 3, downTo: 0 })).toBe(8)
  })

  it('sets a key `to` an amount written as an object, and to text as it is', () => {
    const game = town()
    const state = applyEffects(begin(game, { kv: { score: 4 } }), game, [
      { kv: 'best', to: { max: [{ kv: 'score' }, 2] } },
      { kv: 'word', to: 'coins' },
    ])
    expect(state.kv).toMatchObject({ best: 4, word: 'coins' })
    const bad = {
      ...game,
      actions: [
        {
          id: 'x',
          effects: [
            { kv: 'a', to: { stat: 'fame' } },
            { kv: 'a', by: 1, upTo: { stat: 'nerve' } },
          ] satisfies Effect[],
        },
      ],
    }
    expect(checkGame(bad).problems.map((problem) => problem.what)).toEqual(expect.arrayContaining(['unknown stat "fame"', 'unknown stat "nerve"']))
  })

  it('draws a whole number from `random`, seeded by the save, the same on every replay', () => {
    const game = town()
    const once = applyEffects(begin(game), game, [{ kv: 'dice', random: [1, 6] }])
    const again = applyEffects(begin(game), game, [{ kv: 'dice', random: [1, 6] }])
    expect(once.kv.dice).toBe(again.kv.dice)
    expect(once.kv.dice).toBeGreaterThanOrEqual(1)
    expect(once.kv.dice).toBeLessThanOrEqual(6)
  })

  it('draws a key afresh each time in a turn, and the same again after an undo', () => {
    const game = town()
    const toss: Effect = { kv: 'dice', random: [1, 1_000_000] }
    const tossed = [begin(game)]
    for (let i = 0; i < 20; i++) tossed.push(applyEffects(tossed[i]!, game, [toss]))
    expect(new Set(tossed.slice(1).map((state) => state.kv.dice)).size).toBe(20)
    expect(applyEffects(tossed[7]!, game, [toss]).kv.dice).toBe(tossed[8]!.kv.dice)
  })

  it('counts a turn’s draws by key and owner, from nothing each turn', () => {
    const game = town()
    const toss: Effect = { kv: 'dice', random: [1, 6] }
    const state = applyEffects(begin(game), game, [toss, toss, { ...toss, of: 'staff:ana' }])
    expect(state.draws).toEqual({ turn: state.turn, counts: { '|dice': 2, 'staff:ana|dice': 1 } })
    const later = applyEffects({ ...state, turn: state.turn + 1 }, game, [toss])
    expect(later.draws).toEqual({ turn: state.turn + 1, counts: { '|dice': 1 } })
  })

  it('leaves the count out of a turn’s first draw, so an older command log plays back the same', () => {
    const game = town()
    const state = begin(game)
    expect(applyEffects(state, game, [{ kv: 'dice', random: [1, 1_000_000] }]).kv.dice).toBe(1 + draw(1_000_000, 'kv', '', 'dice', state.seed, state.turn))
  })

  it('prints a key with {{kv:key}}, someone else’s with of', () => {
    const game = town()
    const state = { ...begin(game, { kv: { visits: 4 } }), storylines: { ...begin(game).storylines, rosa: { closedUntil: null, kv: { visits: 2 } } } }
    expect(fillTokens(state, game, '{{visits}}, {{kv:visits}}, {{kv:visits of=storyline:rosa}} and {{kv:role of=staff:ana}}')).toBe('4, 4, 2 and cook')
  })

  it('starts a new game with the content’s kv, under what startingState is given', () => {
    const { game, problems } = loadGame(
      [{ name: 'story', kv: { phase: 'arrival', lives: 3 }, scenes: [{ id: 'door', body: [], choices: [] }], introScene: 'door' }],
      { id: 'yard', title: 'Yard' },
    )
    expect(problems).toEqual([])
    expect(startingState(game).kv).toEqual({ phase: 'arrival', lives: 3 })
    expect(startingState(game, { kv: { lives: 1 } }).kv).toEqual({ phase: 'arrival', lives: 1 })
  })

  it('reports a storyline, a kind or a minigame key that isn’t there', () => {
    const game = {
      ...town(),
      actions: [
        {
          id: 'x',
          effects: [
            { kv: 'met', of: 'storyline:nobody', to: true },
            { kv: 'lives', of: 'minigame', by: 1 },
          ],
        },
      ],
    }
    const problems = checkGame(game).problems.map((problem) => problem.what)
    expect(problems).toEqual(expect.arrayContaining(['unknown storyline "nobody"', 'minigame key "lives" is not in any minigame\'s kv']))
  })
})
