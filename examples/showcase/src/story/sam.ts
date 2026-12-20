/** Sam from flat 2, out with a dog that isn't theirs. */
import type { Content } from '@ifloom/engine'
import { calendar } from '@ifloom/plugin-calendar'
import { cast } from '@ifloom/plugin-cast'

export const sam: Content = {
  scenes: [
    {
      id: 'sam.hi',
      title: 'Sam',
      speaker: 'sam',
      body: [
        // The first time you meet them, then a line drawn from a few each visit after.
        { text: 'Sam is walking a dog that is clearly not theirs. "Dog-sitting," they say. "He’s in charge."', when: { seen: 'sam.hi', lte: 1 } },
        { variants: 'sam.smalltalk', when: { seen: 'sam.hi', gte: 2 } },
      ],
      choices: [
        {
          id: 'pat',
          label: 'Pat the dog',
          once: { per: 'turn', reason: 'He’s had his fuss for today.' },
          effects: [{ stat: 'friendship', by: 5, of: cast.character('sam') }, { scene: null }],
        },
        { id: 'bye', label: 'Wave and walk on', effects: [{ scene: null }] },
      ],
    },
  ],
  // Sam's small talk after the first meeting, a line drawn each visit. Each names Sam: a bare quote after narration would read as the player's.
  variants: {
    'sam.smalltalk': ['sam.smalltalk.walk', 'sam.smalltalk.lead', 'sam.smalltalk.rain'],
  },
  prose: {
    'sam.smalltalk.walk': 'The dog sees you first and drags Sam over.\n\n@sam: "He remembers you. He remembers everyone with pockets."',
    'sam.smalltalk.lead': 'Sam is untangling the lead from a lamp post.\n\n@sam: "We’re fine. This is fine."',
    'sam.smalltalk.rain': 'Sam is holding a coat over the dog, not themselves.\n\n@sam: "He doesn’t like the wet. I’m told."',
  },
  data: {
    feed: {
      posts: [{ id: 'sam.river', feed: 'social', from: 'sam', when: calendar.day({ gte: 2 }), body: [{ text: 'The ducks have unionised.' }], likes: 3 }],
    },
  },
}
