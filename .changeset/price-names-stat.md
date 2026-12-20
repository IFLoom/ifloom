---
"@ifloom/engine": patch
---

Changed: a price names a stat whose `format` is only a number, so a button that spends Energy formatted `{n}%` reads `15% Energy · until afternoon`, not `15% · until afternoon`. A format with words in it, such as `{n} coins`, reads as before.
