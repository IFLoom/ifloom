import { describe, expect, it } from 'vitest'
import { loadGame, type Content } from '../../src/loader.ts'
import { describeProblem } from '../../src/check.ts'
import { apply } from '../../src/reduce.ts'
import { holds } from '../../src/condition.ts'
import { startingState } from '../../src/intake.ts'
import { createRunner, replay } from '../../src/runner.ts'
import type { SceneDef } from '../../src/scene.ts'
import { problemsOf } from '../fixtures/checked.ts'
import { unwrap } from '../fixtures/result.ts'

const leave = [{ id: 'leave', label: 'Leave', effects: [{ scene: null }] }]

/** A café with things that might happen while you sit there. */
function scene(id: string, extra: Partial<SceneDef> = {}): SceneDef {
  return { id, body: [{ prose: `${id}.text` }], choices: leave, ...extra }
}

function cafe(scenes: SceneDef[], extra: Partial<Content> = {}) {
  const pack: Content = {
    name: 'cafe',
    prose: Object.fromEntries(scenes.map((entry) => [`${entry.id}.text`, entry.id])),
    scenes,
    actions: [
      { id: 'sit', effects: [{ scene: { from: 'cafe', otherwise: 'cafe.quiet' } }] },
      { id: 'linger', effects: [{ scene: { from: 'cafe' } }] },
      { id: 'tip', effects: [{ kv: 'tipped', to: true }] },
    ],
    ...extra,
  }
  return loadGame([pack], { id: 'cafe-game', title: 'The Café' })
}

const gossip = scene('cafe.gossip', { drawnFrom: ['cafe'], when: { not: { seen: 'cafe.gossip' } } })
const busker = scene('cafe.busker', { drawnFrom: ['cafe', 'street'], weight: 3 })
const regular = scene('cafe.regular', { drawnFrom: ['cafe'], when: { kv: 'tipped' } })
const quiet = scene('cafe.quiet')

const seeds = Array.from({ length: 300 }, (_, n) => n)

function sit(seed: number, game = cafe([gossip, busker, regular, quiet]).game) {
  return apply(startingState(game, { seed }), game, { type: 'action', id: 'sit' }).state
}

