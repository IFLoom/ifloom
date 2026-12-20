---
"@ifloom/plugin-wardrobe": patch
---

Added: `modifiers` on the `wardrobe/wearable` trait change the player's stats while the player wears the thing, as a status's do, read and never written: `wardrobe.wearable('body', { modifiers: [{ stat: 'charm', add: 2 }] })`.
