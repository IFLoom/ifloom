/** The staff: a kind of entity (each one a particular person), the numbers each has, the dishes each can cook, and Ana, there from the start. */
import type { Content } from '@ifloom/engine'

export const staff: Content = {
  kinds: [{ id: 'staff', label: 'Member of staff', plural: 'Staff', unique: true }],
  // Who can cook what. Practice is kept on the link, so Ana's soup and Fen's soup each have their own.
  links: [{ id: 'cooks', from: 'staff', to: 'dish', label: 'Cooks' }],
  stats: [
    { id: 'skill', label: 'Skill', of: 'staff', start: 1, min: 1, max: 10 },
    { id: 'morale', label: 'Morale', of: 'staff', start: 60 },
    { id: 'wage', label: 'Wage', of: 'staff', start: 10, max: 50, format: '£{n}' },
    { id: 'practice', label: 'Practice', of: 'cooks', max: 52, format: { one: '{n} week', other: '{n} weeks' } },
  ],
  entities: [
    {
      id: 'ana',
      of: 'staff',
      name: 'Ana',
      description: 'Has run the kitchen since the day you opened.',
      stats: { skill: 5, wage: 12 },
      links: { cooks: { toast: { practice: 9 }, soup: { practice: 6 } } },
    },
  ],
}
