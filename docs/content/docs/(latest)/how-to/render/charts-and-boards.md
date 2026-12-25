---
title: "Render charts and boards"
description: "Render a stat's past as a line, and linked entities as cards joined by lines, in a UI of your own."
---
Render a chart when how a number has moved matters as much as what it is, and a board when who is linked to whom does. Both read only the view: a stat's [`history`](/docs/reference/stats#history) and an entity's [links](/docs/reference/links). Set up the runner first, as [Start your own UI](/docs/how-to/render/start) shows.

## Render a stat's past as a line

A stat keeps its past when content gives it a `history`, the number of turns to keep:

```ts
import type { StatDef } from '@ifloom/engine'

export const coins: StatDef = { id: 'coins', label: 'Coins', start: 120, max: 99999, history: 26 }
```

Its view then has those values, oldest first, each as a turn began. Add `value` at the end for where it is now:

::include[../../../../../snippets/plain/chart.ts]{meta='tab="Plain JS" tab-group="framework"'}

::include[../../../../../snippets/react/chart.tsx]{meta='tab="React" tab-group="framework"'}

::include[../../../../../snippets/vue/StatChart.vue]{meta='tab="Vue" tab-group="framework"'}

A line says nothing to a screen reader, so write what it did beside it. The React UI's [`StatChart`](/docs/reference/react/components#statchart) also puts several stats on one scale, reads out any turn, marks what happened when, and swaps for a table.

## Render linked entities as a board

Each entity in `view.entities` lists its links that have a `label`, with the other end's `ref`. Place a card for each entity, then join those that are linked:

::include[../../../../../snippets/plain/board.ts]{meta='tab="Plain JS" tab-group="framework"'}

::include[../../../../../snippets/react/board.tsx]{meta='tab="React" tab-group="framework"'}

::include[../../../../../snippets/vue/LinkBoard.vue]{meta='tab="Vue" tab-group="framework"'}

A link declared with `both` is in the lists of both its ends, so render it once if you style the lines. Keep a list of the links in words, which a screen reader reads and which gives the numbers. The React UI's [`LinkBoard`](/docs/reference/react/components#linkboard) does both, thickens a line by a stat on the link, and places a card by its [`at`](/docs/reference/react/hints#at) hint.

For more, see:

- [Keep a stat's past](/docs/reference/stats#history).
- [Links between entities](/docs/reference/links).
- [Render a map](/docs/how-to/render/maps), for entities with a place of their own.
