---
title: "Journal"
description: "The journal writes down what happened and when, for a diary, the news or a chart's notes, and answers conditions about it."
---
The journal is a record of what happened in a game and when. Your content declares the entries in `journal`, and the [`journal` effect](/docs/reference/effects#journal) writes one down with its arguments, such as who was hired and for how much. The same record can be a diary, a front page, a firm's history or the notes under a [chart](/docs/how-to/render/charts-and-boards).

In the showcase: `examples/showcase/src/world/diary.ts`, the player's diary. In the café: `examples/cafe/src/world/news.ts`, whose entries also mark the till's chart.

```ts
import {
  journalEntryOf,
  type JournalAsked,
  type JournalEntry,
  type JournalEntryDef,
  type JournalState,
  type JournalTagDef,
  type JournalView,
  type WrittenEntry,
} from '@ifloom/engine'
```

## JournalEntryDef

An entry the game declares in `journal`. Every field is in [`JournalEntryDef`](/docs/api/engine#journalentrydef).

`text` and `title` can use the names in `args`, each written with a `$`. In the words, an argument that names an entity reads as the entity's name. Inside a [token](/docs/reference/prose#tokens) it's the entity's reference, as in `{{kv:mood of=$who}}`. A [phrase](/docs/reference/phrases) takes its arguments the same way.

The engine fills the words each time they're shown. An argument that is a number stays as it was when the entry was written, and a token such as `{{weather}}` reads the game as it is now. No token reads a stat, so pass one as an argument.

```ts
import type { Content, EffectRef } from '@ifloom/engine'

export const news: Content = {
  journalTags: [{ id: 'news', name: 'News', keep: 50 }],
  journal: [
    { id: 'hired', title: '$who starts', text: '$who starts on £$wage a week.', args: ['who', 'wage'], tag: 'news' },
    { id: 'review', title: 'A good review', text: 'A glowing review in the local paper.', tag: 'news', weight: 3 },
  ],
}

export const hire: EffectRef = {
  create: 'staff',
  with: { name: 'Dev' },
  effects: [{ journal: 'hired', with: { who: '$', wage: { stat: 'wage', of: '$' } } }],
}
```

Entries merge by id, so a mod can reword one or add its own.

## JournalTagDef

A tag the game declares in `journalTags`, which an entry names in its `tag`. Every field is in [`JournalTagDef`](/docs/api/engine#journaltagdef).

`keep` is the number of the tag's entries a save holds, 200 unless you set it. The oldest goes first. Entries with no tag share a limit of 200.

## JournalAsked

The entries a [`journal` condition](/docs/reference/conditions#journal) or [amount](/docs/reference/amounts#amount) asks about, by id or by tag. Every field is in [`JournalAsked`](/docs/api/engine#journalasked).

Entries the save no longer keeps still count, unless it asks `with` or `within`, which only the kept ones can answer. A selection can ask it of each entity, such as the streets no one has put leaflets through yet:

```ts
import type { Condition } from '@ifloom/engine'

export const someUntold: Condition = {
  count: { of: 'street', where: { not: { journal: 'leaflets', with: { street: '$' } } } },
}
```

## State

### JournalState

The journal a save keeps in [`state.journal`](/docs/reference/state#journal). Every field is in [`JournalState`](/docs/api/engine#journalstate).

`written` lists the entries, oldest first, and `dropped` counts the older ones that made way, by entry id. The save holds no words, so a corrected line or a translation reaches the entries already written. An entry whose id has gone from content isn't shown. A [New Game+](/docs/how-to/offer-new-game-plus) starts with nothing written.

### WrittenEntry

One entry in `written`, with its id, its arguments and when it was written. Every field is in [`WrittenEntry`](/docs/api/engine#writtenentry).

`moment` is the time as the first plugin with a [`moment`](/docs/reference/plugin-api#moment-and-momentlabel) provider gives it, such as the calendar's day and period. An entry written as a turn ends, by a plugin's hook or the game's rules, has the moment of the turn that begins.

An entity's name is read when the entry is shown, so a new name reaches the old entries. The save also keeps the name of an entity made in play, for the entries that outlast it.

## View

### JournalView

The journal as the player sees it, in `view.journal`. Every field is in [`JournalView`](/docs/api/engine#journalview).

`entries` lists what the save keeps, newest first, and `tags` lists the game's tags with their names. [Render the journal](/docs/how-to/render/progress-plugins#render-the-journal) renders this view in Plain JS, React and Vue.

### JournalEntry

One entry in `entries`, with its words filled in. Every field is in [`JournalEntry`](/docs/api/engine#journalentry).

`when` is the [calendar](/docs/reference/plugins/calendar)'s line for the day the entry was written, such as `Day 3 · Wednesday morning`. With no plugin to keep the time it's the engine's [`turnLabel`](/docs/reference/strings#saves), such as `Turn 3`. `turn` counts from 0, as `view.turn` does.

## Functions

### journalEntryOf

Returns the journal entry the game declares with an id, or undefined when there's none. Its signature is in [`journalEntryOf`](/docs/api/engine#journalentryof).

## Checks

The [content checker](/docs/reference/checks) reports these problems with the journal:

| Problem | Cause |
|---|---|
| `$who is in its words but not in its args` | An entry's `text` or `title` uses an argument its `args` doesn't list. |
| `keep must be a whole number, 1 or more` | A tag's `keep` is 0, less, or not whole. |
| `unknown journal tag "nwes"` | An entry, a condition or an amount names a tag the game doesn't declare. |
| `unknown journal entry "hird"` | An effect, a condition or an amount names an entry the game doesn't declare. |
| `the journal entry "hired" takes who, wage, not who` | A `journal` effect leaves out an argument the entry takes, or gives one it doesn't. |

The checker also reports an `image` with no file, and an entity or a stat in `with` that the game doesn't have.
