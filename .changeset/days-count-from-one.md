---
"@ifloom/plugin-calendar": minor
"@ifloom/plugin-debug": minor
---

Changed: the calendar counts days from 1 everywhere, as the player reads them. `calendar.day`, `calendar.before`, `calendar.after`, `calendar/set`, the `start` option, the `calendar/now` query and `debug/time` used to count from 0, while the `calendar/day` value counted from 1. Add 1 to each day your content and rules write: `calendar.day({ gte: 6 })` is now `calendar.day({ gte: 7 })`. Weekdays still count from 0. Saves, command logs and packs that record the calendar's version are carried forward, and the content checker reports a day before 1.
