---
"@ifloom/plugin-statuses": patch
---

Added: `until` on a status, a condition that ends it early, every stack at once, checked after each command, such as `until: calendar.period('evening')` for a coffee that wears off by the evening in a game whose turn is a day. Its `end` effects run once per stack.
