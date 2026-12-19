/**
 * The game's tests, run by `npm test` with Vitest and no browser: each builds the game from its game module, plays
 * commands and checks what came out. Add a file per area as the story grows, such as `tests/cafe.test.ts`.
 *
 * The docs: https://ifloom.dev/docs/how-to/test-a-route
 */
import { describe, expect, it } from 'vitest'
import { startingState, view } from '@ifloom/engine'
import { play } from '@ifloom/engine/testing'
import module from '../src/game.ts'

const { game, problems } = module.build()
const start = startingState(game)

describe('the door', () => {
  it('loads with no problems', () => {
    expect(problems).toEqual([])
  })

  it('rewards knocking with courage, and remembers it', () => {
    // `play` fails the test on the first command the game refuses, with its reason.
    const state = play(start, game, { type: 'choose', id: 'knock' })
    expect(state.stats.courage).toBe(2)
    expect(view(state, game).scene.body).toContain('Someone calls out')
  })
})
