---
"@ifloom/react": patch
---

Added: `StatChart` shows the past of stats with a `history` as lines on one scale, with each one's value now, how far it has moved, and notes at the turns things happened. `LinkBoard` shows entities as cards with a line between those that are linked, thicker for a higher stat on the link, and places a card by its new `ui.at` hint. Both read out in words too. The colours of a chart's lines are `--chart-1` to `--chart-8`, and a line about an entity with a `ui.hue` takes that, as the map and the board do.
