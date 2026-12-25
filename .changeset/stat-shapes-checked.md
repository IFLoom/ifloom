---
"@ifloom/engine": patch
---

Fixed: the content checker reports a stat's `round` that isn't one, such as `'down'` for `'floor'`, which stopped the game with an error as the stat was read, and a `derive` that isn't a formula, such as one with `{ stat, of }`, which read 0. TypeScript already refused both in typed content, and mods were already checked.
