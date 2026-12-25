---
"@ifloom/engine": minor
"@ifloom/browser": minor
"@ifloom/react": patch
---

Fixed: a new save never replaces another. `runner.saveNew(name)` picks the slot as it writes, so a save list that couldn't be read, or a second tab with the game open, no longer costs the player a save. The React UI's save menu uses it.

Fixed: a save that one of your migrations, or a plugin's, throws on is listed as one that can't be read, beside the good ones. Before, it emptied the whole list. `onSaveError` hears the error, and so does `cause` on the save's entry. A mod whose upgrade throws is left out and reported, and the game starts without it.

Changed: a save driver of your own needs `add(key, value)`, which writes only if the key is empty and answers whether it did. [Write a save driver](https://ifloom.dev/docs/how-to/write-a-save-driver) shows how.

Removed: `nextSlot` from `@ifloom/browser`. Call `runner.saveNew()` in place of `runner.save(nextSlot(saves))`.
