---
title: "Pools and drawn fields"
description: "A pool is a named list of values that a create effect draws a new entity's name, stats and kv keys from, the same on every replay."
---
A [`create`](/docs/0.5.0/reference/effects#create) effect can draw the fields of the [entity](/docs/0.5.0/reference/glossary#entity) it makes, such as a park visitor's name or a customer's patience. Content declares pools, which are named lists of values, and a field of the effect's `with` names the pool it draws from. A field can also draw a whole number from a range. Every draw is seeded by the save, so a replay makes the same entities. [The same save gives the same draws](/docs/0.5.0/explanation/design#the-same-save-gives-the-same-draws) explains the seeding.

In the showcase: `examples/showcase/src/story/park.ts`, whose `visitors` trigger makes two visitors a day from two pools.

```ts
import type { DrawnValue, FileDraw, JoinDraw, PoolDraw, PoolEntry, RandomDraw } from '@ifloom/engine'
```

## pools

The game's pools of values, by id, in its content's `pools`. The loader merges them by id, and a pack's pool replaces one with the same id whole. So a mod that adds a name to a pool declares the pool again with every name.

```ts
import type { Content } from '@ifloom/engine'

export const park: Content = {
  pools: {
    'first-names': ['Ruth', 'Omar', 'Lena', 'Theo'],
    company: [
      { value: 'alone', weight: 5 },
      { value: 'a dog', weight: 4 },
      { value: 'a pushchair', weight: 1 },
    ],
  },
}
```

Pools of pictures are apart, in [`media.pools`](/docs/0.5.0/reference/media#pools), because the checker lists their entries as files. The checker reports an id that both declare.

## PoolEntry

One entry of a pool, which is a string, a number, `true` or `false`, or `{ value, weight }`. Its forms are in [`PoolEntry`](/docs/0.5.0/api/engine#poolentry).

An entry of weight 4 comes up four times as often as one of weight 1, and an entry with no weight weighs 1. A pick is the engine's [`weighted`](/docs/0.5.0/reference/random#weighted). At least one entry must weigh more than 0.

## DrawnValue

A value for a new entity, fixed or drawn. Its forms are in [`DrawnValue`](/docs/0.5.0/api/engine#drawnvalue).

| Kind | Meaning |
|---|---|
| `'visitor'`, `3`, `true` | A fixed value, used as written. |
| `{ pool }` | One value from a pool in `pools`, by weight. See [`PoolDraw`](/docs/0.5.0/api/engine#pooldraw). |
| `{ random: [low, high] }` | A whole number from the first to the second, both included. Each end is an [`Amount`](/docs/0.5.0/reference/amounts). See [`RandomDraw`](/docs/0.5.0/api/engine#randomdraw). |
| `{ join, with? }` | Several parts, each fixed or drawn, as one string with `with` between them, or a space. See [`JoinDraw`](/docs/0.5.0/api/engine#joindraw). |

Each field of a `create`'s `with` takes some of these forms:

| Field | Meaning |
|---|---|
| `name`, `description` | A fixed string, a `{ pool }` or a `{ join }`. |
| `image` | A fixed path, or `{ pool, tags? }`, a [`FileDraw`](/docs/0.5.0/api/engine#filedraw) that takes a file from `media.pools` as [a picture layer does](/docs/0.5.0/reference/media#pools). |
| each of `stats` | A number, a `{ pool }` of numbers or a `{ random }`. |
| each of `kv` | Any of the forms. |
| `id`, `tags`, `traits` | Fixed only. |

This effect makes two visitors, each with a name, a companion and one to three laps to walk:

```ts
import type { EffectRef } from '@ifloom/engine'

export const visitors: EffectRef = {
  create: 'visitor',
  by: 2,
  with: {
    name: { pool: 'first-names' },
    kv: { with: { pool: 'company' }, laps: { random: [1, 3] } },
  },
}
```

To make the same sort of entity in several places, keep the effect in a constant or a function of your own, as the showcase's `visitors(by)` does.

## Draws

The engine seeds each draw from the save's [seed](/docs/0.5.0/reference/state#seed), the turn, the new entity's reference and the field:

- The same save makes the same entities, and a replay of its commands makes them again exactly.
- Each new entity draws differently, because its reference is new. Within a turn, making three at once gives the same three as making one three times.
- A field added to the effect draws under its own name, so it doesn't change what the others draw.
- An entity with a fixed `id`, removed and made again on another turn, draws afresh.

The save keeps each drawn value as a plain value, and nothing draws it again. A drawn stat stays as it is when the entity's `like` changes later. A field whose pool has nothing to give is left out, so the entity reads it from its `like`.

## Checks

The content checker reports these problems. A pool's `where` is `pool <id>`, and a draw's is wherever its `create` is written.

| Problem | Cause |
|---|---|
| `has nothing to pick: no values, or every weight is 0` | A pool has no entry that weighs more than 0. |
| `shares its id with a pool of files in media.pools: rename one` | `pools` and `media.pools` both declare the id. |
| `name: unknown pool "surnames"` | A field names a pool the game doesn't have. |
| `name: "faces" is a pool of files in media.pools, which only an image draws from` | A field other than `image` names a pool of files. |
| `stat mood: pool "company" holds "alone", and a stat draws only numbers` | A stat's pool has an entry that isn't a number. |
| `kv laps: random [5, 1] runs backwards` | A range's first number is bigger than its second. |
| `name: takes a fixed value or { pool } or { join }, not …` | A field draws in a form it doesn't take. |

## Caveats

- An entity made in play stays in the save until an effect removes it. A trigger that makes visitors every day removes the old ones with [`each`](/docs/0.5.0/reference/effects#each) and [`remove`](/docs/0.5.0/reference/effects#remove), as the showcase does.
- A pool's values aren't in [the words table](/docs/0.5.0/reference/words), because a condition can read one. A translation gives its own pools in its pack.
