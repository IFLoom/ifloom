---
"@ifloom/engine": patch
---

Fixed: a number that isn't whole reads as `63.2` wherever the player sees one, in a stat, a token, a phrase or a string, where it could read as `63.19999999999999`.
