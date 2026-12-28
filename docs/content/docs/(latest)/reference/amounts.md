---
title: "Amounts"
description: "An amount is a number content names, such as a stat or a formula, that the engine works out when it reads it."
---
An amount is a number that content names and the engine works out when it reads it: a plain number, a stat, a kv key, a value, a count of entities, or a formula of them. Range bounds, a `stat` effect's `by` and `to`, a stat's `min` and `max` and a roll's target all take one, so "coins at least the rent" needs no code. [Effects and conditions are data](/docs/explanation/state-and-commands) explains why content stays data.

In the showcase: `examples/showcase/src/story/park.ts`, whose skimming roll has a target in `against`.

```ts
import { amountOf, type Amount } from '@ifloom/engine'
```

## Amount

A number content names that the engine works out when it reads it. Every form is in [`Amount`](/docs/api/engine#amount).

| Key | Meaning |
|---|---|
| `12` | The number as written. |
| `'coins'` | The player's stat with that id. |
| `{ stat, of? }` | A stat, the player's or with `of` an entity's, read as [`statValue`](/docs/reference/stats#statvalue) reads it. A [link](/docs/reference/links)'s has the other end in `toward`. |
| `{ stat, ago }` | What a stat with a [`history`](/docs/reference/stats#history) read that many turns ago. |
| `{ kv, of? }` | A key's number in a [kv store](/docs/reference/glossary#kv), the player's or with `of` another's. A value that isn't a number counts as 0. |
| `{ value, with? }` | A [value](/docs/reference/custom#values) by name, the game's own (`game/…`) or a plugin's, asked with `with`. Text that reads as a number counts as that number. |
| `{ count, where? }` | The number of entities, counted as the [`count`](/docs/reference/conditions#count) condition counts them. |
| `{ journal, with?, within? }` | The number of [journal](/docs/reference/journal) entries written, counted as the [`journal`](/docs/reference/conditions#journal) condition counts them. |
| `{ total, over }`, `{ average, over }`, `{ highest, over }`, `{ lowest, over }` | An amount worked out for each entity of a selection, then put together. See [Totals](#totals). |
| `{ sum }`, `{ product }`, `{ min }`, `{ max }` | The sum, product, least or greatest of a list of amounts. |
| `{ scale, by }` | An amount multiplied by the number `by`, so `{ scale: 'coins', by: -1 }` is minus the player's coins. |
| `{ clamp, min?, max? }` | An amount held between two numbers. |

`of` names the owner as it does in conditions: an [`EntityRef`](/docs/reference/common#entityref), `'$'` inside an [`each`](/docs/reference/effects#each) or a `where`, and `'storyline:<id>'` or `'minigame'` for a kv key. An amount that doesn't read as a finite number is 0, and so is an owner that isn't there.

The engine works an amount out each time it reads it: as an effect applies, as a condition is asked, or as a stat is held to its range. A choice's [price](/docs/reference/view#price) reads its `stat` effect's amount in the state on screen.

These fields take an amount:

- The bounds of every [`Range`](/docs/reference/common#range), in every condition that takes one, a call's own bounds included.
- The [`stat`](/docs/reference/effects#stat) effect's `by`, `to`, `upTo` and `downTo`.
- The [`kv`](/docs/reference/effects#kv) effect's `by`, and each end of its `random`.
- The [`receive`](/docs/reference/effects#receive) and [`release`](/docs/reference/effects#release) effects' `by`.
- A [roll](/docs/reference/rolls)'s `plus` and `against`.
- A [stat](/docs/reference/stats#statdef)'s `min` and `max`.
- A plugin field the plugin declares to the checker as `{ amount }`, such as an [achievement](/docs/reference/plugins/achievements)'s progress or a [device](/docs/reference/plugins/devices) app's badge.

This content caps energy at the player's fitness, and pays each member of staff their own wage:

```ts
import type { Content } from '@ifloom/engine'

export const week: Content = {
  stats: [
    { id: 'fitness', label: 'Fitness', start: 40 },
    { id: 'energy', label: 'Energy', start: 30, max: { stat: 'fitness' } },
  ],
  actions: [
    {
      id: 'payday',
      label: 'Pay the staff',
      effects: [{ each: 'staff', effects: [{ stat: 'coins', by: { scale: { stat: 'wage', of: '$' }, by: -1 } }] }],
    },
  ],
}
```

## Totals

A number worked out over a selection of entities, such as the week's wages or the town's mood. Every form is in [`Totals`](/docs/api/engine#totals).

`over` is a kind or a [`Select`](/docs/reference/entities#select), and the amount beside it is worked out with `'$'` as each entity. `total` adds them up, `highest` and `lowest` take the greatest and the least, and `average` is their mean. An average can take a `weight`, an amount too, so a street of 300 people counts for more than a street of 100. An entity whose weight is 0 or less doesn't count. Over no entities, each of them is 0.

```ts
import type { Condition, Effect } from '@ifloom/engine'

/** Pays everyone, in one effect. */
export const payday: Effect = { stat: 'coins', by: { scale: { total: { stat: 'wage', of: '$' }, over: 'staff' }, by: -1 } }

/** Holds while the till can't cover the dearest thing on the menu. */
export const short: Condition = { stat: 'coins', lt: { highest: { stat: 'price', of: '$' }, over: 'dish' } }

/** Holds while the player is known better than the town is happy, with busy streets counting for more. */
export const popular: Condition = {
  stat: 'reputation',
  gt: { average: { stat: 'mood', of: '$' }, weight: { stat: 'people', of: '$' }, over: { of: 'street', tag: 'open' } },
}
```

To show a total to the player, give it to a stat's [`derive`](/docs/reference/stats#formula). The stat then has a label, a range and levels, as any stat has.

### AmountSource

The forms of an amount that read something from the game: a stat with `{ stat, of }`, a kv key, a value, a count, the journal and the totals. A [`Formula`](/docs/reference/stats#formula) takes them too. Every form is in [`AmountSource`](/docs/api/engine#amountsource).

## Functions

### amountOf

Returns an amount worked out in a state, as the engine reads one. Its signature is in [`amountOf`](/docs/api/engine#amountof).

A plugin calls it for a field of its own that takes an amount, and declares the field to the [content checker](/docs/reference/checks) as `{ amount }` in its [references](/docs/reference/plugin-checks).

```ts given
import { amountOf } from '@ifloom/engine'

amountOf(state, game, { stat: 'coins' })                  // 12
amountOf(state, game, { sum: ['coins', { kv: 'tips' }] }) // 15
amountOf(state, game, { count: 'staff' })                 // 2
```

## Checks

The [content checker](/docs/reference/checks) reads every amount content writes, and reports these problems:

| Problem | Cause |
|---|---|
| `unknown stat "gold"` | The amount names a stat the game doesn't declare, or one declared on another owner. |
| `stat "mood" keeps no history: give it one to read it with ago` | An `ago` reads a stat that keeps no past values. |
| `unknown storyline "nobody"` | A `{ kv, of: 'storyline:…' }` names a storyline the game doesn't declare. |
| `no game value named "game/nothing"` | A `{ value }` names a value nobody declares. |
| `an amount is a number, a stat id, a formula, { stat }, { kv }, { value }, { count }, { journal } or { total, over }; this one is [3]` | The amount has none of the shapes above. |
| `an amount { total } needs over, a kind or a selection` | A total doesn't say what it's over. |
| `an amount with over says what to work out: total, average, highest or lowest` | An `over` has none of those beside it. |
| `only an average takes a weight, not { total }` | A `weight` is beside another total. |

## Caveats

- A bare id is always the player's stat, inside a total too. Each entity's own is `{ stat: 'wage', of: '$' }`.
- In a `kv` effect, `to` stays a [`KvValue`](/docs/reference/common#kvvalue) as written, since a string there is text and not a stat's id. A `kv` effect changes a key by an amount with `by`.
- A stat's `max` or `min` that comes back to the stat itself, such as a derived stat whose ceiling reads it, reads its default (100, or 0) while the engine works it out.
- A `max` or `min` naming a value nobody declares, such as one from a plugin the game no longer has, reads its default too.
