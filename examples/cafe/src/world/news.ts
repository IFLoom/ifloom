/** The café's own news: who came, who went and how it did. The book lists it, and the till's chart marks the weeks it happened. */
import type { Content } from '@ifloom/engine'

export const news: Content = {
  data: {
    journal: {
      entries: [
        // `$who` is the name of one of the staff, which the book still has once they've gone.
        { id: 'hired', title: '$who starts', text: '$who starts behind the counter, on £$wage a week.', args: ['who', 'wage'] },
        { id: 'left', title: '$who leaves', text: '$who hands in their apron.', args: ['who'] },
        { id: 'review', title: 'A good review', text: 'A glowing review in the local paper.' },
        { id: 'stall', title: 'A stall on $street', text: 'Sold out by noon on $street, and half of them asked where we were.', args: ['street'] },
        { id: 'stall-rained-off', title: 'Rained off', text: 'A wet morning on $street. Nobody stopped.', args: ['street'] },
        { id: 'repainted', title: 'A new front', text: 'The front is green. People have noticed.' },
        { id: 'bad-month', title: 'A bad month', text: 'There is less in the till than a month ago.' },
      ],
    },
  },
}
