---
"@ifloom/react": patch
---

Added: `RegionMap` draws entities as the regions of a map. Outline each with `ui: { region: 'M4 6 L48 4 …Z' }`, and colour them by a stat, or by whoever has the most of a link's stat, hatched where it's close. Choosing a region shows its stats, links and buttons on the new `EntityCard`. It zooms, hides names that would cover each other, works by keyboard, and swaps for a list.
