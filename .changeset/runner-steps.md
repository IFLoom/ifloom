---
"@ifloom/engine": patch
---

Fixed: an error in a plugin's view, or in a condition the runner asks after a command, no longer leaves the game half moved on. The error is still thrown, and the state, the log and undo stay as they were. `load` answers a save the game can't show with a reason, and play goes on.

Fixed: a listener that sends a command, or throws, no longer upsets the others. Every `runner.subscribe` listener gets every snapshot in order, so a UI that keeps the one it's handed no longer shows an older state.
