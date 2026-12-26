/** The streets round the café: how many regulars live on each, and leaflets to find more. The layout draws them as a map. */
import type { Content } from '@ifloom/engine'

export const streets: Content = {
  kinds: [{ id: 'street', label: 'Street', plural: 'The streets', unique: true }],
  stats: [{ id: 'regulars', label: 'Regulars', of: 'street', start: 0, max: 50 }],
  // Each outline is drawn in a box 100 by 100, and neighbours share their edges.
  entities: [
    { id: 'high', of: 'street', name: 'High Street', ui: { region: 'M4 6 L48 4 L50 38 L6 42 Z' } },
    { id: 'station', of: 'street', name: 'Station Road', ui: { region: 'M48 4 L96 8 L94 40 L50 38 Z' } },
    { id: 'mill', of: 'street', name: 'Mill Lane', ui: { region: 'M6 42 L50 38 L46 70 L8 66 Z' } },
    { id: 'green', of: 'street', name: 'The Green', ui: { region: 'M50 38 L94 40 L92 74 L60 78 L46 70 Z' } },
    { id: 'canal', of: 'street', name: 'Canal Row', ui: { region: 'M8 66 L46 70 L60 78 L92 74 L90 96 L10 94 Z' } },
  ],
  actions: [
    {
      // One button on each street, on its card under the map.
      id: 'leaflet',
      each: 'street',
      label: 'Put leaflets through the doors',
      cost: { stats: { coins: 8 } },
      once: { per: 'turn', reason: 'That street has had this week’s leaflets.' },
      effects: [{ stat: 'regulars', of: '$', by: 10 }],
    },
  ],
}
