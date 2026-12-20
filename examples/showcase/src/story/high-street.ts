/** The high street: the way to everywhere, the weather, and the market's scarves. */
import type { Content } from '@ifloom/engine'
import { place } from '../place.ts'

export const highStreet: Content = {
  variants: {
    'street.weather': ['street.weather.drizzle', 'street.weather.sun', 'street.weather.wind'],
  },
  entities: [
    place({
      id: 'high-street',
      name: 'High Street',
      tags: ['outdoors'],
      exits: ['flat', 'cafe', 'park', 'office'],
      // The street, then a line about the weather, drawn afresh each day.
      body: [
        { text: 'A bakery, a launderette, a bus stop with a bench nobody sits on. The café on the corner has its door propped open.' },
        { variants: 'street.weather' },
        { text: 'Hint: the café is open in the day, and whoever runs it likes a chat.', when: { all: [{ setting: 'hints' }, { seen: 'ava.hi', lt: 1 }] } },
      ],
      actions: [
        {
          id: 'scarf',
          label: 'Buy a scarf at the market',
          cost: { stats: { coins: 8 } },
          blocked: [{ when: { owned: 'clothing:scarf' }, reason: 'You have one.' }],
          effects: [{ receive: 'clothing:scarf' }],
        },
      ],
    }),
  ],
  prose: {
    'street.weather.drizzle': 'A fine drizzle that never quite becomes rain.',
    'street.weather.sun': 'Sun on the shopfronts; someone has put a chair out on the pavement.',
    'street.weather.wind': 'Wind down the street, rattling the bakery sign.',
  },
}
