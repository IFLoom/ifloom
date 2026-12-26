/** The café across the road: it opens after a month, and each week it either goes after your regulars or does itself up. */
import type { Content } from '@ifloom/engine'
import { rivals as others } from '@ifloom/plugin-rivals'

export const rivals: Content = {
  kinds: [{ id: 'rival', label: 'Rival', plural: 'Rivals', unique: true, listed: false }],
  stats: [{ id: 'pull', label: 'Pull', of: 'rival', start: 4, max: 10 }],
  entities: [
    {
      id: 'kettle',
      of: 'rival',
      name: 'The Copper Kettle',
      description: 'Opened across the road, with better chairs.',
      traits: others.rival({ moves: ['poach', 'refit'], when: { turn: { gte: 4 } } }),
    },
  ],
  data: {
    rivals: {
      moves: [
        {
          // The more regulars a street has, the more it's worth going after.
          id: 'poach',
          each: { of: 'street', as: 'street' },
          score: { stat: 'regulars', of: '$street' },
          effects: [{ stat: 'regulars', of: '$street', by: { scale: { stat: 'pull', of: '$rival' }, by: -1 } }],
          text: '$rival gives out free buns on $street.',
        },
        {
          id: 'refit',
          when: { stat: 'pull', of: '$rival', lt: 10 },
          score: 10,
          effects: [{ stat: 'pull', of: '$rival', by: 1 }],
          text: '$rival has new chairs again.',
        },
      ],
    },
  },
}
