---
"@ifloom/plugin-calendar": patch
---

Added: the calendar can have real dates. `calendar({ start: { date: '1986-09-01' } })` makes day 1 that date, so the clock says "Monday morning · 1 September 1986", or "Week of 1 September 1986" when a turn is a week. `calendar.date({ from: '1986-12-01', until: '1986-12-24' })` tests it, and `{{calendar/date}}` prints it. Saves already in play have the dates too.
