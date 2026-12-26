/** Asking about one entity gives the same answer as looking for it in the whole selection. */
import { expect, it } from 'vitest'
import { loadGame, startingState, type Select } from '../../src/index.ts'
import { isSelected, selectedEntities } from '../../src/plugin-api.ts'

const { game } = loadGame(
  [
    {
      kinds: [{ id: 'street', label: 'Street', unique: true }],
      stats: [{ id: 'people', label: 'People', of: 'street' }],
      entities: [10, 40, 30].map((people, n) => ({ id: `s${n}`, of: 'street', name: `Street ${n}`, stats: { people } })),
    },
  ],
  { id: 'town', title: 'Town' },
)
const state = startingState(game)

it.each<[string, string | Select, string[]]>([
  ['a kind', 'street', ['street:s0', 'street:s1', 'street:s2']],
  ['a condition', { of: 'street', where: { stat: 'people', of: '$', gte: 30 } }, ['street:s1', 'street:s2']],
  ['the most of something', { of: 'street', highest: { stat: 'people', of: '$' }, take: 1 }, ['street:s1']],
  ['the first', { of: 'street', take: 1 }, ['street:s0']],
])('picks one entity by %s as the list does', (_, select, picked) => {
  expect(selectedEntities(state, game, select).toSorted()).toEqual(picked)
  for (const ref of ['street:s0', 'street:s1', 'street:s2', 'street:gone'] as const) expect(isSelected(state, game, select, ref)).toBe(picked.includes(ref))
})
