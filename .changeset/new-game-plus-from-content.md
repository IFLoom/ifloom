---
"@ifloom/engine": patch
---

Added: the `newGame` command takes `carry: true`, so an ending's choice can start a New Game+ itself: `{ type: 'newGame', carry: true }` carries what `carryOver` lists from the state the choice was chosen in, as `runner.newGame({ carry })` does. `apply` reports the state it carried from as `carry`.
