import { describe, expect, it } from 'vitest'
import { amountOf } from '../../src/amount.ts'
import { holds } from '../../src/condition.ts'
import { bindCurrent } from '../../src/entities.ts'
import { startingState } from '../../src/intake.ts'
import { loadGame, type Content } from '../../src/loader.ts'
import { applyEffects } from '../../src/reduce.ts'
import type { DrawnSelect } from '../../src/index.ts'
import type { Effect, GameState } from '../../src/types.ts'

const MORALE = { ana: 40, ben: 10, cat: 70, dee: 10, eli: 55, fay: 90 }
const cafe = (...more: Content[]) =>
  loadGame(
    [
      {
        name: 'cafe',
        kinds: [{ id: 'staff', label: 'Staff', unique: true }],
        stats: [
          { id: 'coins', label: 'Coins', start: 2 },
          { id: 'morale', label: 'Morale', of: 'staff' },
          { id: 'shifts', label: 'Shifts', of: 'staff', max: 9999 },
        ],
        entities: Object.entries(MORALE).map(([id, morale]) => ({ id, of: 'staff', name: id, stats: { morale } })),
      },
      ...more,
    ],
    { id: 'cafe', title: 'Café' },
  )
const morale = { stat: 'morale', of: '$' }
const { game } = cafe()
const start = startingState(game, { seed: 7 })
/** Who an `each` over this selection reached, in order, and the state after. */
function reached(select: DrawnSelect, state: GameState = start): { who: string[]; state: GameState } {
  const next = applyEffects({ ...state, notices: [] }, game, [{ each: { ...select, as: 'one' }, effects: [{ notify: '$one' }] }])
  return { who: next.notices.map((notice) => notice.title), state: next }
}

describe('a selection that orders and takes', () => {
  it('puts the highest or the lowest first, keeping the game’s order in a tie', () => {
    expect(reached({ of: 'staff', highest: morale, take: 3 }).who).toEqual(['fay', 'cat', 'eli'])
    expect(reached({ of: 'staff', lowest: morale, take: 3 }).who).toEqual(['ben', 'dee', 'ana'])
    expect(reached({ of: 'staff', lowest: morale }).who).toHaveLength(6)
    expect(reached({ of: 'staff', take: 2 }).who).toEqual(['ana', 'ben'])
  })

  it('narrows before it takes, and takes an amount', () => {
    expect(reached({ of: 'staff', where: { ...morale, gte: 30 }, lowest: morale, take: 1 }).who).toEqual(['ana'])
    expect(reached({ of: 'staff', highest: morale, take: 'coins' }).who).toEqual(['fay', 'cat'])
    expect(reached({ of: 'staff', take: -1 }).who).toEqual([])
  })

  it('settles who it covers before the first effect runs', () => {
    // Each one lifted would change who is lowest next, if it were asked again.
    const after = applyEffects(start, game, [
      {
        each: { of: 'staff', where: { ...morale, lt: 50 }, lowest: morale, take: 2 },
        effects: [
          { each: 'staff', effects: [{ stat: 'morale', of: '$', by: 50 }] },
          { stat: 'shifts', of: '$', by: 1 },
        ],
      },
    ])
    expect(['ana', 'ben', 'dee'].map((id) => after.entities.staff?.[id]?.stats?.shifts ?? 0)).toEqual([0, 1, 1])
  })

  it('works in a condition and in an amount', () => {
    const weakest = { of: 'staff', lowest: morale, take: 2 }
    expect(amountOf(start, game, { total: morale, over: weakest })).toBe(20)
    expect(holds(start, game, { count: { ...weakest, where: { ...morale, lt: 20 } }, gte: 2 })).toBe(true)
  })
})

describe('an each that draws', () => {
  it('draws that many, none twice, the same from the same state', () => {
    const { who } = reached({ of: 'staff', draw: 3 })
    expect(new Set(who).size).toBe(3)
    expect(reached({ of: 'staff', draw: 3 }).who).toEqual(who)
    expect(reached({ of: 'staff', draw: 99 }).who).toHaveLength(6)
  })

  it('draws afresh each time in a turn', () => {
    let state = start
    const draws: string[] = []
    for (let i = 0; i < 30; i++) {
      const next = reached({ of: 'staff', draw: 1 }, state)
      draws.push(...next.who)
      state = next.state
    }
    expect(new Set(draws).size).toBe(6)
  })

  it('goes by weight, and never draws one with none', () => {
    const counts: Record<string, number> = {}
    let state = start
    for (let i = 0; i < 2000; i++) {
      const next = reached({ of: 'staff', draw: 1, weight: { sum: [morale, -10] } }, state)
      for (const who of next.who) counts[who] = (counts[who] ?? 0) + 1
      state = next.state
    }
    expect([counts.ben, counts.dee]).toEqual([undefined, undefined])
    // Fay weighs 80 of 215, and Ana 30.
    expect(counts.fay! / 2000).toBeCloseTo(80 / 215, 1)
    expect(counts.ana! / 2000).toBeCloseTo(30 / 215, 1)
  })

  it('draws from what the order leaves', () => {
    let state = start
    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) {
      const next = reached({ of: 'staff', lowest: morale, take: 3, draw: 1 }, state)
      seen.add(next.who[0]!)
      state = next.state
    }
    expect([...seen].sort()).toEqual(['ana', 'ben', 'dee'])
  })
})

describe('checking a selection', () => {
  const problems = (effect: unknown) => cafe({ name: 'odd', actions: [{ id: 'odd', effects: [effect as Effect] }] }).problems.map((problem) => problem.what)

  it('passes one that is right, and reports the rest', () => {
    expect(problems({ each: { of: 'staff', lowest: morale, take: 3, draw: 1, weight: morale }, effects: [] })).toEqual([])
    expect(problems({ each: { of: 'staff', lowest: morale, highest: morale }, effects: [] }).join()).toContain('highest or lowest, not both')
    expect(problems({ each: { of: 'staff', weight: 2 }, effects: [] }).join()).toContain('a weight and no draw')
    expect(problems({ each: { of: 'staff', lowest: { stat: 'mood', of: '$' } }, effects: [] }).join()).toContain('unknown stat "mood"')
    expect(problems({ stat: 'coins', by: { count: { of: 'staff', draw: 1 } } }).join()).toContain('only an each effect can draw')
    expect(problems({ stat: 'coins', by: { total: morale, over: { of: 'staff', draw: 1 } } }).join()).toContain('only an each effect can draw')
  })

  it('leaves its order and weight their own ‘$’ inside another each', () => {
    const inner = { each: { of: 'staff', lowest: morale, draw: 1, weight: morale }, effects: [] } as Effect
    expect(bindCurrent(inner, 'staff:ana')).toEqual(inner)
    expect(bindCurrent({ each: { of: 'staff', take: { stat: 'shifts', of: '$' } }, effects: [] } as Effect, 'staff:ana')).toMatchObject({
      each: { take: { of: 'staff:ana' } },
    })
  })
})
