---
"@ifloom/engine": minor
"@ifloom/plugin-calendar": patch
---

Changed: a plugin's or the game's `price` is asked with `{ command, effects }`, as `guard` is, so it can tell one button from another. Change `price: (state, effects) => …` to `price: (state, { effects }) => …`.
