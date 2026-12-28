---
"@ifloom/engine": patch
---

Added: a minigame state's `label` can be a list of blocks, as a scene's body is, each with its own `when`. What a state says can change with the time of day or a kv key without a state for each, and without starting the state's timer again. A block can be a spoken line or a picture too.
