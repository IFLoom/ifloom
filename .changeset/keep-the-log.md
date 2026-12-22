---
"@ifloom/engine": patch
---

Added: `keepLog` on `createRunner` keeps the command log in each save, so a loaded game goes on with it. `runner.exportPlay()` returns the game in play as the text of a save file with its log, and `replay` takes a function that hears about each command as it's played.
