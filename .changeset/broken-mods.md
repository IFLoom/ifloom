---
"@ifloom/engine": minor
"@ifloom/react": patch
"@ifloom/cli": patch
"@ifloom/plugin-achievements": patch
"@ifloom/plugin-cast": patch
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

Fixed: a mod with a mistake in it no longer stops the game from starting. `loadGame` leaves it out whole, with a problem that says where the mistake is, such as `left out, because scenes[garden].body needs a list`.

Added: a mod is checked as the player adds it, so they're told straight away what's wrong. Pass `game.plugins` to `add` or `readMod` to check what belongs to plugins too, as the React UI does. A plugin's `shapes` can describe its data lists and traits as well as its state.

Changed: `game.packs` lists only the packs that loaded, without any that were left out.
