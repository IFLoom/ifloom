---
title: "Render a map"
description: "Render entities as regions of a map, coloured by a stat or by who holds them, in a UI of your own."
---
Render a [kind](/docs/reference/glossary#kind) of entity as a map when where each one lies matters, such as the streets round a café or the districts of a city. Each region is an entity in `view.entities`, with its stats, its [links](/docs/reference/links) and its [actions](/docs/reference/actions#each), so the map needs nothing more from the engine. Set up the runner first, as [Start your own UI](/docs/how-to/render/start) shows.

## Render a map of regions

### Outline each region

Write each entity's outline as a [`region`](/docs/reference/react/hints#region) hint in its `ui`, an SVG path drawn in a box 100 wide and 100 high:

```ts
import type { Content } from '@ifloom/engine'

export const streets: Content = {
  kinds: [{ id: 'street', label: 'Street', plural: 'The streets', unique: true }],
  stats: [{ id: 'regulars', label: 'Regulars', of: 'street', max: 50 }],
  entities: [
    { id: 'high', of: 'street', name: 'High Street', ui: { region: 'M4 6 L48 4 L50 38 L6 42 Z' } },
    { id: 'station', of: 'street', name: 'Station Road', ui: { region: 'M48 4 L96 8 L94 40 L50 38 Z' } },
  ],
}
```

Neighbours share the points of the edge between them, so no gap shows. Draw the outlines over a picture of the map in a vector editor, such as Inkscape, with the page set to 100 by 100, and copy each path's `d`. Simplify outlines traced from real boundaries first, since every point ships in the game, and check the licence of the boundary data.

### Render the outlines

Fill each path by the number you want the map to show, and show the chosen one's stats and buttons beside it:

::include[../../../../../snippets/plain/map.ts]{meta='tab="Plain JS" tab-group="framework"'}

::include[../../../../../snippets/react/map.tsx]{meta='tab="React" tab-group="framework"'}

::include[../../../../../snippets/vue/RegionMap.vue]{meta='tab="Vue" tab-group="framework"'}

The React UI's [`RegionMap`](/docs/reference/react/components#regionmap) also zooms, labels the regions, swaps for a list, and colours a region by whoever has the most of a link's stat.

Colour alone tells some players nothing. Give each region a name a screen reader reads, with what the colour says, and make it a button the keyboard reaches.

For more, see:

- [Links between entities](/docs/reference/links), for who holds what.
- [`RegionMap`](/docs/reference/react/components#regionmap) and [`EntityCard`](/docs/reference/react/components#entitycard).
- [Render pictures and sound](/docs/how-to/render/pictures-and-sound), for a picture with hotspots, such as one room.
