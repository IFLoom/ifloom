---
"@ifloom/engine": patch
---

Added: the `kv` effect takes `upTo` and `downTo` with `by`, as the `stat` effect does: `{ kv: 'heat', by: -1, downTo: 0 }`. Its `to` takes an amount written as an object, `{ kv: 'bestScore', to: { kv: 'score' } }`. Text in `to` is still the text itself.
