---
"@ifloom/engine": patch
---

Added: a storylet draw takes an `order`. `{ scene: { from: 'ava.chat', order: 'shuffle' } }` goes through the whole set before any scene comes round again, never the same one twice running, and `order: 'once'` leaves out each scene the player has seen. The `drawable` condition takes the same `order`. The state has a new field, `dealt`, which older saves load without any.
