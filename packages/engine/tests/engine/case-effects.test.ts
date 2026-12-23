import { describe, expect, it } from 'vitest'
import { apply, applyEffects } from '../../src/reduce.ts'
import { checkGame } from '../../src/check.ts'
import { view } from '../../src/view.ts'
import { effectsOf } from '../../src/availability.ts'
import { translatableFields } from '../../src/words.ts'
import type { Effect } from '../../src/types.ts'
import type { Game } from '../../src/game.ts'
import type { Plugin } from '../../src/plugin.ts'
import { begin, fixture } from '../fixtures/town.ts'

/** Rent: paid by who can, a scene for who can't. */
const rent: Effect = {
  cases: [
    { when: { stat: 'coins', gte: 30 }, effects: [{ stat: 'coins', by: -30 }, { notify: 'Rent paid' }] },
    { when: { kv: 'warned' }, effects: [{ kv: 'evicted', to: true }] },
    { effects: [{ kv: 'warned', to: true }] },
  ],
}

function town(extra: Partial<Game> = {}): Game {
  const base = fixture()
  return {
    ...base,
    stats: base.stats!.map((stat) => (stat.id === 'coins' ? { ...stat, spendable: true } : stat)),
    actions: [{ id: 'rent', label: 'Pay', effects: [rent] }],
    ...extra,
  }
}

const withCoins = (game: Game, coins: number) => ({ ...begin(game), stats: { ...begin(game).stats, coins } })

describe('the cases effect', () => {
  it('runs the effects of the first case that holds, and nothing when none does', () => {
    const game = town()
    const paid = applyEffects(withCoins(game, 40), game, [rent])
    expect(paid.stats.coins).toBe(10)
    expect(paid.kv.warned).toBeUndefined()
    const warned = applyEffects(withCoins(game, 4), game, [rent])
    expect(warned.kv).toMatchObject({ warned: true })
    expect(warned.kv.evicted).toBeUndefined()
    expect(applyEffects(warned, game, [rent]).kv.evicted).toBe(true)
    const state = withCoins(game, 4)
    expect(applyEffects(state, game, [{ cases: [{ when: { kv: 'never' }, effects: [{ turn: true }] }] }])).toEqual(state)
  })

  it('asks on the state the effects before it left, and nests', () => {
    const game = town()
    const nested: Effect = { cases: [{ effects: [{ cases: [{ when: { kv: 'a' }, effects: [{ kv: 'b', to: true }] }] }] }] }
    expect(applyEffects(begin(game), game, [{ kv: 'a', to: true }, nested]).kv.b).toBe(true)
  })

  it('takes `$` from an each around it', () => {
    const game = town({
      kinds: [{ id: 'staff', label: 'Staff', stats: ['morale'] } as never],
      entities: [
        { id: 'ana', of: 'staff', name: 'Ana', kv: { tired: true } },
        { id: 'ben', of: 'staff', name: 'Ben' },
      ],
    })
    const state = applyEffects(begin(game), game, [
      {
        each: 'staff',
        effects: [
          { cases: [{ when: { kv: 'tired', of: '$' }, effects: [{ kv: 'rests', of: '$', to: true }] }, { effects: [{ kv: 'works', of: '$', to: true }] }] },
        ],
      },
    ])
    expect(state.entities.staff.ana.kv).toMatchObject({ rests: true })
    expect(state.entities.staff.ben.kv).toMatchObject({ works: true })
  })

  it('shows a price, a guard and a lock the effects of the case that holds', () => {
    const seen: string[] = []
    const watch: Plugin = {
      id: 'watch',
      version: 1,
      guard: (_state, { effects }) => {
        seen.push(...effects.flatMap((effect) => Object.keys(effect)))
        return effects.some((effect) => 'kv' in effect && effect.kv === 'evicted') ? 'Not that.' : undefined
      },
    }
    const game = town({ plugins: [watch] })
    const command = { type: 'action', id: 'rent' } as const
    expect(effectsOf(withCoins(game, 40), game, command)).toEqual([{ stat: 'coins', by: -30 }, { notify: 'Rent paid' }])
    expect(effectsOf(withCoins(game, 4), game, command)).toEqual([{ kv: 'warned', to: true }])
    const warned = { ...withCoins(game, 4), kv: { ...begin(game).kv, warned: true } }
    expect(apply(warned, game, command).reason).toBe('Not that.')
    expect(seen).not.toContain('cases')
    const scene = { id: 'door', body: [], choices: [{ id: 'pay', label: 'Pay', effects: [rent] }] }
    const asked = { ...game, scenes: [...game.scenes, scene] }
    expect(view({ ...withCoins(asked, 40), sceneId: 'door' }, asked).scene.choices[0].price?.stats?.[0]).toMatchObject({ id: 'coins', amount: 30 })
  })

  it('has every branch checked and in the words table', () => {
    const bad = town({
      actions: [
        {
          id: 'x',
          effects: [{ cases: [] }, { cases: [{ effects: [{ stat: 'fame', by: 1 }] }, { when: { kv: 'a' }, effects: [{ scene: 'nowhere' }, { point: 'p' }] }] }],
        },
      ],
    })
    expect(checkGame(bad).problems.map((problem) => problem.what)).toEqual([
      'cases lists no effects, so it does nothing',
      'case 1 has no when, so the cases after it never run',
      'unknown stat "fame"',
      'goes to unknown scene "nowhere"',
      'jumps to point "p", but a jump only works as a choice\'s effect in the scene that has that point',
    ])
    expect(checkGame(town()).problems).toEqual([])
    expect(translatableFields(town()).map((field) => field.text)).toContain('Rent paid')
  })
})
