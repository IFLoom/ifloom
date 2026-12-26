---
"@ifloom/engine": patch
---

Added: `fillArgs(state, game, text, args)` fills a line's `$names` and tokens, as a phrase with `args` is filled, and `arg.args()` declares a plugin call's `with` that carries them, so a plugin's content can take arguments in its words.
