---
"@ifloom/engine": patch
---

Added: an amount can add up, average or compare entities, so the week's wages need no code: `{ total: { stat: 'wage', of: '$' }, over: 'staff' }`. There's `average` (with an optional `weight`), `highest` and `lowest` too, over a kind or a selection.

Added: a stat's `derive` reads any amount, such as someone else's stat, a count or a total over entities, so a town's mood can be a stat with a label, levels and a meter.

Added: a selection's `as` names each entity, so a nested selection can reach the outer one. With `as: 'cook'`, `'$cook'` stands for the entity, and `$cook` in a line the player reads is its name.

Fixed: an `each` inside another `each` tested its selection's `where` on the outer entity, not on its own.
