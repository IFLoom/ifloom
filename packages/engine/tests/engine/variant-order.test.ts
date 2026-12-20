import { describe, expect, it } from 'vitest'
import { loadGame } from '../../src/loader.ts'
import { describeProblem } from '../../src/check.ts'
import { apply } from '../../src/reduce.ts'
import { startingState } from '../../src/intake.ts'
import { view } from '../../src/view.ts'
import type { GameState } from '../../src/types.ts'
import type { VariantOrder } from '../../src/scene.ts'

/** A doorstep with three lines of greeting, dealt in the order given; each visit ends with a choice, which counts the draw. */
function doorstep(order: VariantOrder) {
  return loadGame(
    [
      {
        name: 'door',
        scenes: [
          {
            id: 'door',
            body: [{ variants: 'hello', order }],
            choices: [{ id: 'bye', label: 'Bye', effects: [{ scene: null }] }],
          },
        ],
        prose: { 'hello.first': 'Oh, hello.', 'hello.again': 'You again!', 'hello.usual': 'The usual?' },
        variants: { hello: ['hello.first', 'hello.again', 'hello.usual'] },
      },
    ],
    { id: 'door', title: 'Door' },
  )
}

/** What the door says on each of `visits` visits. */
function visits(order: VariantOrder, count: number): string[] {
  const { game } = doorstep(order)
  let state: GameState = { ...startingState(game), sceneId: null }
  const said: string[] = []
  for (let n = 0; n < count; n += 1) {
    state = apply(state, game, { type: 'scene', id: 'door' }).state
    said.push(view(state, game).scene.body)
    state = apply(state, game, { type: 'choose', id: 'bye' }).state
  }
  return said
}

describe('variants in order', () => {
  it('deal in sequence and stay on the last, cycle round, or deal each once and then nothing', () => {
    expect(visits('sequence', 5)).toEqual(['Oh, hello.', 'You again!', 'The usual?', 'The usual?', 'The usual?'])
    expect(visits('cycle', 5)).toEqual(['Oh, hello.', 'You again!', 'The usual?', 'Oh, hello.', 'You again!'])
    expect(visits('once', 4)).toEqual(['Oh, hello.', 'You again!', 'The usual?', ''])
  })

  it('are reported with an order the engine has no word for', () => {
    expect(doorstep('sequence').problems).toEqual([])
    const { problems } = doorstep('backwards' as VariantOrder)
    expect(problems.map(describeProblem)).toEqual([expect.stringContaining('order "backwards" is not sequence, cycle or once')])
  })
})
