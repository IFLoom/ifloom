/** What the café can do in a week: end it, feed the staff, improve the soup, hire. Each is a button the café always has. */
import type { Content } from '@ifloom/engine'
import { journal } from '@ifloom/plugin-journal'

export const actions: Content = {
  // The headings the React UI lists the actions under.
  strings: { 'ui.group.staff': 'The staff', 'ui.group.kitchen': 'The kitchen' },
  actions: [
    {
      id: 'end-week',
      label: 'Count the till and end the week',
      effects: [
        { 'game/takings': true },
        // Everyone's wages, added up.
        { stat: 'coins', by: { scale: { total: { stat: 'wage', of: '$' }, over: 'staff' }, by: -1 } },
        // A week's work wears everyone down a little.
        { each: 'staff', effects: [{ stat: 'morale', by: -8, of: '$' }] },
        // And everyone gets another week's practice at each dish they cook.
        {
          each: { of: 'staff', as: 'cook' },
          effects: [{ each: { of: 'dish', linked: { link: 'cooks', of: '$cook' } }, effects: [{ stat: 'practice', by: 1, of: '$cook', toward: '$' }] }],
        },
        // Anyone at the end of their tether hands in their apron.
        { each: 'staff', where: { stat: 'morale', of: '$', lt: 20 }, effects: [journal.write('left', { who: '$' }), { remove: '$' }] },
        { turn: true },
      ],
    },
    {
      id: 'lunch',
      label: 'Buy the staff lunch',
      ui: { group: 'staff' },
      cost: { stats: { coins: 25 } },
      blocked: [{ when: { not: { count: 'staff' } }, reason: 'There is nobody to feed.' }],
      effects: [{ each: 'staff', effects: [{ stat: 'morale', by: 15, of: '$' }] }],
    },
    {
      // One button on each of the staff, in their row of the books.
      id: 'raise',
      each: { of: 'staff', as: 'one' },
      label: 'Give a raise',
      blocked: [{ when: { stat: 'wage', of: '$', gte: 20 }, reason: '$one is on the best wage in town.' }],
      once: { per: 'turn', reason: '$one had a raise this week.' },
      effects: [
        { stat: 'wage', by: 2, of: '$' },
        { stat: 'morale', by: 25, of: '$' },
        { notify: '$one counts it twice, and grins.', tag: 'staff' },
      ],
    },
    {
      // On whoever can't cook the soup yet, while there's someone practised enough to show them.
      id: 'teach-soup',
      each: { of: 'staff', as: 'one' },
      label: 'Teach the soup',
      cost: { stats: { coins: 15 } },
      blocked: [
        { when: { link: 'cooks', of: '$', toward: 'dish:soup' }, reason: '$one can cook it already.', hide: true },
        {
          when: {
            count: { of: 'staff', linked: { link: 'cooks', toward: 'dish:soup' }, where: { stat: 'practice', of: '$', toward: 'dish:soup', gte: 4 } },
            lt: 1,
          },
          reason: 'Nobody knows it well enough to teach.',
        },
      ],
      effects: [
        { link: 'cooks', of: '$', toward: 'dish:soup', to: true },
        { notify: '$one can cook the soup now.', tag: 'staff' },
      ],
    },
    {
      id: 'afternoon',
      label: 'Send whoever’s most tired home early',
      ui: { group: 'staff' },
      cost: { stats: { coins: 10 } },
      blocked: [{ when: { not: { count: 'staff' } }, reason: 'There is nobody to send.' }],
      once: { per: 'turn', reason: 'Someone has gone home already this week.' },
      // One person: the lowest morale first, and only the first of them.
      effects: [
        {
          each: { of: 'staff', lowest: { stat: 'morale', of: '$' }, take: 1, as: 'one' },
          effects: [
            { stat: 'morale', by: 20, of: '$one' },
            { notify: '$one takes the afternoon off.', tag: 'staff' },
          ],
        },
      ],
    },
    {
      id: 'soup',
      label: 'Better ingredients for the soup',
      ui: { group: 'kitchen' },
      cost: { stats: { coins: 40 } },
      blocked: [{ when: { stat: 'quality', of: 'dish:soup', gte: 5 }, reason: 'It could not be better.' }],
      effects: [{ stat: 'quality', by: 1, of: 'dish:soup' }],
    },
    {
      id: 'hire',
      label: 'Put a card in the window',
      ui: { group: 'staff' },
      blocked: [{ when: { count: 'staff', gte: 4 }, reason: 'There is no room behind the counter.' }],
      effects: [{ scene: 'hiring' }],
    },
  ],
}
