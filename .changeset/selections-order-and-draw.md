---
"@ifloom/engine": patch
---

Added: a selection can keep only the highest or lowest few, so an effect can reach whoever is most tired: `{ each: { of: 'staff', lowest: { stat: 'morale', of: '$' }, take: 1 }, effects: [...] }`. It works in a count and a total too.

Added: an `each` can draw some of its entities at random, none of them twice, with `draw` and an optional `weight`. The draw is seeded by the save, so going back a step reaches the same ones.
