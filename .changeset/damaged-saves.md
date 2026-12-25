---
"@ifloom/engine": minor
"@ifloom/react": patch
"@ifloom/plugin-achievements": patch
"@ifloom/plugin-calendar": patch
"@ifloom/plugin-devices": patch
"@ifloom/plugin-feed": patch
"@ifloom/plugin-inventory": patch
"@ifloom/plugin-jobs": patch
"@ifloom/plugin-messages": patch
"@ifloom/plugin-places": patch
"@ifloom/plugin-quests": patch
"@ifloom/plugin-shop": patch
"@ifloom/plugin-statuses": patch
"@ifloom/plugin-unlocks": patch
"@ifloom/plugin-wardrobe": patch
---

Fixed: a damaged save no longer loads and then crashes the game. Loading checks that every part of the engine's and the first-party plugins' state is there and of the right kind, and answers `That save is damaged, so it cannot be loaded.` The saves menu lists it beside the good ones, with a button to export its file.

Added: `shapes` on a plugin, the shape of its saved state, so your own plugin's saves are checked too.

Changed: a state that couldn't be loaded again, such as one with `NaN` in a stat, is refused as it's saved. `onSaveError` hears where the fault is.