describe('storylets', () => {
  it('open a scene drawn from the named set, only one whose when holds', () => {
    const { game, problems } = cafe([gossip, busker, regular, quiet])
    expect(problems).toEqual([])
    const drawn = new Set(seeds.map((seed) => sit(seed, game).sceneId))
    // The regular only comes in once the player has tipped.
    expect(drawn).toEqual(new Set(['cafe.busker', 'cafe.gossip']))
    const tipped = (seed: number) => {
      const state = apply(startingState(game, { seed }), game, { type: 'action', id: 'tip' }).state
      return apply(state, game, { type: 'action', id: 'sit' }).state.sceneId
    }
    expect(new Set(seeds.map(tipped)).has('cafe.regular')).toBe(true)
  })

  it('draw by weight', () => {
    const counts = { busker: 0, gossip: 0 }
    for (const seed of seeds) counts[sit(seed).sceneId === 'cafe.busker' ? 'busker' : 'gossip'] += 1
    // Three to one.
    expect(counts.busker).toBeGreaterThan(counts.gossip * 2)
    expect(counts.gossip).toBeGreaterThan(30)
  })

  it('open otherwise when nothing can be drawn, and do nothing without one', () => {
    const { game } = cafe([gossip, quiet])
    const first = sit(1, game)
    expect(first.sceneId).toBe('cafe.gossip')
    const after = apply({ ...first, sceneId: null }, game, { type: 'action', id: 'sit' }).state
    expect(after.sceneId).toBe('cafe.quiet')
    const nothing = apply({ ...first, sceneId: null }, game, { type: 'action', id: 'linger' })
    expect(nothing.ok).toBe(true)
    expect(nothing.state.sceneId).toBeNull()
  })

  it('ask whether a draw would find a scene, with the drawable condition', () => {
    const talk = { id: 'talk', label: 'Talk', when: { drawable: 'cafe' }, effects: [{ scene: { from: 'cafe' } }] }
    const { game, problems } = cafe([gossip, scene('cafe.late', { drawnFrom: ['cafe'], when: { kv: 'late' } }), quiet], { actions: [talk] })
    expect(problems).toEqual([])
    const fresh = startingState(game, { seed: 1 })
    expect(holds(fresh, game, { drawable: 'cafe' })).toBe(true)
    const heard = apply(fresh, game, { type: 'action', id: 'talk' }).state
    expect(heard.sceneId).toBe('cafe.gossip')
    // The gossip is seen and it isn't late, so nothing is left to draw and the action is gone.
    const after = { ...heard, sceneId: null }
    expect(holds(after, game, { drawable: 'cafe' })).toBe(false)
    expect(apply(after, game, { type: 'action', id: 'talk' }).ok).toBe(false)
    expect(problemsOf(cafe([quiet], { actions: [{ ...talk, effects: [] }] }).game)).toContain('action talk: draws from "cafe", but no scene is drawn from it')
  })

  it('draw something new each time in a turn, and replay the same draws', () => {
    const { game } = cafe([busker, scene('cafe.cat', { drawnFrom: ['cafe'], weight: 3 }), quiet])
    const runner = createRunner(game, startingState(game, { seed: 4 }))
    const opened: (string | null)[] = []
    for (let n = 0; n < 12; n += 1) {
      runner.apply({ type: 'action', id: 'sit' })
      opened.push(runner.state.sceneId)
      runner.apply({ type: 'choose', id: 'leave' })
    }
    expect(new Set(opened).size).toBe(2)
    expect(unwrap(replay(game, runner.log()))).toEqual(runner.state)
  })

  it('draw each scene once a game with `order: once`, which drawable agrees with', () => {
    const four = ['a', 'b', 'c', 'd'].map((id) => scene(`cafe.${id}`, { drawnFrom: ['cafe'] }))
    const from = { from: 'cafe', order: 'once' } as const
    const talk = { id: 'talk', label: 'Talk', when: { drawable: 'cafe', order: 'once' as const }, effects: [{ scene: from }] }
    const { game, problems } = cafe([...four, quiet], { actions: [talk, { id: 'sit', effects: [{ scene: { ...from, otherwise: 'cafe.quiet' } }] }] })
    expect(problems).toEqual([])
    for (const seed of seeds.slice(0, 20)) {
      let state = startingState(game, { seed })
      const opened: (string | null)[] = []
      for (let n = 0; n < 4; n += 1) {
        const talked = apply(state, game, { type: 'action', id: 'talk' }).state
        opened.push(talked.sceneId)
        state = { ...talked, sceneId: null }
      }
      expect(new Set(opened).size).toBe(4)
      expect(apply(state, game, { type: 'action', id: 'talk' }).ok).toBe(false)
      // Without the order there is still something to draw.
      expect(holds(state, game, { drawable: 'cafe' })).toBe(true)
      expect(apply(state, game, { type: 'action', id: 'sit' }).state.sceneId).toBe('cafe.quiet')
    }
  })

  it('draw every scene before any comes round with `order: shuffle`, and never one twice running', () => {
    const four = ['a', 'b', 'c', 'd'].map((id, n) => scene(`cafe.${id}`, { drawnFrom: ['cafe'], weight: n + 1 }))
    const { game } = cafe([...four, quiet], { actions: [{ id: 'sit', effects: [{ scene: { from: 'cafe', order: 'shuffle' } }] }] })
    const runner = createRunner(game, startingState(game, { seed: 9 }))
    const opened: string[] = []
    for (let n = 0; n < 24; n += 1) {
      runner.apply({ type: 'action', id: 'sit' })
      opened.push(runner.state.sceneId!)
      runner.apply({ type: 'choose', id: 'leave' })
    }
    for (let round = 0; round < 6; round += 1) expect(new Set(opened.slice(round * 4, round * 4 + 4)).size).toBe(4)
    expect(opened.every((id, n) => id !== opened[n - 1])).toBe(true)
    // The rounds aren't all in one order.
    expect(new Set([0, 1, 2, 3, 4, 5].map((round) => opened.slice(round * 4, round * 4 + 4).join())).size).toBeGreaterThan(1)
    expect(runner.state.dealt.cafe).toHaveLength(4)
    expect(unwrap(replay(game, runner.log()))).toEqual(runner.state)
  })

  it('shuffle on with one scene left to draw, and take in one that becomes eligible in the same round', () => {
    const { game } = cafe([busker, regular], { actions: [{ id: 'sit', effects: [{ scene: { from: 'cafe', order: 'shuffle' } }] }] })
    const draw = (state: ReturnType<typeof startingState>) => apply({ ...state, sceneId: null }, game, { type: 'action', id: 'sit' }).state
    let state = draw(draw(startingState(game, { seed: 2 })))
    expect(state.sceneId).toBe('cafe.busker')
    state = draw({ ...state, kv: { ...state.kv, tipped: true } })
    expect(state.sceneId).toBe('cafe.regular')
  })

  it('report an order that isn’t one', () => {
    const { problems } = cafe([busker], {
      actions: [{ id: 'sit', when: { drawable: 'cafe', order: 'one' as never }, effects: [{ scene: { from: 'cafe', order: 'random' as never } }] }],
    })
    expect(problems.map((problem) => problem.what)).toEqual([`order is 'once' or 'shuffle', not "one"`, `order is 'once' or 'shuffle', not "random"`])
  })

  it('report a draw no scene is in, an unknown otherwise and a bad weight', () => {
    const problems = cafe(
      [scene('cafe.lonely', { weight: 2 }), scene('cafe.heavy', { drawnFrom: ['cafe'], weight: 0 }), scene('cafe.picky', { when: { kv: 'x' } })],
      {
        actions: [{ id: 'sit', effects: [{ scene: { from: 'nowhere', otherwise: 'cafe.gone' } }] }],
      },
    ).problems.map(describeProblem)
    expect(problems).toEqual(
      expect.arrayContaining([
        'cafe · action sit · draws from "nowhere", but no scene is drawn from it',
        'cafe · action sit · goes to unknown scene "cafe.gone"',
        'cafe · scene cafe.heavy · weight must be above 0',
        'cafe · scene cafe.lonely · has a weight but no drawnFrom, so it is never drawn',
        'cafe · scene cafe.picky · has a when but no drawnFrom; when only gates draws',
      ]),
    )
  })

  it('are checked in a hand-built game too', () => {
    const { game } = cafe([gossip, quiet])
    const broken = { ...game, actions: [{ id: 'sit', effects: [{ scene: { from: 'nowhere', otherwise: 'cafe.gone' } }] }] }
    expect(problemsOf(broken)).toEqual(
      expect.arrayContaining(['action sit: draws from "nowhere", but no scene is drawn from it', 'action sit: goes to unknown scene "cafe.gone"']),
    )
  })
})
