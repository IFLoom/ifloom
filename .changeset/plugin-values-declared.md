---
"@ifloom/plugin-achievements": patch
"@ifloom/plugin-calendar": patch
"@ifloom/plugin-cast": patch
"@ifloom/plugin-feed": patch
"@ifloom/plugin-inventory": patch
"@ifloom/plugin-jobs": patch
"@ifloom/plugin-messages": patch
"@ifloom/plugin-places": patch
"@ifloom/plugin-quests": patch
"@ifloom/plugin-unlocks": patch
"@ifloom/plugin-wardrobe": patch
---

Changed: each value the plugin gives, such as `{{jobs/rank job=barista}}`, is declared with its arguments, so the content checker reports a misspelled argument or one that names nothing in the game.
