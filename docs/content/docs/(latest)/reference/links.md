---
title: "Links"
description: "Links between entities, such as who knows whom or who can cook what, the stats kept on each one, and the functions that read them."
---
A link joins one [entity](/docs/reference/entities) to another, such as a cook to a dish they can make, a street to the next street, or two people who know each other. Your content declares each sort of link in `links` and gives entities theirs, and play makes and parts them. A [stat](/docs/reference/stats#of) can be kept on a link, so how much Ana trusts Ben is a number with a label, a range and levels like any other.

A number about one entity is a stat of its kind. A number about two, such as trust or practice, is a stat of a link.

In the café: `examples/cafe/src/world/staff.ts`, where `cooks` says who can cook what, with weeks of practice on each.

```ts
import { linkOf, linkedTo } from '@ifloom/engine'
import type { EntityLinks, LinkDef, LinkState, LinkedView, LinksView } from '@ifloom/engine'
```

```ts
import type { Content } from '@ifloom/engine'

export const kitchen: Content = {
  kinds: [
    { id: 'staff', label: 'Member of staff', plural: 'Staff', unique: true },
    { id: 'dish', label: 'Dish', plural: 'Menu' },
  ],
  links: [
    { id: 'cooks', from: 'staff', to: 'dish', label: 'Cooks' },
    { id: 'knows', from: 'staff', to: 'staff', both: true, label: 'Gets on with' },
  ],
  stats: [
    { id: 'practice', label: 'Practice', of: 'cooks' },
    { id: 'trust', label: 'Trust', of: 'knows', start: 50 },
  ],
  entities: [
    { id: 'soup', of: 'dish', name: 'Soup' },
    { id: 'ana', of: 'staff', name: 'Ana', links: { cooks: ['soup'], knows: { ben: { trust: 70 } } } },
    { id: 'ben', of: 'staff', name: 'Ben' },
  ],
}
```

## LinkDef

A sort of link, in content's `links`. Every field is in [`LinkDef`](/docs/api/engine#linkdef).

`from` and `to` are the [kinds](/docs/reference/entities#kinddef) at its two ends. Links and kinds share one set of ids, because a stat's `of` names either. Links merge by id, and a later pack's replaces an earlier one's.

### both

`true` when it's one link seen from either end, such as two streets that meet. It's written on one of the two entities and is there for both, with one set of stats between them. `from` and `to` are the same kind. Left out, a link goes one way: Ben can admire Ana without Ana admiring Ben, and each way has stats of its own.

### label and listed

`label` is the heading over an entity's links of this sort in [the view](#view). With no label the view leaves them out, which suits a link that only the rules read.

`listed` is `true`, `false` or a [condition](/docs/reference/conditions) asked of each link, with `'$'` as the entity looked at and `'$toward'` as the one at the other end. A stat's `visible` on a link is asked in the same way.

## EntityLinks

The links an entity starts with, in its [`links`](/docs/reference/entities#entitydef) or in a [`create`](/docs/reference/effects#create)'s `with`, by the link's id. Its shape is in [`EntityLinks`](/docs/api/engine#entitylinks).

Each is written in one of three ways, with the other end named by its id alone:

- one id, `{ admires: 'ana' }`
- a list of ids, `{ cooks: ['soup', 'toast'] }`
- each id with its starting stats, `{ cooks: { soup: { practice: 6 }, toast: {} } }`

An entity's `links` hold only those that go from it. A two-way link can be written on either.

## Read and change

`of` names one end, the one the link goes from, and `toward` the other. For a two-way link the order makes no difference.

| To | Write |
|---|---|
| test for a link | the [`link`](/docs/reference/conditions#link) condition, `{ link: 'cooks', of: 'staff:ana', toward: 'dish:soup' }` |
| make one | the [`link`](/docs/reference/effects#link) effect, the same with `to: true` |
| part one | the same with `to: false` |
| test a link's stat | `{ stat: 'trust', of: 'staff:ana', toward: 'staff:ben', gte: 60 }` |
| change a link's stat | `{ stat: 'trust', of: 'staff:ana', toward: 'staff:ben', by: 5 }` |
| read it in an [amount](/docs/reference/amounts) | `{ stat: 'trust', of: 'staff:ana', toward: 'staff:ben' }` |

Between two that aren't linked, a link's stat reads 0, a condition on it fails whatever its range, and an effect on it does nothing. So changing a stat never makes a link by accident.

A new link's stats read their `start`. Parting two and linking them again starts afresh, and [removing](/docs/reference/effects#remove) an entity takes its links with it.

A [`derive`](/docs/reference/stats#formula) on a link's stat reads the same link's stats by id, and its two ends with `'$'` and `'$toward'`. Inside a selection, where `'$'` is someone else, the near end is `'$of'`. On a link that's `both`, `'$'` is the end whose reference sorts first, so the stat reads the same from either:

```ts
import type { StatDef } from '@ifloom/engine'

/** How well a dish turns out: the cook's skill, and their practice at this one. */
export const result: StatDef = { id: 'result', label: 'Result', of: 'cooks', derive: { sum: ['practice', { stat: 'skill', of: '$' }] } }
```

## Shares

`share` on a link's stat is a total that one entity's links split between them, such as who holds how much of a street's custom. They always add up to it, whatever content does:

```ts
import type { Content } from '@ifloom/engine'

export const town: Content = {
  kinds: [
    { id: 'street', label: 'Street', unique: true },
    { id: 'cafe', label: 'Café', unique: true },
  ],
  links: [{ id: 'trade', from: 'street', to: 'cafe', label: 'Custom' }],
  stats: [{ id: 'custom', label: 'Custom', of: 'trade', share: 100, round: 'round', format: '{n}%' }],
  entities: [
    { id: 'corner', of: 'cafe', name: 'The Corner Café' },
    { id: 'station', of: 'cafe', name: 'The Station Buffet' },
    { id: 'high', of: 'street', name: 'High Street', links: { trade: { corner: { custom: 60 }, station: { custom: 40 } } } },
  ],
  actions: [
    { id: 'leaflets', label: 'Hand out leaflets', effects: [{ stat: 'custom', of: 'street:high', toward: 'cafe:corner', by: 10 }] },
  ],
}
```

- **Raising one takes from the others**, in proportion to what they hold. Lowering one gives it back in the same way, or equally when the others hold nothing.
- **A new link starts with nothing.** Parting one, or removing the entity at its far end, leaves its share to the others. A link on its own holds it all.
- **Starting shares have to add up to the total**, and the [checker](#checks) reports any that don't. An entity whose links give none starts with equal shares.
- **With a [`round`](/docs/reference/stats#statround)** other than `'none'`, the shares are whole numbers that still add up. Three equal shares read 34, 33 and 33.

The entity whose links share the total is the one they go `from`. Its range is 0 to the total, so the stat takes no `min`, `max`, `start` or `derive`, and it can't be on a link that's `both`. When tracked in [`changes`](/docs/reference/changes), every share that moved is listed.

## Select by link

A [selection](/docs/reference/entities#select)'s `linked` keeps the entities at one end of a link. Give the end you know, and it finds the other:

```ts fragment
{ count: { of: 'dish', linked: { link: 'cooks', of: 'staff:ana' } } } // the dishes Ana cooks
{ count: { of: 'staff', linked: { link: 'cooks', toward: 'dish:soup' } } } // who cooks the soup
```

It works wherever a selection does. `'$'` in `linked` is the entity of the selection around this one, and a [name](/docs/reference/entities#as) reaches further in:

```ts
import type { Effect } from '@ifloom/engine'

/** A week's practice for everyone, at each dish they cook. */
export const practise: Effect = {
  each: { of: 'staff', as: 'cook' },
  effects: [{ each: { of: 'dish', linked: { link: 'cooks', of: '$cook' } }, effects: [{ stat: 'practice', by: 1, of: '$cook', toward: '$' }] }],
}
```

`highest` with the link's stat picks out one of them, such as whoever has most practice at the soup:

```ts fragment
{ of: 'staff', linked: { link: 'cooks', toward: 'dish:soup' }, highest: { stat: 'practice', of: '$', toward: 'dish:soup' }, take: 1 }
```

## State

[`state.links`](/docs/reference/state#links) keeps what play changed, each entry a [`LinkState`](#linkstate). The rest is read from content, so an update to a game can add links to a save already in play.

### LinkState

What the save keeps for one link play made or changed. Every field is in [`LinkState`](/docs/api/engine#linkstate). `stats` holds the stats play set, and the others read as content has them.

## View

### LinksView and LinkedView

Each entity in [`view.entities`](/docs/reference/view#entitiesview-and-entityview) has `links`, one for each labelled sort of link from its kind, in the order the game declares them. Each has the link's `id` and `label`, `both` when it goes both ways, and in `entries` the entities at the other end, with `ref`, `name` and the link's [`stats`](/docs/reference/view#statview) ready to show. Every field is in [`LinksView`](/docs/api/engine#linksview) and [`LinkedView`](/docs/api/engine#linkedview).

An entity the view doesn't list, because of its kind's [`listed`](/docs/reference/entities#listed) or its own `visible`, is left out here too, so a link never gives away someone the player hasn't met.

The React UI's [`EntityTable`](/docs/reference/react/components#entitytable) shows them under the entity's name, and its [`RegionMap`](/docs/reference/react/components#regionmap) colours each region by who has most of a link's stat. Its [`LinkBoard`](/docs/reference/react/components#linkboard) joins linked entities with lines. A link's stat tracked in [`changes`](/docs/reference/changes) is in `view.changes` with both names.

## Functions

### linkOf

Returns the [`LinkDef`](#linkdef) with this id, or `undefined`. Every parameter is in [`linkOf`](/docs/api/engine#linkof).

### linkedTo

Returns the entities linked to one, as references. Every parameter is in [`linkedTo`](/docs/api/engine#linkedto).

With no last argument it's those the entity links to, and with `'toward'` those that link to it. The two are the same for a two-way link. Content's come first, then those made in play. To read a link's stat, give [`statValue`](/docs/reference/stats#statvalue) the other end as its last argument.

```ts given
import { linkedTo, statValue } from '@ifloom/engine'

linkedTo(state, game, 'cooks', 'staff:ana') // ['dish:soup']
linkedTo(state, game, 'cooks', 'dish:soup', 'toward') // ['staff:ana']
statValue(state, game, 'trust', 'staff:ana', 'staff:ben') // 70
```

## Checks

The [content checker](/docs/reference/checks) reports these:

- a link that shares its id with a kind, names a kind the game doesn't have, or is `both` between two different kinds
- a `label` on a link whose far kind has `listed: false`, which would never show anything
- an entity's link the game doesn't declare, one from the wrong kind, to an entity no content declares, or to itself
- a condition, effect or selection with an end of the wrong kind
- a [`share`](#shares) that isn't above 0, isn't on a one-way link or sets its own range, and starting shares that don't add up to it
- a link's stat without both `of` and `toward`, and a `toward` on a stat that isn't on a link

## Caveats

- A link has no traits, kv keys or words of its own. When what joins two entities is something the player reads about or does things with, make it an entity.
- [New Game+](/docs/reference/state#carryover) doesn't carry links.
- The player can't be at either end, because the player isn't an entity. Use a stat of the kind for what an entity thinks of the player.
