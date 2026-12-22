---
"@ifloom/plugin-statuses": minor
---

Fixed: a status applied as a turn ends, from the game's `onTurn` or another status's `turn` effects, lasts the turn that is starting. A `turns: 1` status used to be gone before the player saw it, so if you wrote `turns: 2` to get round that, write 1. A saved stack now keeps the turn it `ends` at rather than the turns `left`, and older saves are carried forward.
