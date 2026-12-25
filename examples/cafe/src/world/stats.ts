/** The café's own numbers: the till, which remembers the last half a year, and its reputation in town. */
import type { Content } from '@ifloom/engine'

export const stats: Content = {
  stats: [
    { id: 'coins', label: 'Coins', start: 120, min: -9999, max: 99999, format: '£{n}', spendable: true, history: 26, lacking: 'Not enough in the till.' },
    // Word gets round in steps: the sidebar shows the level, and a notice says when it goes up.
    { id: 'reputation', label: 'Reputation', start: 20, levels: { at: [40, 70, 90], notice: 'Word gets round: {label} is now level {level}.' } },
  ],
}
