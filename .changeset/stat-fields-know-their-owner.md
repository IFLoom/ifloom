---
"@ifloom/engine": patch
---

Added: the `min` and `max` of an entity's or a link's stat can read its owner, as in `max: { stat: 'room', of: '$' }`. Inside a selection in a `derive`, a `min`, a `max` or a `visible`, where `'$'` is someone else, `'$of'` is the stat's owner, so each café can have a stat that counts the streets it's busiest in.
