import { describe, expect, it } from 'vitest'
import { apply } from '../../src/reduce.ts'
import { checkGame } from '../../src/check.ts'
import { explain, explainText } from '../../src/explain.ts'
import { holds } from '../../src/condition.ts'
import type { Game } from '../../src/game.ts'
import { begin, fixture } from '../fixtures/town.ts'

function withTriggers(): Game {
  return {
    ...fixture(),
    triggers: [
      // A note through the door the first time the player goes out.
      {
        id: 'note',
        when: { kv: 'at', is: 'street' },
        effects: [{ notify: 'A note on the mat' }, { kv: 'note', to: true }],
      },
      // Fires off the one before it, in the same pass.
      { id: 'read', when: { kv: 'note' }, effects: [{ stat: 'intelligence', by: 1 }] },
      // Every turn the player is in the shop, once a turn.
      { id: 'smell', once: { per: 'turn' }, when: { kv: 'at', is: 'shop' }, effects: [{ stat: 'luck', by: 1 }] },
      // Opens a scene, which counts as seen.
      { id: 'rosa', when: { kv: 'callRosa' }, effects: [{ scene: 'rosa.hello' }] },
    ],
  }
}

describe('triggers', () => {
  it('fire the first time their condition holds after a command, and only once', () => {
    const game = withTriggers()
    let state = apply(begin(game), game, { type: 'action', id: 'go-street' }).state
    expect(state.notices.map((notice) => notice.title)).toEqual(['A note on the mat'])
    expect(state.stats.intelligence).toBe(6)
    state = apply(apply(state, game, { type: 'action', id: 'go-house' }).state, game, { type: 'action', id: 'go-street' }).state
    expect(state.notices).toHaveLength(1)
    expect(state.fired).toMatchObject({ note: 2, read: 2 })
  })

  it('can fire once a turn', () => {
    const game = withTriggers()
    const shop = begin(game, { kv: { at: 'street' } })
    let state = apply(shop, game, { type: 'action', id: 'go-shop' }).state
    state = apply(state, game, { type: 'action', id: 'read' }).state
    expect(state.stats.luck).toBe(1)
    state = apply({ ...state, turn: 3 }, game, { type: 'action', id: 'read' }).state
    expect(state.stats.luck).toBe(2)
  })

  it('count a scene they open as seen', () => {
    const game = {
      ...withTriggers(),
      actions: [...(fixture().actions ?? []), { id: 'ring', effects: [{ kv: 'callRosa', to: true }] }],
    }
    const state = apply(begin(game), game, { type: 'action', id: 'ring' }).state
    expect(state.sceneId).toBe('rosa.hello')
    expect(state.seen['rosa.hello']?.n).toBe(1)
  })
})

describe('the idle condition', () => {
  it('holds a trigger back until no scene is open and no minigame runs', () => {
    const game: Game = {
      ...fixture(),
      minigames: [{ id: 'coin', start: 'air', states: { air: { on: [{ input: 'catch', go: 'done' }] }, done: { final: {} } } }],
      actions: [{ id: 'flip', effects: [{ kv: 'called', to: true }, { minigame: 'coin' }] }],
      triggers: [{ id: 'visit', when: { all: [{ kv: 'called' }, { idle: true }] }, effects: [{ scene: 'rosa.hello' }] }],
    }
    const playing = apply(begin(game), game, { type: 'action', id: 'flip' }).state
    expect(playing.minigame?.id).toBe('coin')
    expect(playing.sceneId).toBeNull()
    expect(explainText(explain(playing, game, { idle: true }))).toContain('minigame coin is running; wants nothing open')
    expect(apply(playing, game, { type: 'minigame', input: 'catch' }).state.sceneId).toBe('rosa.hello')
    expect(holds({ ...playing, minigame: null, sceneId: 'rosa.hello' }, game, { idle: true })).toBe(false)
    expect(checkGame(game).problems).toEqual([])
  })
})
