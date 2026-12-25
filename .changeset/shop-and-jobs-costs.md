---
"@ifloom/plugin-shop": minor
"@ifloom/plugin-jobs": minor
---

Changed: the engine takes what a purchase or a shift costs, as it takes an action's `cost`, so the game's `onStat` rule no longer runs for it. It still runs for a wage and for what a sale pays. To do something at each purchase, use the shop's `onBuy`. Both need the new version of `@ifloom/engine`.
