---
"@ifloom/engine": minor
---

Changed: a plugin's or a game's own command says what it costs in `cost`, which returns `{ stats: { coins: 4 } }`, and the engine shows it, refuses the command when the player can't pay, and takes it. It replaces `spends`, which only labelled the button: rename it, and take the check out of `whyNot` and the payment out of `run` and `effectsOf`. `run` gets the state with the cost taken, and `context.before` is the state before.
