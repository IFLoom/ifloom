---
"@ifloom/engine": minor
---

Added: a stat can remember its past. With `history: 52`, content compares now with before, as in `{ stat: 'mood', lt: { stat: 'mood', ago: 4 } }`, and the stat's view lists the past values, ready for a chart.
