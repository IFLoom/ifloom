---
"@ifloom/engine": patch
"@ifloom/cli": patch
---

Added: `checkpoints` in content, moments in the story the runner saves at by itself, each in a slot of its own, and the `load` command that goes back to one from a choice, such as a "Try again" after losing. `runner.load` now waits for the saves queued before it.
