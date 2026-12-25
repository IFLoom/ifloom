---
"@ifloom/engine": patch
---

Fixed: `withTrait` no longer slows down with the square of the number of entities, so a game with thousands of them asks who has a trait in under a millisecond.
