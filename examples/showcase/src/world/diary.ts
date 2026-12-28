/** The player's diary: a line for each day worth one. The story writes them down with the `journal` effect, and the Diary section shows them. */
import type { Content } from '@ifloom/engine'

export const diary: Content = {
  journal: [
    { id: 'moved', text: 'Three boxes, one key and {{catName|a cat with no name}}. The flat smells of warm cotton. I live here now.' },
    // `left` is the coins on hand that Sunday: the save keeps the number, so the line stays true.
    { id: 'rent', text: 'Paid the rent. $left coins until next Sunday.', args: ['left'] },
    { id: 'rent-short', text: 'Short on the rent. I had $had coins of the 30.', args: ['had'] },
    { id: 'river', text: 'Sat by the river with $who until the light went.', args: ['who'] },
  ],
}
