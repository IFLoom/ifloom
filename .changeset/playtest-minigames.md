---
"@ifloom/cli": patch
---

Fixed: `ifloom playtest`'s explorer plays a running minigame, pressing its live inputs in turn and waiting out its timer, where it used to stop the run; the transcript writes the minigame's state, inputs and numbers; and a minigame's own state counts in the check for going round in circles, so twelve hands of the same game are no longer taken for a loop.
