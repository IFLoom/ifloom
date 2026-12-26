/** Work beyond the counter: a market stall on one of the streets, and a new front. Staff are sent, it takes weeks, and it may not come off. */
import type { Content } from '@ifloom/engine'
import { journal } from '@ifloom/plugin-journal'
import { projects as work } from '@ifloom/plugin-projects'

export const projects: Content = {
  data: {
    projects: {
      projects: [
        {
          // On any street, by whoever is up to it. The better the cooks who go, the better the odds.
          id: 'stall',
          name: 'A market stall',
          description: 'A table, an urn and a queue, if it stays dry.',
          on: { of: 'street', as: 'street' },
          who: { of: 'staff', where: { stat: 'morale', of: '$', gte: 30 }, max: 2 },
          cost: { stats: { coins: 20 } },
          turns: 1,
          chance: { clamp: { sum: [35, { scale: { total: { stat: 'skill', of: '$' }, over: { of: 'staff', where: work.onThis('$') } }, by: 8 }] }, max: 95 },
          done: [
            { stat: 'regulars', of: '$street', by: 25 },
            { each: { of: 'staff', where: work.onThis('$') }, effects: [{ stat: 'morale', of: '$', by: 10 }] },
            journal.write('stall', { street: '$street' }),
          ],
          failed: [journal.write('stall-rained-off', { street: '$street' })],
        },
        {
          // Once, with two pairs of hands. It takes a while, and it always comes off.
          id: 'repaint',
          name: 'Repaint the front',
          description: 'Green, or possibly blue.',
          who: { of: 'staff', min: 2, max: 2 },
          when: { not: work.done({ project: 'repaint' }) },
          cost: { stats: { coins: 60 } },
          turns: 3,
          done: [{ stat: 'reputation', by: 15 }, journal.write('repainted')],
        },
      ],
    },
  },
}
