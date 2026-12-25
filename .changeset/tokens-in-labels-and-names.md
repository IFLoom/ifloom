---
"@ifloom/engine": patch
---

Fixed: the content checker reads the `{{tokens}}` in the label of a choice, an action, a reply or a minigame, an entity's name and description, a notice and a checkpoint's name, as it does in prose. A misspelt one there printed nothing, and nothing said why. It also warns there about a token that may be unset and has no words to show instead. A plugin has the same check for its own fields with the new reference `{ tokens: words }`.
