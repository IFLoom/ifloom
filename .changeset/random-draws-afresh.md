---
"@ifloom/engine": patch
---

Fixed: `{ kv: 'reel', random: [1, 6] }` draws a new number each time it runs. Before, a key drew the same number all turn, so in a game whose turn is a day, a slot machine stopped on the same reels at every spin that day. Going back a step still draws the same number again. A play exported from an older version replays the same unless it drew one key twice in a turn. The count is kept in the new `state.draws`, and older saves load without it.
