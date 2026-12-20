---
"@ifloom/engine": patch
---

Added: `upTo` and `downTo` on the `stat` effect, which stop a change by `by` at a value: `{ stat: 'nerve', by: 2, upTo: 8 }` raises nerve by 2 but never past 8, and leaves a stat already past it alone. A choice's price counts only what a fall to `downTo` spends.
