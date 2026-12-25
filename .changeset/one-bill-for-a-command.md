---
"@ifloom/engine": minor
---

Changed: a choice or an action that also sends a command with a cost, such as `shop.buy`, has one bill: its own cost and the command's. The button shows the total, the player needs all of it, and it's taken before anything runs. A scene's choice no longer shows a shop's price twice, and a player with 10 coins can't take a 5-coin bus to an 8-coin bun.

A cost now takes only what is there to take: what the player has, down to the stat's `min`. A boost from `statModifiers`, such as a status that adds 10 energy, no longer helps to pay for anything. A stat with a `min` below 0 can be spent down to it.
