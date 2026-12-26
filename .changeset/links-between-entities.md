---
"@ifloom/engine": minor
---

Added: links between entities, such as who can cook what or who knows whom. Declare each sort in `links`, give entities theirs (`links: { cooks: ['soup'] }`), test one with `{ link: 'cooks', of: 'staff:ana', toward: 'dish:soup' }`, and make or part one with the same and `to`. A selection's `linked` finds the entities at the other end, and each entity in the view lists its `links`.

Added: a stat can be kept on a link, so how much two people trust each other is a stat with a label, a range and levels: `{ stat: 'trust', of: 'staff:ana', toward: 'staff:ben', by: 5 }`.

Fixed: an entity's stat with a `visible` on that entity was left out of `view.changes`.
