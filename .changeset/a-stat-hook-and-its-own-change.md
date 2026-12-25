---
"@ifloom/engine": patch
---

Fixed: an `onStat` hook that changes a stat with `context.apply` no longer runs itself again without end. It isn't asked about the changes it makes itself, so "a bonus coin whenever coins go up" gives one bonus coin. A `turn` effect applied by an `onStat` hook while a turn is ending now does nothing, as it does in `onTurn`.
