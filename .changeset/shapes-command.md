---
"@ifloom/cli": patch
"@ifloom/engine": patch
---

Added: `ifloom shapes` writes a plugin's `shapes` from its TypeScript types, so saves and mods are checked against your own plugin's state, data lists and traits too. A plugin made from the template runs it before each build.
