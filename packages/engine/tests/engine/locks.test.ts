import { describe, expect, it } from 'vitest'
import { actionBlocked } from '../../src/action.ts'
import { lockedBy, lockedOut } from '../../src/locks.ts'
import type { Lock } from '../../src/features/locks.ts'
import type { Game } from '../../src/game.ts'
import { apply } from '../../src/reduce.ts'
import { view } from '../../src/view.ts'
import { checkGame } from '../../src/check.ts'
import { definePlugin } from '../../src/plugin.ts'
import { activities, begin, fixture } from '../fixtures/town.ts'

describe('locks', () => {
  it('stops what it denies while its condition holds, and says why', () => {
    const game = fixture({
      locks: [{ when: { kv: 'phase', is: ['night'] }, deny: ['action'], reason: 'It is dark.' }],
    })
    const day = begin(game)
    const night = begin(game, { kv: { phase: 'night' } })
    expect(lockedBy(day, game, { type: 'action', id: 'read' })).toBeUndefined()
    expect(lockedBy(night, game, { type: 'action', id: 'read' })).toBe('It is dark.')
    const refused = apply(night, game, { type: 'action', id: 'read' })
    expect(refused.ok).toBe(false)
    expect(refused.reason).toBe('It is dark.')
    expect(apply(day, game, { type: 'action', id: 'read' }).ok).toBe(true)
  })

  it('can stop everything but a few commands, and then nothing is on offer while no scene is open', () => {
    const game = fixture({
      locks: [{ when: { kv: 'phase', is: ['intro'] }, deny: ['*'], except: ['choose'], reason: 'Not yet.' }],
    })
    const intro = begin(game, { kv: { phase: 'intro', at: 'shop' } })
    expect(lockedOut(intro, game)).toBe(true)
    expect(lockedBy(intro, game, { type: 'action', id: 'rest' })).toBe('Not yet.')
    expect(lockedBy(intro, game, { type: 'choose', id: 'x' })).toBeUndefined()
    expect(view(intro, game).actions).toEqual([])
    expect(view(begin(game, { kv: { at: 'shop' } }), game).actions.length).toBeGreaterThan(0)
  })

  it('greys a button out, or with `hide` leaves it off the screen', () => {
    const game = fixture({
      locks: [
        { when: { kv: 'phase', is: ['open'] }, deny: ['action'], reason: 'Not now.' },
        { when: { kv: 'phase', is: ['quiet'] }, deny: ['action'], hide: true, reason: 'Stay still.' },
      ],
    })
    expect(view(begin(game), game).actions.find((action) => action.id === 'wait')?.disabled).toBe('Not now.')
    expect(view(begin(game, { kv: { phase: 'quiet' } }), game).actions.map((action) => action.id)).not.toContain('wait')
  })

  it('can stop only the activities that end the turn', () => {
    const game = fixture({
      locks: [{ when: { kv: 'phase', is: ['open'] }, deny: ['action'], effect: 'turn', reason: 'Not yet.' }],
    })
    const state = begin(game)
    const rest = activities.find((activity) => activity.id === 'rest')!
    const tidy = activities.find((activity) => activity.id === 'tidy')!
    expect(actionBlocked(state, game, rest)).toBe('Not yet.')
    expect(actionBlocked(state, game, tidy)).toBeUndefined()
  })

  it('are reported for a command or an effect they name that could never match', () => {
    const never = { any: [] }
    const stall = definePlugin({
      id: 'stall',
      version: 1,
      cooperates: ['kites'],
      effects: { open: (state) => state },
      macros: { trade: () => [{ stat: 'coins', by: 1 }] },
      commands: { buy: { run: (state) => state } },
    })
    const found = (lock: Partial<Lock>, extra: Partial<Game> = {}) =>
      checkGame({ ...fixture(), rules: undefined, plugins: [stall], ...extra, locks: [{ id: 'l', when: never, deny: [], reason: 'No.', ...lock }] })
        .problems.filter((problem) => problem.where === 'lock l')
        .map((problem) => problem.what)
    expect(found({ deny: ['*', 'action', 'custom', 'choose', 'stall/buy', 'stall/*'], except: ['input', 'stall/buy'], effect: 'turn' })).toEqual([])
    expect(found({ effect: 'stall/open' })).toEqual([])
    // A partner the game doesn't have can be named: there's nothing of its to stop.
    expect(found({ deny: ['kites/*', 'kites/fly'], effect: 'kites/lift' })).toEqual([])
    expect(found({ deny: ['stal/*', 'stall/by', 'stal/buy', 'chose' as never, 'game/*'], except: ['game/rest'], effect: 'trun' })).toEqual([
      'deny: the game has no plugin "stal"',
      'deny: no plugin command named "stall/by"',
      'deny: no plugin command named "stal/buy"; the game has no plugin "stal"',
      'deny: unknown command type "chose"',
      'deny: the game has no rules',
      'except: no game command named "game/rest"',
      'effect: no effect has the key "trun"',
    ])
    expect(found({ deny: ['game/*'] }, { rules: {} })).toEqual([])
    expect(found({ effect: 'stall/opne' })).toEqual(['effect: no plugin effect named "stall/opne"'])
    // A lock sees what these stand for, so naming one would stop nothing.
    expect(found({ effect: 'stall/trade' })).toEqual(['effect: "stall/trade" is a macro, read as the effects it stands for, so name one of those'])
    expect(found({ effect: 'cases' })).toEqual(['effect: a cases effect is read as the effects of the case that holds, so name one of those'])
  })
})
