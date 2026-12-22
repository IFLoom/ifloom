---
"@ifloom/engine": patch
---

Added: the `cases` effect, `{ cases: [{ when, effects }, { effects }] }`, which runs the effects of the first case that holds. A button's price, guards and locks see the effects of that case, and the content checker reads every case.
