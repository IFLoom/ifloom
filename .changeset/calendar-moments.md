---
"@ifloom/plugin-calendar": patch
---

Added: the `calendar/before` and `calendar/after` conditions compare the clock with a moment, a day and a period together: `calendar.before(1, 'evening')` holds until day 1's evening, and `calendar.after(1, 'evening')` from then on. And the `calendar/wake` effect, `calendar.wake()`, which a choice runs to send the player to bed: it passes time to the next day's waking period as the sleep command does, priced `until tomorrow morning`.
